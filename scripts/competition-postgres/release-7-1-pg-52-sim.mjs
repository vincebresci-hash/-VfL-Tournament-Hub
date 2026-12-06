/**
 * Release 7.1 Phase 6 — integrated 52-game PG simulation (disposable DB only).
 * Real RPCs: helper start/pause/resume/interim/finish + admin full reset.
 * 18 teams · 3 fields · 36 league + 16 KO = 52.
 * Run A → full reset BEFORE/AFTER compare → Run B (different scores, no schedule regen).
 */
import { openClient } from "./cluster.mjs";
import { createHash, randomBytes } from "node:crypto";

const MANAGER = "11111111-1111-4111-8111-111111111111";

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
     VALUES ('release-7-1-pg-52', $1, $2, $3)`,
    [name, status === "PASS", detail],
  );
  return { name, status, detail, ms: 0 };
}

async function ensureManager(client) {
  await client.query(`
    INSERT INTO auth.users (id, email)
    VALUES ('${MANAGER}', 'manager@disposable.test')
    ON CONFLICT (id) DO NOTHING
  `);
  await client.query(`
    INSERT INTO public.rbac_user_roles (user_id, role_id)
    SELECT '${MANAGER}', id FROM public.rbac_roles WHERE key = 'TOURNAMENT_MANAGER'
    ON CONFLICT DO NOTHING
  `);
  await client.query(`SELECT set_config('request.jwt.claim.sub', $1, false)`, [MANAGER]);
}

async function issueHelper(client, tournamentId, fieldId, label) {
  await client.query(`SELECT set_config('request.jwt.claim.sub', $1, false)`, [MANAGER]);
  const tokenHash = hashHex(`pg52:${label}:${tournamentId}:${fieldId}`);
  await client.query(
    `SELECT public.issue_tournament_helper_token($1, $2, $3, $4, now() + interval '8 hours') AS r`,
    [tournamentId, fieldId, label, tokenHash],
  );
  const sessionHash = randomHash();
  await client.query(`SELECT public.exchange_tournament_helper_token($1, $2, 28800) AS r`, [
    tokenHash,
    sessionHash,
  ]);
  return sessionHash;
}

/** Circle method: `rounds` perfect pairings for even team count (18→9 pairs/round). */
function circleRounds(teamCount, rounds) {
  const rest = Array.from({ length: teamCount - 1 }, (_, i) => i + 1);
  const result = [];
  for (let r = 0; r < rounds; r += 1) {
    const order = [0, ...rest];
    const pairs = [];
    for (let i = 0; i < teamCount / 2; i += 1) {
      pairs.push([order[i], order[teamCount - 1 - i]]);
    }
    result.push(pairs);
    rest.unshift(rest.pop());
  }
  return result;
}

function buildLeaguePairs(teamIds) {
  const pairs = [];
  for (const round of circleRounds(teamIds.length, 4)) {
    for (const [home, away] of round) {
      pairs.push([teamIds[home], teamIds[away]]);
    }
  }
  return pairs;
}

async function seedCl52(client, slug) {
  await ensureManager(client);
  const { rows: tRows } = await client.query(
    `INSERT INTO public.tournaments
       (slug, name, age_group, date, competition_format, league_matches_per_team, knockout_cutoff)
     VALUES ($1, $1, 'U13', DATE '2026-06-13', 'champions-league', 4, 16)
     RETURNING id`,
    [slug],
  );
  const tournamentId = tRows[0].id;

  const { rows: fields } = await client.query(
    `INSERT INTO public.tournament_fields (tournament_id, name, sort_order)
     VALUES ($1, 'Feld 1', 1), ($1, 'Feld 2', 2), ($1, 'Feld 3', 3)
     RETURNING id, sort_order`,
    [tournamentId],
  );
  const fieldIds = fields
    .slice()
    .sort((a, b) => Number(a.sort_order) - Number(b.sort_order))
    .map((f) => f.id);

  const teamIds = [];
  for (let n = 1; n <= 18; n += 1) {
    const { rows } = await client.query(
      `INSERT INTO public.applications
         (tournament_id, status, contact_email, club_name, team_name, age_group)
       VALUES ($1, 'accepted', $2, $3, $4, 'U13')
       RETURNING id`,
      [tournamentId, `t${n}@pg52.test`, `Club ${n}`, `Team ${String(n).padStart(2, "0")}`],
    );
    teamIds.push(rows[0].id);
  }

  const pairs = buildLeaguePairs(teamIds);
  if (pairs.length !== 36) {
    throw new Error(`expected 36 league pairs, got ${pairs.length}`);
  }

  let sortOrder = 1;
  for (let i = 0; i < pairs.length; i += 1) {
    const [home, away] = pairs[i];
    const fieldId = fieldIds[i % 3];
    const minutes = 8 * 60 + i * 15;
    await client.query(
      `INSERT INTO public.tournament_matches
         (tournament_id, field_id, home_application_id, away_application_id,
          phase, status, sort_order, scheduled_at, duration_minutes, row_version)
       VALUES
         ($1, $2, $3, $4, 'group', 'scheduled', $5,
          (TIMESTAMP '2026-06-13 00:00:00+02' + make_interval(mins => $6)),
          12, 1)`,
      [tournamentId, fieldId, home, away, sortOrder, minutes],
    );
    sortOrder += 1;
  }

  const koPlan = [
    ...Array.from({ length: 8 }, (_, i) => ({
      round: "round-of-16",
      homeSeed: i * 2 + 1,
      awaySeed: i * 2 + 2,
    })),
    ...Array.from({ length: 4 }, () => ({ round: "quarterfinal", homeSeed: null, awaySeed: null })),
    ...Array.from({ length: 2 }, () => ({ round: "semifinal", homeSeed: null, awaySeed: null })),
    { round: "third-place", homeSeed: null, awaySeed: null },
    { round: "final", homeSeed: null, awaySeed: null },
  ];

  for (let i = 0; i < koPlan.length; i += 1) {
    const k = koPlan[i];
    const fieldId = fieldIds[i % 3];
    const minutes = 8 * 60 + (36 + i) * 15;
    await client.query(
      `INSERT INTO public.tournament_matches
         (tournament_id, field_id, phase, round, home_seed, away_seed,
          status, sort_order, scheduled_at, duration_minutes, row_version)
       VALUES
         ($1, $2, 'knockout', $3, $4, $5, 'scheduled', $6,
          (TIMESTAMP '2026-06-13 00:00:00+02' + make_interval(mins => $7)),
          12, 1)`,
      [tournamentId, fieldId, k.round, k.homeSeed, k.awaySeed, sortOrder, minutes],
    );
    sortOrder += 1;
  }

  const { rows: countRows } = await client.query(
    `SELECT
       count(*) FILTER (WHERE phase = 'group')::int AS league,
       count(*) FILTER (WHERE phase = 'knockout')::int AS ko,
       count(*)::int AS total
     FROM public.tournament_matches WHERE tournament_id = $1`,
    [tournamentId],
  );

  return {
    tournamentId,
    fieldIds,
    teamIds,
    counts: countRows[0],
  };
}

async function structuralSnapshot(client, tournamentId) {
  const { rows } = await client.query(
    `SELECT id, field_id, home_application_id, away_application_id,
            phase, round, status, sort_order, scheduled_at::text AS scheduled_at,
            home_score, away_score, live_home_score, live_away_score,
            actual_started_at::text AS actual_started_at,
            actual_ended_at::text AS actual_ended_at,
            paused_at::text AS paused_at,
            COALESCE(home_seed::text, '') AS home_seed,
            COALESCE(away_seed::text, '') AS away_seed
     FROM public.tournament_matches
     WHERE tournament_id = $1
     ORDER BY sort_order, id`,
    [tournamentId],
  );
  return rows;
}

function structureKey(row) {
  return [
    row.id,
    row.field_id,
    row.phase,
    row.round ?? "",
    row.sort_order,
    row.scheduled_at,
    row.home_seed,
    row.away_seed,
  ].join("|");
}

async function playMatchLifecycle(client, sessionHash, matchId, homeScore, awayScore, opts = {}) {
  const { rows: before } = await client.query(
    `SELECT row_version FROM public.tournament_matches WHERE id = $1`,
    [matchId],
  );
  let version = before[0].row_version;
  await client.query(`SELECT public.helper_start_match($1, $2, $3) AS r`, [
    sessionHash,
    matchId,
    version,
  ]);
  version += 1;

  if (opts.pause) {
    await client.query(`SELECT public.helper_pause_resume_match($1, $2, $3, true) AS r`, [
      sessionHash,
      matchId,
      version,
    ]);
    version += 1;
    await client.query(`SELECT public.helper_pause_resume_match($1, $2, $3, false) AS r`, [
      sessionHash,
      matchId,
      version,
    ]);
    version += 1;
  }

  await client.query(
    `SELECT public.helper_set_live_score($1, $2, $3, $4, $5, NULL, NULL) AS r`,
    [sessionHash, matchId, version, homeScore, awayScore],
  );
  version += 1;

  const { rows: interim } = await client.query(
    `SELECT home_score, away_score, live_home_score, live_away_score
     FROM public.tournament_matches WHERE id = $1`,
    [matchId],
  );
  if (interim[0].home_score != null || interim[0].away_score != null) {
    throw new Error(`interim wrote official scores on ${matchId}`);
  }
  if (
    Number(interim[0].live_home_score) !== homeScore ||
    Number(interim[0].live_away_score) !== awayScore
  ) {
    throw new Error(`interim scores not stored on ${matchId}`);
  }

  await client.query(
    `SELECT public.helper_finish_match($1, $2, $3, $4, $5, 'regular', NULL, NULL) AS r`,
    [sessionHash, matchId, version, homeScore, awayScore],
  );
}

async function assignR16(client, tournamentId, teamIds) {
  const { rows: r16 } = await client.query(
    `SELECT id FROM public.tournament_matches
     WHERE tournament_id = $1 AND phase = 'knockout' AND round = 'round-of-16'
     ORDER BY sort_order`,
    [tournamentId],
  );
  for (let i = 0; i < r16.length; i += 1) {
    await client.query(
      `UPDATE public.tournament_matches
       SET home_application_id = $2, away_application_id = $3, updated_at = now()
       WHERE id = $1`,
      [r16[i].id, teamIds[i * 2], teamIds[i * 2 + 1]],
    );
  }
}

function winnersOf(matches) {
  return matches.map((m) =>
    Number(m.home_score) >= Number(m.away_score) ? m.home_application_id : m.away_application_id,
  );
}

function losersOf(matches) {
  return matches.map((m) =>
    Number(m.home_score) >= Number(m.away_score) ? m.away_application_id : m.home_application_id,
  );
}

async function loadRound(client, tournamentId, round) {
  const { rows } = await client.query(
    `SELECT id, home_application_id, away_application_id, home_score, away_score
     FROM public.tournament_matches
     WHERE tournament_id = $1 AND phase = 'knockout' AND round = $2
     ORDER BY sort_order`,
    [tournamentId, round],
  );
  return rows;
}

async function assignPairs(client, matchIds, teamPairs) {
  for (let i = 0; i < matchIds.length; i += 1) {
    const [home, away] = teamPairs[i];
    await client.query(
      `UPDATE public.tournament_matches
       SET home_application_id = $2, away_application_id = $3
       WHERE id = $1`,
      [matchIds[i], home, away],
    );
  }
}

async function playRoundOnFields(clientsByField, fieldIds, sessionByField, matches, scoreFn, withPause) {
  const byField = new Map(fieldIds.map((id) => [id, []]));
  for (const match of matches) {
    byField.get(match.field_id)?.push(match);
  }
  await Promise.all(
    fieldIds.map(async (fieldId) => {
      const client = clientsByField.get(fieldId);
      const session = sessionByField.get(fieldId);
      for (const match of byField.get(fieldId) ?? []) {
        const [home, away] = scoreFn(match);
        await playMatchLifecycle(client, session, match.id, home, away, {
          pause: withPause && Number(match.sort_order) % 7 === 0,
        });
      }
    }),
  );
}

async function runTournamentPass(cluster, seeded, scoreOffset) {
  const helpers = await Promise.all(seeded.fieldIds.map(() => connect(cluster)));
  const sessions = new Map();
  try {
    for (let i = 0; i < seeded.fieldIds.length; i += 1) {
      const fieldId = seeded.fieldIds[i];
      sessions.set(
        fieldId,
        await issueHelper(helpers[i], seeded.tournamentId, fieldId, `PG52-H${i + 1}-${scoreOffset}`),
      );
    }
    const clientsByField = new Map(
      seeded.fieldIds.map((fieldId, i) => [fieldId, helpers[i]]),
    );

    const { rows: league } = await helpers[0].query(
      `SELECT id, field_id, sort_order FROM public.tournament_matches
       WHERE tournament_id = $1 AND phase = 'group' AND status = 'scheduled'
       ORDER BY sort_order`,
      [seeded.tournamentId],
    );

    await playRoundOnFields(
      clientsByField,
      seeded.fieldIds,
      sessions,
      league,
      (m) => [(Number(m.sort_order) + scoreOffset) % 5, (Number(m.sort_order) * 2 + scoreOffset) % 4],
      scoreOffset === 0,
    );

    await assignR16(helpers[0], seeded.tournamentId, seeded.teamIds);

    const playKo = async (round) => {
      const { rows } = await helpers[0].query(
        `SELECT id, field_id, sort_order FROM public.tournament_matches
         WHERE tournament_id = $1 AND phase = 'knockout' AND round = $2
           AND home_application_id IS NOT NULL AND away_application_id IS NOT NULL
           AND status = 'scheduled'
         ORDER BY sort_order`,
        [seeded.tournamentId, round],
      );
      if (!rows.length) return;
      await playRoundOnFields(
        clientsByField,
        seeded.fieldIds,
        sessions,
        rows,
        (m) => [
          (Number(m.sort_order) + scoreOffset + 1) % 4,
          (Number(m.sort_order) + scoreOffset) % 3,
        ],
        false,
      );
    };

    await playKo("round-of-16");
    {
      const done = await loadRound(helpers[0], seeded.tournamentId, "round-of-16");
      const next = await loadRound(helpers[0], seeded.tournamentId, "quarterfinal");
      const w = winnersOf(done);
      await assignPairs(
        helpers[0],
        next.map((m) => m.id),
        [
          [w[0], w[1]],
          [w[2], w[3]],
          [w[4], w[5]],
          [w[6], w[7]],
        ],
      );
    }
    await playKo("quarterfinal");
    {
      const done = await loadRound(helpers[0], seeded.tournamentId, "quarterfinal");
      const next = await loadRound(helpers[0], seeded.tournamentId, "semifinal");
      const w = winnersOf(done);
      await assignPairs(
        helpers[0],
        next.map((m) => m.id),
        [
          [w[0], w[1]],
          [w[2], w[3]],
        ],
      );
    }
    await playKo("semifinal");
    {
      const sf = await loadRound(helpers[0], seeded.tournamentId, "semifinal");
      const w = winnersOf(sf);
      const l = losersOf(sf);
      const third = await loadRound(helpers[0], seeded.tournamentId, "third-place");
      const fin = await loadRound(helpers[0], seeded.tournamentId, "final");
      if (third[0]) await assignPairs(helpers[0], [third[0].id], [[l[0], l[1]]]);
      if (fin[0]) await assignPairs(helpers[0], [fin[0].id], [[w[0], w[1]]]);
    }
    await playKo("third-place");
    await playKo("final");

    const { rows: summary } = await helpers[0].query(
      `SELECT
         count(*)::int AS total,
         count(*) FILTER (WHERE status = 'completed')::int AS completed,
         count(*) FILTER (WHERE status = 'scheduled')::int AS scheduled,
         count(*) FILTER (WHERE status = 'live')::int AS live
       FROM public.tournament_matches WHERE tournament_id = $1`,
      [seeded.tournamentId],
    );
    return summary[0];
  } finally {
    await Promise.all(helpers.map((c) => c.end()));
  }
}

export async function runRelease71Pg52Sim(cluster) {
  const results = [];
  const setup = await connect(cluster);
  let seeded;
  try {
    seeded = await seedCl52(setup, `pg52-r71-${Date.now()}`);
    results.push(
      await record(
        setup,
        "seed CL 18/3/52 structure",
        seeded.counts.total === 52 &&
          seeded.counts.league === 36 &&
          seeded.counts.ko === 16
          ? "PASS"
          : "FAIL",
        JSON.stringify(seeded.counts),
      ),
    );
  } catch (error) {
    results.push(
      await record(
        setup,
        "seed CL 18/3/52 structure",
        "FAIL",
        error instanceof Error ? error.message : String(error),
      ),
    );
    await setup.end();
    return results;
  }

  const beforeStructure = await structuralSnapshot(setup, seeded.tournamentId);
  await setup.end();

  {
    const watch = await connect(cluster);
    try {
      let summary;
      try {
        summary = await runTournamentPass(cluster, seeded, 0);
      } catch (error) {
        results.push(
          await record(
            watch,
            "Run A play 52 with 3 helpers",
            "FAIL",
            error instanceof Error ? error.message : String(error),
          ),
        );
        return results;
      }
      results.push(
        await record(
          watch,
          "Run A play 52 with 3 helpers",
          summary.total === 52 && summary.completed === 52 && summary.live === 0
            ? "PASS"
            : "FAIL",
          JSON.stringify(summary),
        ),
      );
    } finally {
      await watch.end();
    }
  }

  {
    const admin = await connect(cluster);
    try {
      await ensureManager(admin);
      const beforePlay = await structuralSnapshot(admin, seeded.tournamentId);
      const { rows: resetRows } = await admin.query(
        `SELECT public.reset_tournament_results_to_unplayed($1, true) AS r`,
        [seeded.tournamentId],
      );
      const after = await structuralSnapshot(admin, seeded.tournamentId);

      const idsPreserved =
        beforeStructure.length === after.length &&
        beforeStructure.every((row, i) => structureKey(row) === structureKey(after[i]));

      const schedulePreserved = after.every((row, i) => {
        const b = beforeStructure[i];
        return (
          row.id === b.id &&
          row.field_id === b.field_id &&
          row.scheduled_at === b.scheduled_at &&
          Number(row.sort_order) === Number(b.sort_order) &&
          row.phase === b.phase
        );
      });

      const cleared = after.every(
        (row) =>
          row.status === "scheduled" &&
          row.home_score == null &&
          row.away_score == null &&
          row.live_home_score == null &&
          row.live_away_score == null &&
          row.actual_started_at == null &&
          row.actual_ended_at == null &&
          row.paused_at == null &&
          (row.phase !== "knockout" ||
            (row.home_application_id == null && row.away_application_id == null)),
      );

      const leagueTeams = beforeStructure.filter((r) => r.phase === "group");
      const leagueTeamsPreserved = after
        .filter((row) => row.phase === "group")
        .every((row, i) => {
          const b = leagueTeams[i];
          return (
            row.home_application_id === b.home_application_id &&
            row.away_application_id === b.away_application_id
          );
        });

      results.push(
        await record(
          admin,
          "full reset preserves structure clears play state",
          resetRows[0]?.r &&
            schedulePreserved &&
            cleared &&
            leagueTeamsPreserved &&
            idsPreserved
            ? "PASS"
            : "FAIL",
          JSON.stringify({
            reset: resetRows[0]?.r,
            beforeCompleted: beforePlay.filter((r) => r.status === "completed").length,
            afterScheduled: after.filter((r) => r.status === "scheduled").length,
            schedulePreserved,
            cleared,
            leagueTeamsPreserved,
            idsPreserved,
          }),
        ),
      );
    } finally {
      await admin.end();
    }
  }

  {
    const watch = await connect(cluster);
    try {
      const afterReset = await structuralSnapshot(watch, seeded.tournamentId);
      const scheduleUnchanged = afterReset.every((row, i) => {
        const b = beforeStructure[i];
        return row.scheduled_at === b.scheduled_at && row.field_id === b.field_id && row.id === b.id;
      });

      let summary;
      try {
        summary = await runTournamentPass(cluster, seeded, 2);
      } catch (error) {
        results.push(
          await record(
            watch,
            "Run B replay different scores no regen",
            "FAIL",
            error instanceof Error ? error.message : String(error),
          ),
        );
        return results;
      }

      results.push(
        await record(
          watch,
          "Run B replay different scores no regen",
          scheduleUnchanged && summary.total === 52 && summary.completed === 52
            ? "PASS"
            : "FAIL",
          JSON.stringify({ scheduleUnchanged, summary }),
        ),
      );
    } finally {
      await watch.end();
    }
  }

  return results;
}
