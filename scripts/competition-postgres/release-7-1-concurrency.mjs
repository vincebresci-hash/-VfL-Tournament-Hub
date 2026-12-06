/**
 * Release 7.1 Phase F/G/P7 — real dual-session concurrency against disposable PG.
 * Covers: concurrent scoring, concurrent finish, concurrent revoke + score,
 * concurrent result-reset mutations (stale row_version),
 * full-reset vs helper mutations (5 cases × both orderings).
 */
import { openClient } from "./cluster.mjs";
import { createHash, randomBytes } from "node:crypto";

const MANAGER = "11111111-1111-4111-8111-111111111111";

function settle(promise) {
  return promise.then(
    (value) => ({ ok: true, value }),
    (error) => ({ ok: false, error }),
  );
}

function hashHex(label) {
  return createHash("sha256").update(label).digest("hex");
}

function randomHash() {
  return createHash("sha256").update(randomBytes(32)).digest("hex");
}

async function connect(cluster) {
  const client = openClient(cluster);
  await client.connect();
  return client;
}

async function record(client, name, status, detail) {
  await client.query(
    `INSERT INTO public.test_results (suite, name, ok, detail)
     VALUES ('release-7-1-concurrency', $1, $2, $3)`,
    [name, status === "PASS", detail],
  );
  return { name, status, detail, ms: 0 };
}

async function seedTournament(client, slug) {
  // Session-level claim (is_local=false): each query is auto-commit outside BEGIN.
  await client.query(`SELECT set_config('request.jwt.claim.sub', $1, false)`, [MANAGER]);
  const { rows: tRows } = await client.query(
    `INSERT INTO public.tournaments (slug, name, age_group, date)
     VALUES ($1, $1, 'U13', DATE '2026-11-21')
     RETURNING id`,
    [slug],
  );
  const tournamentId = tRows[0].id;

  const { rows: fields } = await client.query(
    `INSERT INTO public.tournament_fields (tournament_id, name, sort_order)
     VALUES ($1, 'Feld 1', 1), ($1, 'Feld 2', 2)
     RETURNING id, name`,
    [tournamentId],
  );
  const fieldA = fields.find((f) => f.name === "Feld 1").id;
  const fieldB = fields.find((f) => f.name === "Feld 2").id;

  const { rows: apps } = await client.query(
    `INSERT INTO public.applications
       (tournament_id, status, contact_email, club_name, team_name, age_group)
     VALUES
       ($1, 'accepted', $2, 'CA', 'T1', 'U13'),
       ($1, 'accepted', $3, 'CB', 'T2', 'U13'),
       ($1, 'accepted', $4, 'CC', 'T3', 'U13'),
       ($1, 'accepted', $5, 'CD', 'T4', 'U13')
     RETURNING id, team_name`,
    [tournamentId, `${slug}-1@t.test`, `${slug}-2@t.test`, `${slug}-3@t.test`, `${slug}-4@t.test`],
  );
  const byName = Object.fromEntries(apps.map((a) => [a.team_name, a.id]));

  const { rows: matches } = await client.query(
    `INSERT INTO public.tournament_matches
       (tournament_id, field_id, home_application_id, away_application_id,
        phase, status, sort_order, scheduled_at, duration_minutes, row_version)
     VALUES
       ($1, $2, $3, $4, 'group', 'scheduled', 1, now() + interval '5 minutes', 12, 1),
       ($1, $5, $6, $7, 'group', 'scheduled', 2, now() + interval '5 minutes', 12, 1)
     RETURNING id, field_id`,
    [tournamentId, fieldA, byName.T1, byName.T2, fieldB, byName.T3, byName.T4],
  );
  const matchA = matches.find((m) => m.field_id === fieldA).id;
  const matchB = matches.find((m) => m.field_id === fieldB).id;

  return { tournamentId, fieldA, fieldB, matchA, matchB };
}

async function issueAndExchange(client, tournamentId, fieldId, label) {
  await client.query(`SELECT set_config('request.jwt.claim.sub', $1, false)`, [MANAGER]);
  const tokenHash = hashHex(`token:${label}:${tournamentId}:${fieldId}`);
  const { rows: issued } = await client.query(
    `SELECT public.issue_tournament_helper_token($1, $2, $3, $4, now() + interval '2 hours') AS r`,
    [tournamentId, fieldId, label, tokenHash],
  );
  const sessionHash = randomHash();
  const { rows: exchanged } = await client.query(
    `SELECT public.exchange_tournament_helper_token($1, $2, 3600) AS r`,
    [tokenHash, sessionHash],
  );
  return {
    tokenId: issued[0].r.token_id,
    tokenHash,
    sessionHash,
    exchange: exchanged[0].r,
  };
}

