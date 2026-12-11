import { spawnSync } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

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
if (!session.PGPASSWORD) {
  console.log(JSON.stringify({ status: "STOP", reason: "no_session" }));
  process.exit(2);
}

const sql = `SET ROLE postgres;
SELECT json_build_object(
  'has_table', EXISTS(SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='tournament_helper_token_fields'),
  'join_rows', (SELECT count(*) FROM tournament_helper_token_fields),
  'tokens', (SELECT count(*) FROM tournament_helper_tokens),
  'tokens_with_join', (SELECT count(DISTINCT token_id) FROM tournament_helper_token_fields),
  'active_tokens', (SELECT count(*) FROM tournament_helper_tokens WHERE revoked_at IS NULL AND expires_at > now()),
  'active_sessions', (SELECT count(*) FROM tournament_helper_sessions WHERE revoked_at IS NULL AND expires_at > now()),
  'has_multi_fn', EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='issue_tournament_helper_token_multi'),
  'has_allows_fn', EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='helper_ctx_allows_field'),
  'resolve_has_field_ids', (
    SELECT pg_get_functiondef(p.oid) LIKE '%field_ids%'
    FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname='resolve_helper_session' LIMIT 1
  )
);`;

const res = spawnSync("psql", ["-v", "ON_ERROR_STOP=1", "-X", "-t", "-A", "-c", sql], {
  encoding: "utf8",
  env: { ...process.env, ...session, PGSSLMODE: "require" },
});
const out = (res.stdout || "").replaceAll(session.PGPASSWORD, "***REDACTED***");
const start = out.indexOf("{");
const end = out.lastIndexOf("}");
if (start < 0) {
  console.log(JSON.stringify({ status: "STOP", stderr: (res.stderr || "").replaceAll(session.PGPASSWORD, "***") }));
  process.exit(3);
}
const v = JSON.parse(out.slice(start, end + 1));
const pass =
  v.has_table === true &&
  Number(v.join_rows) === Number(v.tokens) &&
  Number(v.tokens_with_join) === Number(v.tokens) &&
  v.has_multi_fn === true &&
  v.has_allows_fn === true &&
  v.resolve_has_field_ids === true;

mkdirSync("Release-7-1-1-Hotfix/artifacts/multi-field", { recursive: true });
writeFileSync(
  join("Release-7-1-1-Hotfix", "artifacts", "multi-field", "post-migration-verify.json"),
  JSON.stringify(v, null, 2),
);
console.log(JSON.stringify({ status: pass ? "PASS" : "STOP", counts: v }, null, 2));
process.exit(pass ? 0 : 1);
