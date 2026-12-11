/**
 * U8 afternoon KO scheduled_at correction (4 rows only).
 * Modes: inventory | snapshot | dry-run | apply | verify | u14-check | helper-inventory
 * Session via supabase db dump --remote --dry-run → psql (never prints PGPASSWORD).
 */
import { spawnSync } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const mode = process.argv[2] || "inventory";
const U8_ID = "6d4914a0-4b09-480d-8932-81f41a5ef9a1";
const U14_ID = "82971268-89d3-4f5d-8542-b1c591aa89e3";

/** Owner-freigegebene Korrektur: Berlin clocks. */
const KO_FIXES = [
  {
    id: "1bd1122f-0d65-4755-8c64-51b574fcc4b3",
    round: "semifinal",
    oldUtc: "2026-12-28T11:15:00+00:00",
    newUtc: "2026-12-28T16:25:00+00:00",
    oldBerlin: "12:15",
    newBerlin: "17:25",
  },
  {
    id: "11bdd5ed-3fd4-48e2-9852-c0c70fc6c023",
    round: "semifinal",
    oldUtc: "2026-12-28T11:25:00+00:00",
    newUtc: "2026-12-28T16:35:00+00:00",
    oldBerlin: "12:25",
    newBerlin: "17:35",
  },
  {
    id: "07f32082-83c7-4d7f-8ed7-8ec08e195d4c",
    round: "third-place",
    oldUtc: "2026-12-28T11:35:00+00:00",
    newUtc: "2026-12-28T16:45:00+00:00",
    oldBerlin: "12:35",
    newBerlin: "17:45",
  },
  {
    id: "0d32c411-859d-4f7a-b2c4-b72f167a4a42",
    round: "final",
    oldUtc: "2026-12-28T11:45:00+00:00",
    newUtc: "2026-12-28T16:55:00+00:00",
    oldBerlin: "12:45",
    newBerlin: "17:55",
  },
];

const artDir = join("Release-7-1-1-Hotfix", "artifacts", "u8-schedule");
mkdirSync(artDir, { recursive: true });

function redact(text, password) {
  if (!text) return "";
  let out = String(text);
  if (password) out = out.split(password).join("***REDACTED***");
  out = out.replace(/export PGPASSWORD="[^"]*"/g, 'export PGPASSWORD="***REDACTED***"');
  return out;
}

function getSession() {
  const dry = spawnSync(
    "npx",
    ["supabase", "db", "dump", "--remote", "--dry-run", "--schema", "public"],
    {
      encoding: "utf8",
      shell: true,
      cwd: process.cwd(),
      env: { ...process.env, npm_config_devdir: undefined },
    },
  );
  const combined = `${dry.stdout || ""}\n${dry.stderr || ""}`;
  const pick = (key) => {
    const match = combined.match(new RegExp(`export ${key}="([^"]*)"`));
    return match?.[1] ?? null;
  };
  const session = {
    PGHOST: pick("PGHOST"),
    PGPORT: pick("PGPORT"),
    PGUSER: pick("PGUSER"),
    PGPASSWORD: pick("PGPASSWORD"),
    PGDATABASE: pick("PGDATABASE"),
  };
  if (
    !session.PGHOST ||
    !session.PGPORT ||
    !session.PGUSER ||
    !session.PGPASSWORD ||
    !session.PGDATABASE
  ) {
    console.log(
      JSON.stringify({
        status: "STOP",
        reason: "cli_login_role_unavailable",
        need: "Linked supabase CLI session with database permission.",
      }),
    );
    process.exit(2);
  }
  return session;
}

function psql(session, sql, { tuplesOnly = false } = {}) {
  const args = ["-v", "ON_ERROR_STOP=1", "-X"];
  if (tuplesOnly) args.push("-t", "-A");
  const wrapped = `SET ROLE postgres;\n${sql}`;
  args.push("-c", wrapped);
  const res = spawnSync("psql", args, {
    encoding: "utf8",
    env: {
      ...process.env,
      ...session,
      PGSSLMODE: "require",
    },
  });
  return {
    status: res.status,
    stdout: redact(res.stdout || "", session.PGPASSWORD),
    stderr: redact(res.stderr || "", session.PGPASSWORD),
  };
}