async function startLive(client, sessionHash, matchId) {
  const { rows } = await client.query(
    `SELECT row_version FROM public.tournament_matches WHERE id = $1`,
    [matchId],
  );
  const { rows: started } = await client.query(
    `SELECT public.helper_start_match($1, $2, $3) AS r`,
    [sessionHash, matchId, rows[0].row_version],
  );
  return started[0].r;
}

export async function runRelease71Concurrency(cluster) {
  const results = [];
  const setup = await connect(cluster);
  let fixture;
  try {
    await setup.query(`
      INSERT INTO auth.users (id, email)
      VALUES ('${MANAGER}', 'manager@disposable.test')
      ON CONFLICT (id) DO NOTHING
    `);
    await setup.query(`
      INSERT INTO public.rbac_user_roles (user_id, role_id)
      SELECT '${MANAGER}', id FROM public.rbac_roles WHERE key = 'TOURNAMENT_MANAGER'
      ON CONFLICT DO NOTHING
    `);
    // Slug prefix concurrency- so drift snapshot ignores these fixtures.
    fixture = await seedTournament(setup, `concurrency-r71-${Date.now()}`);
  } finally {
    await setup.end();
  }

  // -------------------------------------------------------------------------
  // A) Concurrent scoring from two independent sessions on the SAME match
  // -------------------------------------------------------------------------
  {
    const a = await connect(cluster);
    const b = await connect(cluster);
    const watch = await connect(cluster);
    try {
      const sessionA = await issueAndExchange(a, fixture.tournamentId, fixture.fieldA, "ConcA");
      // Second independent session on same token/field
      const sessionBHash = randomHash();
      await a.query(`SELECT public.exchange_tournament_helper_token($1, $2, 3600)`, [
        sessionA.tokenHash,
        sessionBHash,
      ]);
      await startLive(a, sessionA.sessionHash, fixture.matchA);

      const { rows: before } = await a.query(
        `SELECT row_version FROM public.tournament_matches WHERE id = $1`,
        [fixture.matchA],
      );
      const version = before[0].row_version;

      // Each RPC is its own auto-commit txn so FOR UPDATE serializes cleanly.
      const [r1, r2] = await Promise.all([
        settle(
          a.query(`SELECT public.helper_set_live_score($1, $2, $3, 1, 0, NULL, NULL) AS r`, [
            sessionA.sessionHash,
            fixture.matchA,
            version,
          ]),
        ),
        settle(
          b.query(`SELECT public.helper_set_live_score($1, $2, $3, 0, 1, NULL, NULL) AS r`, [
            sessionBHash,
            fixture.matchA,
            version,
          ]),
        ),
      ]);

      const oneOk = (r1.ok ? 1 : 0) + (r2.ok ? 1 : 0) === 1;
      const conflict =
        (!r1.ok && /40001|row version|conflict/i.test(String(r1.error?.message))) ||
        (!r2.ok && /40001|row version|conflict/i.test(String(r2.error?.message)));

      const { rows: after } = await watch.query(
        `SELECT live_home_score, live_away_score, home_score, away_score, row_version
         FROM public.tournament_matches WHERE id = $1`,
        [fixture.matchA],
      );
      const row = after[0];
      const officialUntouched = row.home_score == null && row.away_score == null;
      const pass = oneOk && conflict && officialUntouched && row.row_version === version + 1;

      results.push(
        await record(
          watch,
          "concurrent scoring two sessions",
          pass ? "PASS" : "FAIL",
          JSON.stringify({
            r1: r1.ok ? r1.value.rows?.[0]?.r : String(r1.error?.message),
            r2: r2.ok ? r2.value.rows?.[0]?.r : String(r2.error?.message),
            row,
          }),
        ),
      );
    } finally {
      await a.end();
      await b.end();
      await watch.end();
    }
  }

  // -------------------------------------------------------------------------
  // B) Concurrent finish — one wins, other conflict or idempotent
  // -------------------------------------------------------------------------
  {
    const a = await connect(cluster);
    const b = await connect(cluster);
    const watch = await connect(cluster);
    try {
      // Fresh match on field B
      const { tournamentId, fieldB, matchB } = await (async () => {
        const c = await connect(cluster);
        try {
          return await seedTournament(c, `concurrency-r71-finish-${Date.now()}`);
        } finally {
          await c.end();
        }
      })();

      const session = await issueAndExchange(a, tournamentId, fieldB, "FinishHelper");
      await startLive(a, session.sessionHash, matchB);
      await a.query(
        `SELECT public.helper_set_live_score($1, $2, (SELECT row_version FROM public.tournament_matches WHERE id = $2), 2, 1, NULL, NULL)`,
        [session.sessionHash, matchB],
      );

      const { rows: before } = await a.query(
        `SELECT row_version FROM public.tournament_matches WHERE id = $1`,
        [matchB],
      );
      const version = before[0].row_version;

      const [r1, r2] = await Promise.all([
        settle(
          a.query(
            `SELECT public.helper_finish_match($1, $2, $3, 2, 1, 'regular', NULL, NULL) AS r`,
            [session.sessionHash, matchB, version],
          ),
        ),
        settle(
          b.query(
            `SELECT public.helper_finish_match($1, $2, $3, 5, 5, 'regular', NULL, NULL) AS r`,
            [session.sessionHash, matchB, version],
          ),
        ),
      ]);

      const { rows: after } = await watch.query(
        `SELECT status, home_score, away_score, live_home_score
         FROM public.tournament_matches WHERE id = $1`,
        [matchB],
      );
      const row = after[0];
      const winnerPayload = r1.ok
        ? r1.value.rows?.[0]?.r
        : r2.ok
          ? r2.value.rows?.[0]?.r
          : null;
      const winnerOk = Boolean(winnerPayload?.ok);
      const noOverwrite =
        row.status === "completed" &&
        Number(row.home_score) === 2 &&
        Number(row.away_score) === 1 &&
        row.live_home_score == null;
      const loserMsg = String(
        (!r1.ok && r1.error?.message) || (!r2.ok && r2.error?.message) || "",
      );
      const secondClean =
        /40001|row version|conflict/i.test(loserMsg) ||
        r1.value?.rows?.[0]?.r?.idempotent === true ||
        r2.value?.rows?.[0]?.r?.idempotent === true ||
        ((r1.ok ? 1 : 0) + (r2.ok ? 1 : 0) === 1 &&
          (r1.ok ? r1.value.rows[0].r.idempotent !== true : true));

      results.push(
        await record(
          watch,
          "concurrent match finish",
          winnerOk && noOverwrite && (secondClean || (r1.ok ? 1 : 0) + (r2.ok ? 1 : 0) === 1)
            ? "PASS"
            : "FAIL",
          JSON.stringify({
            r1: r1.ok ? r1.value.rows?.[0]?.r : String(r1.error?.message),
            r2: r2.ok ? r2.value.rows?.[0]?.r : String(r2.error?.message),
            row,
          }),
        ),
      );
    } finally {
      await a.end();
      await b.end();
      await watch.end();
    }
  }

  // -------------------------------------------------------------------------
  // C) Concurrent token revoke + score mutation
  // -------------------------------------------------------------------------
  {
    const a = await connect(cluster);
    const b = await connect(cluster);
    const watch = await connect(cluster);
    try {
      const seeded = await (async () => {
        const c = await connect(cluster);
        try {
          return await seedTournament(c, `concurrency-r71-revoke-${Date.now()}`);
        } finally {
          await c.end();
        }
      })();

      const session = await issueAndExchange(a, seeded.tournamentId, seeded.fieldA, "RevokeRace");
      await startLive(a, session.sessionHash, seeded.matchA);
      const { rows: before } = await a.query(
        `SELECT row_version FROM public.tournament_matches WHERE id = $1`,
        [seeded.matchA],
      );
      const version = before[0].row_version;

      await b.query(`SELECT set_config('request.jwt.claim.sub', $1, false)`, [MANAGER]);

      const [scoreRes, revokeRes] = await Promise.all([
        settle(
          a.query(`SELECT public.helper_set_live_score($1, $2, $3, 4, 0, NULL, NULL) AS r`, [
            session.sessionHash,
            seeded.matchA,
            version,
          ]),
        ),
        settle(
          b.query(`SELECT public.revoke_tournament_helper_token($1) AS r`, [session.tokenId]),
        ),
      ]);

      // After both settle, ensure token is revoked then further scoring fails.
      if (!revokeRes.ok) {
        await settle(
          b.query(`SELECT public.revoke_tournament_helper_token($1) AS r`, [session.tokenId]),
        );
      }
      const { rows: verRows } = await watch.query(
        `SELECT row_version FROM public.tournament_matches WHERE id = $1`,
        [seeded.matchA],
      );
      const post = await settle(
        watch.query(`SELECT public.helper_set_live_score($1, $2, $3, 9, 9, NULL, NULL) AS r`, [
          session.sessionHash,
          seeded.matchA,
          verRows[0].row_version,
        ]),
      );

      const { rows: tokenRows } = await watch.query(
        `SELECT revoked_at IS NOT NULL AS revoked
         FROM public.tournament_helper_tokens WHERE id = $1`,
        [session.tokenId],
      );
      const revokeOk = Boolean(tokenRows[0]?.revoked);
      const postDenied = !post.ok;
      const pass = revokeOk && postDenied;

      results.push(
        await record(
          watch,
          "concurrent revoke + score mutation",
          pass ? "PASS" : "FAIL",
          JSON.stringify({
            score: scoreRes.ok ? scoreRes.value.rows?.[0]?.r : String(scoreRes.error?.message),
            revoke: revokeRes.ok ? revokeRes.value.rows?.[0]?.r : String(revokeRes.error?.message),
            post: post.ok ? post.value.rows?.[0]?.r : String(post.error?.message),
          }),
        ),
      );
    } finally {
      await a.end();
      await b.end();
      await watch.end();
    }
  }

  // -------------------------------------------------------------------------
  // D) Concurrent single-match result reset — one wins, other stale
  // -------------------------------------------------------------------------
  {
    const a = await connect(cluster);
    const b = await connect(cluster);
    const watch = await connect(cluster);
    try {
      const seeded = await (async () => {
        const c = await connect(cluster);
        try {
          return await seedTournament(c, `concurrency-r71-reset-${Date.now()}`);
        } finally {
          await c.end();
        }
      })();

      await a.query(`SELECT set_config('request.jwt.claim.sub', $1, false)`, [MANAGER]);
      await b.query(`SELECT set_config('request.jwt.claim.sub', $1, false)`, [MANAGER]);

      // Finish a match via direct state so both clients race the same reset.
      await a.query(
        `UPDATE public.tournament_matches
         SET status = 'completed',
             home_score = 2,
             away_score = 1,
             actual_started_at = now() - interval '12 minutes',
             actual_ended_at = now() - interval '1 minute',
             row_version = 7
         WHERE id = $1`,
        [seeded.matchA],
      );

      const { rows: before } = await a.query(
        `SELECT row_version, home_application_id, away_application_id, field_id, scheduled_at
         FROM public.tournament_matches WHERE id = $1`,
        [seeded.matchA],
      );
      const version = before[0].row_version;
      const pairing = before[0];

      const [r1, r2] = await Promise.all([
        settle(
          a.query(
            `SELECT public.reset_match_result_to_unplayed($1, $2, false) AS r`,
            [seeded.matchA, version],
          ),
        ),
        settle(
          b.query(
            `SELECT public.reset_match_result_to_unplayed($1, $2, false) AS r`,
            [seeded.matchA, version],
          ),
        ),
      ]);

      const { rows: after } = await watch.query(
        `SELECT status, home_score, away_score, actual_started_at, actual_ended_at,
                home_application_id, away_application_id, field_id, scheduled_at, row_version
         FROM public.tournament_matches WHERE id = $1`,
        [seeded.matchA],
      );
      const row = after[0];
      const oneOk = (r1.ok ? 1 : 0) + (r2.ok ? 1 : 0) === 1;
      const conflict =
        (!r1.ok && /40001|stale|row version|conflict/i.test(String(r1.error?.message))) ||
        (!r2.ok && /40001|stale|row version|conflict/i.test(String(r2.error?.message)));
      const cleared =
        row.status === "scheduled" &&
        row.home_score == null &&
        row.away_score == null &&
        row.actual_started_at == null &&
        row.actual_ended_at == null &&
        row.row_version === version + 1;
      const preserved =
        row.home_application_id === pairing.home_application_id &&
        row.away_application_id === pairing.away_application_id &&
        row.field_id === pairing.field_id &&
        String(row.scheduled_at) === String(pairing.scheduled_at);

      results.push(
        await record(
          watch,
          "concurrent single match result reset",
          oneOk && conflict && cleared && preserved ? "PASS" : "FAIL",
          JSON.stringify({
            r1: r1.ok ? r1.value.rows?.[0]?.r : String(r1.error?.message),
            r2: r2.ok ? r2.value.rows?.[0]?.r : String(r2.error?.message),
            row,
          }),
        ),
      );
    } finally {
      await a.end();
      await b.end();
      await watch.end();
    }
  }

  // -------------------------------------------------------------------------
  // E) Full-reset vs concurrent helper mutations — 5 cases × both orderings
  // Cases: start, set_live_score, pause, resume, finish
  // Orderings: helper→reset and reset→helper (sequential with fresh sessions)
  // -------------------------------------------------------------------------
  {
    const CASES = [
      "start",
      "set_live_score",
      "pause",
      "resume",
      "finish",
    ];
    const ORDERINGS = ["helper_then_reset", "reset_then_helper"];

    async function prepareLiveMatch(client, tournamentId, fieldId, matchId, label) {
      const session = await issueAndExchange(client, tournamentId, fieldId, label);
      await startLive(client, session.sessionHash, matchId);
      const { rows } = await client.query(
        `SELECT row_version, status, live_home_score, live_away_score
         FROM public.tournament_matches WHERE id = $1`,
        [matchId],
      );
      return { session, version: rows[0].row_version, row: rows[0] };
    }

    async function runHelperOp(client, sessionHash, matchId, version, op) {
      if (op === "start") {
        // Match may already be live — start again should conflict or be idempotent.
        return settle(
          client.query(`SELECT public.helper_start_match($1, $2, $3) AS r`, [
            sessionHash,
            matchId,
            version,
          ]),
        );
      }
      if (op === "set_live_score") {
        return settle(
          client.query(
            `SELECT public.helper_set_live_score($1, $2, $3, 3, 1, NULL, NULL) AS r`,
            [sessionHash, matchId, version],
          ),
        );
      }
      if (op === "pause") {
        return settle(
          client.query(
            `SELECT public.helper_pause_resume_match($1, $2, $3, true) AS r`,
            [sessionHash, matchId, version],
          ),
        );
      }
      if (op === "resume") {
        // Ensure paused first with current version.
        const paused = await settle(
          client.query(
            `SELECT public.helper_pause_resume_match($1, $2, $3, true) AS r`,
            [sessionHash, matchId, version],
          ),
        );
        if (!paused.ok) return paused;
        const { rows } = await client.query(
          `SELECT row_version FROM public.tournament_matches WHERE id = $1`,
          [matchId],
        );
        return settle(
          client.query(
            `SELECT public.helper_pause_resume_match($1, $2, $3, false) AS r`,
            [sessionHash, matchId, rows[0].row_version],
          ),
        );
      }
      // finish
      return settle(
        client.query(
          `SELECT public.helper_finish_match($1, $2, $3, 2, 1, 'regular', NULL, NULL) AS r`,
          [sessionHash, matchId, version],
        ),
      );
    }

    for (const op of CASES) {
      for (const ordering of ORDERINGS) {
        const admin = await connect(cluster);
        const helper = await connect(cluster);
        const watch = await connect(cluster);
        try {
          const seeded = await (async () => {
            const c = await connect(cluster);
            try {
              return await seedTournament(
                c,
                `concurrency-r71-fullreset-${op}-${ordering}-${Date.now()}`,
              );
            } finally {
              await c.end();
            }
          })();

          await admin.query(`SELECT set_config('request.jwt.claim.sub', $1, false)`, [
            MANAGER,
          ]);

          let helperResult;
          let resetResult;
          let sessionHash;
          let staleVersion;

          if (op === "start" && ordering === "helper_then_reset") {
            // Real start on a scheduled match, then full reset clears it.
            const session = await issueAndExchange(
              helper,
              seeded.tournamentId,
              seeded.fieldA,
              `FR-${op}-${ordering}`,
            );
            sessionHash = session.sessionHash;
            const { rows } = await helper.query(
              `SELECT row_version FROM public.tournament_matches WHERE id = $1`,
              [seeded.matchA],
            );
            staleVersion = rows[0].row_version;
            helperResult = await runHelperOp(
              helper,
              sessionHash,
              seeded.matchA,
              staleVersion,
              op,
            );
            resetResult = await settle(
              admin.query(
                `SELECT public.reset_tournament_results_to_unplayed($1, true) AS r`,
                [seeded.tournamentId],
              ),
            );
          } else {
            const prepared = await prepareLiveMatch(
              helper,
              seeded.tournamentId,
              seeded.fieldA,
              seeded.matchA,
              `FR-${op}-${ordering}`,
            );
            sessionHash = prepared.session.sessionHash;
            staleVersion = prepared.version;

            if (ordering === "helper_then_reset") {
              helperResult = await runHelperOp(
                helper,
                sessionHash,
                seeded.matchA,
                staleVersion,
                op,
              );
              // Full reset after helper — must clear play state regardless of helper outcome.
              resetResult = await settle(
                admin.query(
                  `SELECT public.reset_tournament_results_to_unplayed($1, true) AS r`,
                  [seeded.tournamentId],
                ),
              );
            } else {
              // reset_then_helper: reset first, then helper with STALE version must fail.
              resetResult = await settle(
                admin.query(
                  `SELECT public.reset_tournament_results_to_unplayed($1, true) AS r`,
                  [seeded.tournamentId],
                ),
              );
              helperResult = await runHelperOp(
                helper,
                sessionHash,
                seeded.matchA,
                staleVersion,
                op,
              );
            }
          }

          const { rows: after } = await watch.query(
            `SELECT status, home_score, away_score, live_home_score, live_away_score,
                    actual_started_at, actual_ended_at, paused_at, row_version
             FROM public.tournament_matches WHERE id = $1`,
            [seeded.matchA],
          );
          const row = after[0];
          const cleared =
            row.status === "scheduled" &&
            row.home_score == null &&
            row.away_score == null &&
            row.live_home_score == null &&
            row.live_away_score == null &&
            row.actual_started_at == null &&
            row.actual_ended_at == null &&
            row.paused_at == null;

          const resetOk = resetResult.ok === true;
          let pass = false;
          if (ordering === "helper_then_reset") {
            // Helper may succeed or fail (e.g. re-start while live); reset must win cleanly.
            pass = resetOk && cleared;
          } else {
            // After reset, stale helper must not re-dirty the cleared match.
            const helperRejected = helperResult.ok === false;
            pass = resetOk && cleared && helperRejected;
          }

          results.push(
            await record(
              watch,
              `full-reset vs helper ${op} (${ordering})`,
              pass ? "PASS" : "FAIL",
              JSON.stringify({
                ordering,
                op,
                helper: helperResult.ok
                  ? helperResult.value.rows?.[0]?.r
                  : String(helperResult.error?.message),
                reset: resetResult.ok
                  ? resetResult.value.rows?.[0]?.r
                  : String(resetResult.error?.message),
                row,
              }),
            ),
          );
        } finally {
          await admin.end();
          await helper.end();
          await watch.end();
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // F) Empty-field atomic lock — two concurrent starts on a FREE field
  //    SELECT FOR UPDATE on live rows alone is insufficient; field row lock
  //    must serialize so exactly one start wins.
  // -------------------------------------------------------------------------
  {
    const a = await connect(cluster);
    const b = await connect(cluster);
    const watch = await connect(cluster);
    try {
      const seeded = await (async () => {
        const c = await connect(cluster);
        try {
          await c.query(`SELECT set_config('request.jwt.claim.sub', $1, false)`, [MANAGER]);
          const { rows: tRows } = await c.query(
            `INSERT INTO public.tournaments (slug, name, age_group, date)
             VALUES ($1, $1, 'U13', DATE '2026-11-21')
             RETURNING id`,
            [`concurrency-r71-empty-field-${Date.now()}`],
          );
          const tournamentId = tRows[0].id;
          const { rows: fields } = await c.query(
            `INSERT INTO public.tournament_fields (tournament_id, name, sort_order)
             VALUES ($1, 'Feld 1', 1)
             RETURNING id`,
            [tournamentId],
          );
          const fieldId = fields[0].id;
          const { rows: apps } = await c.query(
            `INSERT INTO public.applications
               (tournament_id, status, contact_email, club_name, team_name, age_group)
             VALUES
               ($1, 'accepted', $2, 'CA', 'T1', 'U13'),
               ($1, 'accepted', $3, 'CB', 'T2', 'U13'),
               ($1, 'accepted', $4, 'CC', 'T3', 'U13'),
               ($1, 'accepted', $5, 'CD', 'T4', 'U13')
             RETURNING id, team_name`,
            [
              tournamentId,
              `empty-1-${Date.now()}@t.test`,
              `empty-2-${Date.now()}@t.test`,
              `empty-3-${Date.now()}@t.test`,
              `empty-4-${Date.now()}@t.test`,
            ],
          );
          const byName = Object.fromEntries(apps.map((row) => [row.team_name, row.id]));
          // Two different scheduled matches on the SAME empty field.
          const { rows: matches } = await c.query(
            `INSERT INTO public.tournament_matches
               (tournament_id, field_id, home_application_id, away_application_id,
                phase, status, sort_order, scheduled_at, duration_minutes, row_version)
             VALUES
               ($1, $2, $3, $4, 'group', 'scheduled', 1, now() + interval '5 minutes', 12, 1),
               ($1, $2, $5, $6, 'group', 'scheduled', 2, now() + interval '20 minutes', 12, 1)
             RETURNING id, sort_order`,
            [tournamentId, fieldId, byName.T1, byName.T2, byName.T3, byName.T4],
          );
          const match1 = matches.find((m) => Number(m.sort_order) === 1).id;
          const match2 = matches.find((m) => Number(m.sort_order) === 2).id;
          return { tournamentId, fieldId, match1, match2 };
        } finally {
          await c.end();
        }
      })();

      const helperA = await issueAndExchange(
        a,
        seeded.tournamentId,
        seeded.fieldId,
        "EmptyFieldA",
      );
      const helperB = await issueAndExchange(
        b,
        seeded.tournamentId,
        seeded.fieldId,
        "EmptyFieldB",
      );

      const [r1, r2] = await Promise.all([
        settle(
          a.query(`SELECT public.helper_start_match($1, $2, 1) AS r`, [
            helperA.sessionHash,
            seeded.match1,
          ]),
        ),
        settle(
          b.query(`SELECT public.helper_start_match($1, $2, 1) AS r`, [
            helperB.sessionHash,
            seeded.match2,
          ]),
        ),
      ]);

      const { rows: liveRows } = await watch.query(
        `SELECT id, status FROM public.tournament_matches
         WHERE tournament_id = $1 AND status = 'live'`,
        [seeded.tournamentId],
      );
      const oneLive = liveRows.length === 1;
      const oneOk = (r1.ok ? 1 : 0) + (r2.ok ? 1 : 0) === 1;
      const loserMsg = String(
        (!r1.ok && r1.error?.message) || (!r2.ok && r2.error?.message) || "",
      );
      const rejectedBusy = /active match|already has/i.test(loserMsg);

      results.push(
        await record(
          watch,
          "empty-field concurrent helper starts serialize",
          oneOk && oneLive && rejectedBusy ? "PASS" : "FAIL",
          JSON.stringify({
            r1: r1.ok ? r1.value.rows?.[0]?.r : String(r1.error?.message),
            r2: r2.ok ? r2.value.rows?.[0]?.r : String(r2.error?.message),
            liveCount: liveRows.length,
            liveIds: liveRows.map((row) => row.id),
          }),
        ),
      );
    } finally {
      await a.end();
      await b.end();
      await watch.end();
    }
  }

  // -------------------------------------------------------------------------
  // G) Admin + helper concurrent start on empty field (different matches)
  // -------------------------------------------------------------------------
  {
    const admin = await connect(cluster);
    const helper = await connect(cluster);
    const watch = await connect(cluster);
    try {
      const seeded = await (async () => {
        const c = await connect(cluster);
        try {
          await c.query(`SELECT set_config('request.jwt.claim.sub', $1, false)`, [MANAGER]);
          const { rows: tRows } = await c.query(
            `INSERT INTO public.tournaments (slug, name, age_group, date)
             VALUES ($1, $1, 'U13', DATE '2026-11-21')
             RETURNING id`,
            [`concurrency-r71-admin-helper-empty-${Date.now()}`],
          );
          const tournamentId = tRows[0].id;
          const { rows: fields } = await c.query(
            `INSERT INTO public.tournament_fields (tournament_id, name, sort_order)
             VALUES ($1, 'Feld 1', 1)
             RETURNING id`,
            [tournamentId],
          );
          const fieldId = fields[0].id;
          const { rows: apps } = await c.query(
            `INSERT INTO public.applications
               (tournament_id, status, contact_email, club_name, team_name, age_group)
             VALUES
               ($1, 'accepted', $2, 'CA', 'T1', 'U13'),
               ($1, 'accepted', $3, 'CB', 'T2', 'U13'),
               ($1, 'accepted', $4, 'CC', 'T3', 'U13'),
               ($1, 'accepted', $5, 'CD', 'T4', 'U13')
             RETURNING id, team_name`,
            [
              tournamentId,
              `ah-1-${Date.now()}@t.test`,
              `ah-2-${Date.now()}@t.test`,
              `ah-3-${Date.now()}@t.test`,
              `ah-4-${Date.now()}@t.test`,
            ],
          );
          const byName = Object.fromEntries(apps.map((row) => [row.team_name, row.id]));
          const { rows: matches } = await c.query(
            `INSERT INTO public.tournament_matches
               (tournament_id, field_id, home_application_id, away_application_id,
                phase, status, sort_order, scheduled_at, duration_minutes, row_version)
             VALUES
               ($1, $2, $3, $4, 'group', 'scheduled', 1, now() + interval '5 minutes', 12, 1),
               ($1, $2, $5, $6, 'group', 'scheduled', 2, now() + interval '20 minutes', 12, 1)
             RETURNING id, sort_order`,
            [tournamentId, fieldId, byName.T1, byName.T2, byName.T3, byName.T4],
          );
          return {
            tournamentId,
            fieldId,
            match1: matches.find((m) => Number(m.sort_order) === 1).id,
            match2: matches.find((m) => Number(m.sort_order) === 2).id,
          };
        } finally {
          await c.end();
        }
      })();

      await admin.query(`SELECT set_config('request.jwt.claim.sub', $1, false)`, [MANAGER]);
      const session = await issueAndExchange(
        helper,
        seeded.tournamentId,
        seeded.fieldId,
        "AdminHelperEmpty",
      );

      const [rAdmin, rHelper] = await Promise.all([
        settle(
          admin.query(`SELECT public.admin_start_match($1, 1) AS r`, [seeded.match1]),
        ),
        settle(
          helper.query(`SELECT public.helper_start_match($1, $2, 1) AS r`, [
            session.sessionHash,
            seeded.match2,
          ]),
        ),
      ]);

      const { rows: liveRows } = await watch.query(
        `SELECT id FROM public.tournament_matches
         WHERE tournament_id = $1 AND status = 'live'`,
        [seeded.tournamentId],
      );
      const oneLive = liveRows.length === 1;
      const oneOk = (rAdmin.ok ? 1 : 0) + (rHelper.ok ? 1 : 0) === 1;
      const loserMsg = String(
        (!rAdmin.ok && rAdmin.error?.message) ||
          (!rHelper.ok && rHelper.error?.message) ||
          "",
      );
      const rejectedBusy = /active match|already has/i.test(loserMsg);

      results.push(
        await record(
          watch,
          "empty-field concurrent admin+helper starts serialize",
          oneOk && oneLive && rejectedBusy ? "PASS" : "FAIL",
          JSON.stringify({
            rAdmin: rAdmin.ok
              ? rAdmin.value.rows?.[0]?.r
              : String(rAdmin.error?.message),
            rHelper: rHelper.ok
              ? rHelper.value.rows?.[0]?.r
              : String(rHelper.error?.message),
            liveCount: liveRows.length,
          }),
        ),
      );
    } finally {
      await admin.end();
      await helper.end();
      await watch.end();
    }
  }

  // -------------------------------------------------------------------------
  // H) Parallel starts on different fields must both succeed
  // -------------------------------------------------------------------------
  {
    const a = await connect(cluster);
    const b = await connect(cluster);
    const watch = await connect(cluster);
    try {
      const seeded = await seedTournament(
        watch,
        `concurrency-r71-parallel-fields-${Date.now()}`,
      );
      const sessionA = await issueAndExchange(
        a,
        seeded.tournamentId,
        seeded.fieldA,
        "ParallelA",
      );
      const sessionB = await issueAndExchange(
        b,
        seeded.tournamentId,
        seeded.fieldB,
        "ParallelB",
      );

      const [r1, r2] = await Promise.all([
        settle(
          a.query(`SELECT public.helper_start_match($1, $2, 1) AS r`, [
            sessionA.sessionHash,
            seeded.matchA,
          ]),
        ),
        settle(
          b.query(`SELECT public.helper_start_match($1, $2, 1) AS r`, [
            sessionB.sessionHash,
            seeded.matchB,
          ]),
        ),
      ]);

      const bothOk = r1.ok && r2.ok;
      const { rows: liveRows } = await watch.query(
        `SELECT id FROM public.tournament_matches
         WHERE tournament_id = $1 AND status = 'live'`,
        [seeded.tournamentId],
      );

      results.push(
        await record(
          watch,
          "parallel starts different fields both succeed",
          bothOk && liveRows.length === 2 ? "PASS" : "FAIL",
          JSON.stringify({
            r1: r1.ok ? r1.value.rows?.[0]?.r : String(r1.error?.message),
            r2: r2.ok ? r2.value.rows?.[0]?.r : String(r2.error?.message),
            liveCount: liveRows.length,
          }),
        ),
      );
    } finally {
      await a.end();
      await b.end();
      await watch.end();
    }
  }

  return results;
}
