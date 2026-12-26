/**
 * Release 7.1.2 P0 — dual-session concurrency against disposable PostgreSQL.
 * Two writers racing the same expected_row_version: exactly one commit.
 */
import { openClient } from "./cluster.mjs";

const MANAGER = "12121212-1212-4121-8121-121212121212";

function settle(promise) {
  return promise.then(
    (value) => ({ ok: true, value }),
    (error) => ({ ok: false, error }),
  );
}

async function connect(cluster) {
  const client = openClient(cluster);
  await client.connect();
  return client;
}

async function record(client, name, status, detail) {
  await client.query(
    `INSERT INTO public.test_results (suite, name, ok, detail)
     VALUES ('release-7-1-2-concurrency', $1, $2, $3)`,
    [name, status === "PASS", detail],
  );
  return { name, status, detail, ms: 0 };
}

export async function runRelease712Concurrency(cluster) {
  const admin = await connect(cluster);
  const results = [];
  try {
    await admin.query(
      `CREATE TABLE IF NOT EXISTS public.test_results (
        id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        suite text NOT NULL,
        name text NOT NULL,
        ok boolean NOT NULL,
        detail text NOT NULL,
        recorded_at timestamptz NOT NULL DEFAULT clock_timestamp()
      )`,
    );

    await admin.query(`INSERT INTO auth.users (id, email) VALUES ($1, 'r712-manager@disposable.test') ON CONFLICT (id) DO NOTHING`, [MANAGER]);
    await admin.query(`INSERT INTO public.profiles (id, email) VALUES ($1, 'r712-manager@disposable.test') ON CONFLICT (id) DO NOTHING`, [MANAGER]);
    await admin.query(
      `INSERT INTO public.rbac_user_roles (user_id, role_id)
       SELECT $1, id FROM public.rbac_roles WHERE key = 'TOURNAMENT_MANAGER'
       ON CONFLICT DO NOTHING`,
      [MANAGER],
    );
    await admin.query(`SELECT set_config('request.jwt.claim.sub', '', false)`);
    const { rows: existing } = await admin.query(
      `SELECT id FROM public.tournaments WHERE slug = 'concurrency-r712-atomic'`,
    );
    let tournamentId = existing[0]?.id;
    if (!tournamentId) {
      const inserted = await admin.query(
        `INSERT INTO public.tournaments (slug, name, age_group, date)
         VALUES ('concurrency-r712-atomic', 'concurrency-r712-atomic', 'U13', DATE '2026-12-27')
         RETURNING id`,
      );
      tournamentId = inserted.rows[0].id;
    }

    const field = await admin.query(
      `INSERT INTO public.tournament_fields (tournament_id, name, sort_order)
       VALUES ($1, 'Feld 1', 1)
       RETURNING id`,
      [tournamentId],
    );
    const apps = await admin.query(
      `INSERT INTO public.applications (tournament_id, status, contact_email, club_name, team_name, age_group)
       VALUES
         ($1, 'accepted', 'r712c1@example.test', 'Club 1', 'Team 1', 'U13'),
         ($1, 'accepted', 'r712c2@example.test', 'Club 2', 'Team 2', 'U13')
       RETURNING id, team_name`,
      [tournamentId],
    );
    const team1 = apps.rows.find((row) => row.team_name === "Team 1").id;
    const team2 = apps.rows.find((row) => row.team_name === "Team 2").id;
    const match = await admin.query(
      `INSERT INTO public.tournament_matches (
         tournament_id, field_id, phase, status, round, sort_order, scheduled_at, duration_minutes, row_version
       ) VALUES ($1, $2, 'knockout', 'scheduled', 'final', 1, TIMESTAMPTZ '2026-12-27 12:00:00+01', 12, 1)
       RETURNING id`,
      [tournamentId, field.rows[0].id],
    );
    const matchId = match.rows[0].id;
    const writesLeft = JSON.stringify([
      {
        id: matchId,
        expected_row_version: 1,
        home_application_id: team1,
        home_external_team_id: null,
        away_application_id: team2,
        away_external_team_id: null,
      },
    ]);
    const writesRight = JSON.stringify([
      {
        id: matchId,
        expected_row_version: 1,
        home_application_id: team2,
        home_external_team_id: null,
        away_application_id: team1,
        away_external_team_id: null,
      },
    ]);

    const left = await connect(cluster);
    const right = await connect(cluster);
    try {
      await left.query(`SELECT set_config('request.jwt.claim.sub', $1, false)`, [MANAGER]);
      await right.query(`SELECT set_config('request.jwt.claim.sub', $1, false)`, [MANAGER]);
      const raced = await Promise.all([
        settle(left.query(`SELECT public.apply_knockout_control_writes($1, $2::jsonb)`, [tournamentId, writesLeft])),
        settle(right.query(`SELECT public.apply_knockout_control_writes($1, $2::jsonb)`, [tournamentId, writesRight])),
      ]);
      const winners = raced.filter((row) => row.ok).length;
      const { rows } = await admin.query(
        `SELECT home_application_id, away_application_id, row_version
         FROM public.tournament_matches WHERE id = $1`,
        [matchId],
      );
      const row = rows[0];
      const leftWon =
        raced[0].ok &&
        row.home_application_id === team1 &&
        row.away_application_id === team2;
      const rightWon =
        raced[1].ok &&
        row.home_application_id === team2 &&
        row.away_application_id === team1;
      if (winners === 1 && (leftWon || rightWon) && Number(row.row_version) === 2) {
        results.push(await record(admin, "concurrent ko writers", "PASS", "exactly one writer committed"));
      } else {
        results.push(
          await record(
            admin,
            "concurrent ko writers",
            "FAIL",
            `winners=${winners} version=${row?.row_version} home=${row?.home_application_id}`,
          ),
        );
      }
    } finally {
      await left.end();
      await right.end();
    }
  } catch (error) {
    results.push(
      await record(
        admin,
        "concurrent ko writers",
        "FAIL",
        error instanceof Error ? error.message : String(error),
      ),
    );
  } finally {
    await admin.end();
  }
  return results;
}