function extractJson(stdout) {
  const text = String(stdout || "");
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end < start) throw new Error("no_json_payload");
  return JSON.parse(text.slice(start, end + 1));
}

const idList = KO_FIXES.map((f) => `'${f.id}'`).join(",");

const inventorySql = `
SELECT json_build_object(
  'tournament', (SELECT row_to_json(t) FROM (
    SELECT id, name, slug, date, start_time, end_time, competition_format, status, match_duration_minutes
    FROM tournaments WHERE id = '${U8_ID}'::uuid
  ) t),
  'field_count', (SELECT count(*) FROM tournament_fields WHERE tournament_id = '${U8_ID}'::uuid),
  'fields', COALESCE((
    SELECT json_agg(json_build_object('id', id, 'name', name, 'sort_order', sort_order) ORDER BY sort_order)
    FROM tournament_fields WHERE tournament_id = '${U8_ID}'::uuid
  ), '[]'::json),
  'match_count', (SELECT count(*) FROM tournament_matches WHERE tournament_id = '${U8_ID}'::uuid),
  'by_phase', (
    SELECT json_object_agg(phase, cnt) FROM (
      SELECT phase::text AS phase, count(*)::int AS cnt
      FROM tournament_matches WHERE tournament_id = '${U8_ID}'::uuid GROUP BY phase
    ) s
  ),
  'by_status', (
    SELECT json_object_agg(status, cnt) FROM (
      SELECT status::text AS status, count(*)::int AS cnt
      FROM tournament_matches WHERE tournament_id = '${U8_ID}'::uuid GROUP BY status
    ) s
  ),
  'activeish', (
    SELECT count(*) FROM tournament_matches
    WHERE tournament_id = '${U8_ID}'::uuid
      AND (status IN ('live','completed') OR paused_at IS NOT NULL OR actual_started_at IS NOT NULL OR actual_ended_at IS NOT NULL)
  ),
  'ko_targets', COALESCE((
    SELECT json_agg(json_build_object(
      'id', id, 'round', round, 'status', status, 'scheduled_at', scheduled_at,
      'berlin_clock', to_char(scheduled_at AT TIME ZONE 'Europe/Berlin', 'HH24:MI'),
      'berlin_date', (scheduled_at AT TIME ZONE 'Europe/Berlin')::date,
      'sort_order', sort_order, 'field_id', field_id,
      'next_match_id', next_match_id, 'loser_next_match_id', loser_next_match_id,
      'home_score', home_score, 'away_score', away_score,
      'home', COALESCE(home_application_id, home_external_team_id),
      'away', COALESCE(away_application_id, away_external_team_id)
    ) ORDER BY sort_order)
    FROM tournament_matches
    WHERE tournament_id = '${U8_ID}'::uuid AND id IN (${idList})
  ), '[]'::json),
  'group_span', (
    SELECT json_build_object(
      'count', count(*),
      'first_at', min(scheduled_at),
      'last_at', max(scheduled_at),
      'first_berlin', to_char(min(scheduled_at) AT TIME ZONE 'Europe/Berlin', 'HH24:MI'),
      'last_berlin', to_char(max(scheduled_at) AT TIME ZONE 'Europe/Berlin', 'HH24:MI')
    )
    FROM tournament_matches
    WHERE tournament_id = '${U8_ID}'::uuid AND phase = 'group'
  ),
  'all_matches', COALESCE((
    SELECT json_agg(json_build_object(
      'id', id, 'phase', phase, 'round', round, 'status', status,
      'scheduled_at', scheduled_at, 'sort_order', sort_order, 'field_id', field_id,
      'berlin_clock', to_char(scheduled_at AT TIME ZONE 'Europe/Berlin', 'HH24:MI'),
      'home', COALESCE(home_application_id, home_external_team_id),
      'away', COALESCE(away_application_id, away_external_team_id),
      'home_score', home_score, 'away_score', away_score,
      'next_match_id', next_match_id, 'loser_next_match_id', loser_next_match_id
    ) ORDER BY sort_order)
    FROM tournament_matches WHERE tournament_id = '${U8_ID}'::uuid
  ), '[]'::json)
);
`;

const u14CheckSql = `
SELECT json_build_object(
  'total', count(*),
  'ko', count(*) FILTER (WHERE phase = 'knockout'),
  'league', count(*) FILTER (WHERE phase <> 'knockout'),
  'ko_on_dec27', count(*) FILTER (
    WHERE phase = 'knockout'
      AND (scheduled_at AT TIME ZONE 'Europe/Berlin')::date = DATE '2026-12-27'
  ),
  'ko_on_oct27', count(*) FILTER (
    WHERE phase = 'knockout'
      AND (scheduled_at AT TIME ZONE 'Europe/Berlin')::date = DATE '2026-10-27'
  ),
  'league_on_dec27', count(*) FILTER (
    WHERE phase <> 'knockout'
      AND (scheduled_at AT TIME ZONE 'Europe/Berlin')::date = DATE '2026-12-27'
  ),
  'all_scheduled', count(*) FILTER (WHERE status = 'scheduled')
)
FROM tournament_matches
WHERE tournament_id = '${U14_ID}'::uuid;
`;

const helperInventorySql = `
SELECT json_build_object(
  'tokens_total', (SELECT count(*) FROM tournament_helper_tokens),
  'tokens_active', (SELECT count(*) FROM tournament_helper_tokens WHERE revoked_at IS NULL AND expires_at > now()),
  'tokens_revoked', (SELECT count(*) FROM tournament_helper_tokens WHERE revoked_at IS NOT NULL),
  'sessions_active', (SELECT count(*) FROM tournament_helper_sessions WHERE revoked_at IS NULL AND expires_at > now()),
  'sessions_total', (SELECT count(*) FROM tournament_helper_sessions),
  'u8_tokens', (
    SELECT count(*) FROM tournament_helper_tokens WHERE tournament_id = '${U8_ID}'::uuid AND revoked_at IS NULL
  ),
  'has_token_fields_table', (
    SELECT EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = 'tournament_helper_token_fields'
    )
  ),
  'live_matches_global', (
    SELECT count(*) FROM tournament_matches WHERE status = 'live'
  ),
  'paused_matches_global', (
    SELECT count(*) FROM tournament_matches WHERE paused_at IS NOT NULL AND status = 'live'
  )
);
`;

function buildUpdateSql({ dryRun }) {
  const cases = KO_FIXES.map(
    (f) =>
      `WHEN id = '${f.id}'::uuid AND scheduled_at = '${f.oldUtc}'::timestamptz AND status = 'scheduled' THEN '${f.newUtc}'::timestamptz`,
  ).join("\n    ");
  const body = `
WITH updated AS (
  UPDATE tournament_matches
  SET scheduled_at = CASE
    ${cases}
    ELSE scheduled_at
  END
  WHERE tournament_id = '${U8_ID}'::uuid
    AND id IN (${idList})
    AND phase = 'knockout'
    AND status = 'scheduled'
    AND actual_started_at IS NULL
    AND actual_ended_at IS NULL
    AND paused_at IS NULL
    AND (
      ${KO_FIXES.map(
        (f) =>
          `(id = '${f.id}'::uuid AND scheduled_at = '${f.oldUtc}'::timestamptz)`,
      ).join("\n      OR ")}
    )
  RETURNING id, scheduled_at, round, sort_order,
            to_char(scheduled_at AT TIME ZONE 'Europe/Berlin', 'HH24:MI') AS berlin_clock
)
SELECT 'updated_count' AS k, COUNT(*)::text AS v FROM updated
UNION ALL
SELECT 'id:' || id::text, scheduled_at::text || ' berlin=' || berlin_clock
FROM updated
ORDER BY 1;
`;
  if (dryRun) return `BEGIN;\n${body}\nROLLBACK;`;
  return `BEGIN;\n${body}\nCOMMIT;`;
}

function buildRollbackSql() {
  const lines = [
    "-- Rollback SQL for U8 afternoon KO scheduled_at correction (4 rows)",
    "BEGIN;",
    "UPDATE tournament_matches AS m SET scheduled_at = v.scheduled_at",
    "FROM (VALUES",
  ];
  KO_FIXES.forEach((f, i) => {
    lines.push(
      `  ('${f.id}'::uuid, '${f.oldUtc}'::timestamptz)${i === KO_FIXES.length - 1 ? "" : ","}`,
    );
  });
  lines.push(") AS v(id, scheduled_at)");
  lines.push(`WHERE m.id = v.id AND m.tournament_id = '${U8_ID}'::uuid AND m.phase = 'knockout';`);
  lines.push("-- Expect: UPDATE 4");
  lines.push("COMMIT;");
  lines.push("");
  return lines.join("\n");
}

const verifySql = `
SELECT json_build_object(
  'total', count(*),
  'group_count', count(*) FILTER (WHERE phase = 'group'),
  'ko_count', count(*) FILTER (WHERE phase = 'knockout'),
  'all_scheduled', count(*) FILTER (WHERE status = 'scheduled'),
  'group_first_berlin', to_char(min(scheduled_at) FILTER (WHERE phase = 'group') AT TIME ZONE 'Europe/Berlin', 'HH24:MI'),
  'group_last_berlin', to_char(max(scheduled_at) FILTER (WHERE phase = 'group') AT TIME ZONE 'Europe/Berlin', 'HH24:MI'),
  'ko_on_target', (
    SELECT count(*) FROM tournament_matches
    WHERE tournament_id = '${U8_ID}'::uuid AND id IN (${idList})
      AND (
        ${KO_FIXES.map(
          (f) =>
            `(id = '${f.id}'::uuid AND scheduled_at = '${f.newUtc}'::timestamptz)`,
        ).join(" OR ")}
      )
  ),
  'ko_still_wrong', (
    SELECT count(*) FROM tournament_matches
    WHERE tournament_id = '${U8_ID}'::uuid AND id IN (${idList})
      AND (
        ${KO_FIXES.map(
          (f) =>
            `(id = '${f.id}'::uuid AND scheduled_at = '${f.oldUtc}'::timestamptz)`,
        ).join(" OR ")}
      )
  ),
  'ko_rows', COALESCE((
    SELECT json_agg(json_build_object(
      'id', id, 'round', round, 'scheduled_at', scheduled_at,
      'berlin_clock', to_char(scheduled_at AT TIME ZONE 'Europe/Berlin', 'HH24:MI'),
      'sort_order', sort_order, 'status', status,
      'home', COALESCE(home_application_id, home_external_team_id),
      'away', COALESCE(away_application_id, away_external_team_id),
      'field_id', field_id
    ) ORDER BY sort_order)
    FROM tournament_matches
    WHERE tournament_id = '${U8_ID}'::uuid AND id IN (${idList})
  ), '[]'::json),
  'chrono_ok', (
    SELECT min(scheduled_at) FILTER (WHERE phase = 'knockout')
         > max(scheduled_at) FILTER (WHERE phase = 'group')
    FROM tournament_matches WHERE tournament_id = '${U8_ID}'::uuid
  )
)
FROM tournament_matches
WHERE tournament_id = '${U8_ID}'::uuid;
`;

const session = getSession();

if (mode === "inventory" || mode === "snapshot") {
  const res = psql(session, inventorySql, { tuplesOnly: true });
  if (res.status !== 0) {
    console.log(JSON.stringify({ status: "STOP", reason: "inventory_failed", stderr: res.stderr }));
    process.exit(3);
  }
  const inv = extractJson(res.stdout);
  writeFileSync(join(artDir, "pre-correction-24-matches.json"), JSON.stringify(inv, null, 2));
  writeFileSync(join(artDir, "rollback-u8-ko-scheduled-at.sql"), buildRollbackSql());

  const ko = inv.ko_targets || [];
  const expectedIds = new Set(KO_FIXES.map((f) => f.id));
  const checks = {
    matchCount24: Number(inv.match_count) === 24,
    group20: Number(inv.group_span?.count) === 20,
    ko4: ko.length === 4,
    allScheduled: Number(inv.by_status?.scheduled || 0) === 24,
    noneActive: Number(inv.activeish) === 0,
    oneField: Number(inv.field_count) === 1,
    groupEnds1710: inv.group_span?.last_berlin === "17:10",
    groupStarts1400: inv.group_span?.first_berlin === "14:00",
    koExactOldTimes: KO_FIXES.every((f) =>
      ko.some((k) => k.id === f.id && String(k.scheduled_at).startsWith(f.oldUtc.slice(0, 19))),
    ),
    koIdsMatch: ko.every((k) => expectedIds.has(k.id)),
  };
  const stop = Object.values(checks).some((v) => !v);
  const out = {
    status: stop ? "STOP" : "PASS",
    mode,
    checks,
    tournament: inv.tournament,
    group_span: inv.group_span,
    ko_targets: ko,
    proposed: KO_FIXES,
    artifacts: {
      snapshot: join(artDir, "pre-correction-24-matches.json"),
      rollback: join(artDir, "rollback-u8-ko-scheduled-at.sql"),
    },
  };
  writeFileSync(join(artDir, "inventory-gates.json"), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
  process.exit(stop ? 1 : 0);
}

if (mode === "u14-check") {
  const res = psql(session, u14CheckSql, { tuplesOnly: true });
  if (res.status !== 0) {
    console.log(JSON.stringify({ status: "STOP", reason: "u14_failed", stderr: res.stderr }));
    process.exit(3);
  }
  const v = extractJson(res.stdout);
  const pass =
    Number(v.total) === 30 &&
    Number(v.ko) === 8 &&
    Number(v.league) === 22 &&
    Number(v.ko_on_dec27) === 8 &&
    Number(v.ko_on_oct27) === 0 &&
    Number(v.league_on_dec27) === 22 &&
    Number(v.all_scheduled) === 30;
  console.log(JSON.stringify({ status: pass ? "PASS" : "STOP", mode: "u14-check", counts: v }));
  process.exit(pass ? 0 : 1);
}

if (mode === "helper-inventory") {
  const res = psql(session, helperInventorySql, { tuplesOnly: true });
  if (res.status !== 0) {
    console.log(JSON.stringify({ status: "STOP", reason: "helper_inv_failed", stderr: res.stderr }));
    process.exit(3);
  }
  const v = extractJson(res.stdout);
  writeFileSync(join(artDir, "helper-inventory.json"), JSON.stringify(v, null, 2));
  console.log(JSON.stringify({ status: "PASS", mode: "helper-inventory", counts: v }, null, 2));
  process.exit(0);
}

if (mode === "dry-run") {
  const res = psql(session, buildUpdateSql({ dryRun: true }));
  writeFileSync(join(artDir, "dry-run-output.txt"), res.stdout + "\n" + res.stderr);
  const updated = (res.stdout.match(/updated_count\s+\|\s+(\d+)/) || [])[1];
  const pass = res.status === 0 && updated === "4";
  console.log(
    JSON.stringify({
      status: pass ? "PASS" : "STOP",
      mode: "dry-run",
      exit: res.status,
      updated_count: updated ?? null,
      note: "Transaction ROLLED BACK",
      artifact: join(artDir, "dry-run-output.txt"),
    }),
  );
  process.exit(pass ? 0 : 5);
}

if (mode === "apply") {
  const res = psql(session, buildUpdateSql({ dryRun: false }));
  writeFileSync(join(artDir, "apply-output.txt"), res.stdout + "\n" + res.stderr);
  const updated = (res.stdout.match(/updated_count\s+\|\s+(\d+)/) || [])[1];
  const pass = res.status === 0 && updated === "4";
  console.log(
    JSON.stringify({
      status: pass ? "PASS" : "STOP",
      mode: "apply",
      exit: res.status,
      updated_count: updated ?? null,
      artifact: join(artDir, "apply-output.txt"),
    }),
  );
  process.exit(pass ? 0 : 6);
}

if (mode === "verify") {
  const res = psql(session, verifySql, { tuplesOnly: true });
  if (res.status !== 0) {
    console.log(JSON.stringify({ status: "STOP", reason: "verify_failed", stderr: res.stderr }));
    process.exit(7);
  }
  const v = extractJson(res.stdout);
  writeFileSync(join(artDir, "post-correction-verify.json"), JSON.stringify(v, null, 2));
  const pass =
    Number(v.total) === 24 &&
    Number(v.group_count) === 20 &&
    Number(v.ko_count) === 4 &&
    Number(v.all_scheduled) === 24 &&
    Number(v.ko_on_target) === 4 &&
    Number(v.ko_still_wrong) === 0 &&
    v.chrono_ok === true &&
    v.group_first_berlin === "14:00" &&
    v.group_last_berlin === "17:10";
  console.log(
    JSON.stringify({
      status: pass ? "PASS" : "STOP",
      mode: "verify",
      counts: v,
      artifact: join(artDir, "post-correction-verify.json"),
    }),
  );
  process.exit(pass ? 0 : 8);
}

console.log(JSON.stringify({ status: "STOP", reason: "unknown_mode", mode }));
process.exit(9);
