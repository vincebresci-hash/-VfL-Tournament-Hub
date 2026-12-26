/**
 * Repeatable disposable PostgreSQL checks for competition configuration.
 *
 * Run: npm run test:competition-postgres
 * The process creates its own localhost cluster, proves that cluster is empty,
 * loads repository migrations, runs assertions, then deletes only that data directory.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { assertIsolation, openClient, startDisposableCluster } from "./cluster.mjs";
import { prepareDatabase } from "./apply.mjs";
import { runConcurrency } from "./concurrency.mjs";
import { runRelease71Concurrency } from "./release-7-1-concurrency.mjs";
import { runRelease71Pg52Sim } from "./release-7-1-pg-52-sim.mjs";
import { runRelease712Concurrency } from "./release-7-1-2-concurrency.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const contractFile = path.join(repoRoot, "supabase", "tests", "save_competition_configuration.sql");
const leagueApplyFile = path.join(repoRoot, "supabase", "tests", "apply_champions_league_league_phase.sql");
const sponsorFile = path.join(repoRoot, "supabase", "tests", "set_tournament_sponsor_assignments.sql");
const ageGroupsFile = path.join(repoRoot, "supabase", "tests", "age_groups_u16_u17.sql");
const completedLockFile = path.join(repoRoot, "supabase", "tests", "completed_tournament_match_lock.sql");
const rotateTokenFile = path.join(repoRoot, "supabase", "tests", "rotate_participation_cancellation_token.sql");
const clubPublicIdentityFile = path.join(repoRoot, "supabase", "tests", "club_public_identity.sql");
const release71File = path.join(repoRoot, "supabase", "tests", "release_7_1_helper_control.sql");
const release71ResultResetFile = path.join(repoRoot, "supabase", "tests", "release_7_1_result_reset.sql");
const release711SessionBindFile = path.join(
  repoRoot,
  "supabase",
  "tests",
  "release_7_1_1_helper_session_bind.sql",
);
// Loads Release-7-1-1-Hotfix/PREPARED-20261208200000_helper_extra_time_period.sql
// into this disposable cluster only; never part of supabase/migrations.
const release711ExtraTimeFile = path.join(
  repoRoot,
  "supabase",
  "tests",
  "release_7_1_1_helper_extra_time.sql",
);

// Re-applies Release-7-1-1-Hotfix/PREPARED-20261210150000_helper_multi_field_access.sql
// (idempotent) after the older PREPARED helper RPC suites, disposable cluster only.
const release711MultiFieldFile = path.join(
  repoRoot,
  "supabase",
  "tests",
  "release_7_1_1_helper_multi_field.sql",
);
const release712AtomicFile = path.join(
  repoRoot,
  "supabase",
  "tests",
  "release_7_1_2_atomic_ops.sql",
);
const release712HelperKoFile = path.join(
  repoRoot,
  "supabase",
  "tests",
  "release_7_1_2_helper_ko_assign.sql",
);

function statusOf(error) {
  return error && typeof error === "object" && error.status === "BLOCKED" ? "BLOCKED" : "FAIL";
}

async function runContract(cluster, file = contractFile, suite = "contract") {
  const started = performance.now();
  const { execFileSync } = await import("node:child_process");
  const psql = path.join(cluster.root, "bin", process.platform === "win32" ? "psql.exe" : "psql");
  try {
    execFileSync(psql, [
      "-h", "127.0.0.1",
      "-p", String(cluster.port),
      "-U", cluster.user,
      "-d", cluster.database,
      "-v", "ON_ERROR_STOP=1",
      "-f", file,
    ], {
      env: cluster.env,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 20 * 1024 * 1024,
    });
  } catch (error) {
    const stderr = error instanceof Error && "stderr" in error ? String(error.stderr) : String(error);
    const partial = await readResults(cluster, suite);
    return [
      ...partial,
      {
        name: "Contract script",
        status: "FAIL",
        detail: stderr.slice(-2000),
        ms: Math.round(performance.now() - started),
      },
    ];
  }
  const rows = await readResults(cluster, suite);
  const elapsed = Math.round(performance.now() - started);
  if (rows.length === 0) {
    return [{ name: "Contract script", status: "FAIL", detail: "no executable assertions were recorded", ms: elapsed }];
  }
  return rows.map((row) => ({ ...row, ms: elapsed }));
}

async function readResults(cluster, suite = "contract") {
  const client = openClient(cluster);
  await client.connect();
  try {
    const { rows } = await client.query(
      `SELECT name, ok, detail FROM public.test_results WHERE suite = $1 ORDER BY id`,
      [suite],
    );
    return rows.map((row) => ({
      name: row.name,
      status: row.ok ? "PASS" : "FAIL",
      detail: row.detail,
    }));
  } catch {
    return [];
  } finally {
    await client.end();
  }
}

async function snapshot(cluster) {
  const client = openClient(cluster);
  await client.connect();
  try {
    const { rows } = await client.query(`
      SELECT
        (SELECT count(*)::integer FROM public.tournament_groups g
          JOIN public.tournaments t ON t.id = g.tournament_id
          WHERE t.slug NOT LIKE 'contract-%'
            AND t.slug NOT LIKE 'concurrency-%'
            AND t.slug NOT LIKE 'completed-lock-%'
            AND t.slug NOT LIKE 'pg52-%') AS groups,
        (SELECT count(*)::integer FROM public.tournament_matches m
          JOIN public.tournaments t ON t.id = m.tournament_id
          WHERE t.slug NOT LIKE 'contract-%'
            AND t.slug NOT LIKE 'concurrency-%'
            AND t.slug NOT LIKE 'completed-lock-%'
            AND t.slug NOT LIKE 'pg52-%') AS matches
    `);
    return rows[0];
  } finally {
    await client.end();
  }
}

function printReport(report) {
  for (const test of report.tests) {
    console.log(`${test.status}\t${test.ms}ms\t${test.name}\t${test.detail}`);
  }
  console.log(
    `TOTAL\t${report.durationMs}ms\t${report.status}\tPASS ${report.counts.PASS} FAIL ${report.counts.FAIL} BLOCKED ${report.counts.BLOCKED} SKIPPED ${report.counts.SKIPPED}`,
  );
  console.log(`COMPETITION_POSTGRES_RESULT ${JSON.stringify(report)}`);
}

const started = performance.now();
let cluster;
try {
  cluster = await startDisposableCluster();
  console.error(`cluster ${cluster.version} on 127.0.0.1:${cluster.port}`);
  const before = await assertIsolation(cluster, cluster.maintenanceDatabase);
  console.error("isolation proved before schema load");
  const applied = await prepareDatabase(cluster);
  console.error(`migrations applied: ${applied.filesApplied}`);
  const after = await assertIsolation(cluster, cluster.database);
  if (after.marker !== "on") {
    throw new Error("disposable marker missing after schema preparation");
  }
  const beforeCounts = await snapshot(cluster);
  const contract = await runContract(cluster);
  const leagueApply = await runContract(cluster, leagueApplyFile, "league-apply");
  const sponsorAssignments = await runContract(cluster, sponsorFile, "sponsor-assignments");
  const ageGroups = await runContract(cluster, ageGroupsFile, "age-groups");
  const completedLock = await runContract(cluster, completedLockFile, "completed-lock");
  const rotateToken = await runContract(cluster, rotateTokenFile, "rotate-token");
  const clubPublicIdentity = await runContract(cluster, clubPublicIdentityFile, "club-public-identity");
  const release71 = await runContract(cluster, release71File, "release-7-1");
  const release71ResultReset = await runContract(
    cluster,
    release71ResultResetFile,
    "release-7-1-result-reset",
  );
  const release711SessionBind = await runContract(
    cluster,
    release711SessionBindFile,
    "release-7-1-1-session-bind",
  );
  const release711ExtraTime = await runContract(
    cluster,
    release711ExtraTimeFile,
    "release-7-1-1-extra-time",
  );
  const release711MultiField = await runContract(
    cluster,
    release711MultiFieldFile,
    "release-7-1-1-multi-field",
  );
  const release712Atomic = await runContract(
    cluster,
    release712AtomicFile,
    "release-7-1-2-atomic-ops",
  );
  const release712HelperKo = await runContract(
    cluster,
    release712HelperKoFile,
    "release-7-1-2-helper-ko-assign",
  );
  let concurrency;
  try {
    concurrency = await runConcurrency(cluster);
  } catch (error) {
    concurrency = [{
      name: "Concurrency",
      status: "FAIL",
      detail: error instanceof Error ? error.message : String(error),
      ms: 0,
    }];
  }
  let release71Concurrency;
  try {
    release71Concurrency = await runRelease71Concurrency(cluster);
  } catch (error) {
    release71Concurrency = [{
      name: "Release 7.1 concurrency",
      status: "FAIL",
      detail: error instanceof Error ? error.message : String(error),
      ms: 0,
    }];
  }
  let release71Pg52;
  try {
    release71Pg52 = await runRelease71Pg52Sim(cluster);
  } catch (error) {
    release71Pg52 = [{
      name: "Release 7.1 PG-52 sim",
      status: "FAIL",
      detail: error instanceof Error ? error.message : String(error),
      ms: 0,
    }];
  }
  let release712Concurrency;
  try {
    release712Concurrency = await runRelease712Concurrency(cluster);
  } catch (error) {
    release712Concurrency = [{
      name: "Release 7.1.2 concurrency",
      status: "FAIL",
      detail: error instanceof Error ? error.message : String(error),
      ms: 0,
    }];
  }
  const afterCounts = await snapshot(cluster);
  const drift = beforeCounts.groups !== afterCounts.groups || beforeCounts.matches !== afterCounts.matches
    ? [{
        name: "No unintended match or group mutations outside fixtures",
        status: "FAIL",
        detail: `seed groups ${beforeCounts.groups}->${afterCounts.groups}, matches ${beforeCounts.matches}->${afterCounts.matches}`,
        ms: 0,
      }]
    : [{
        name: "No unintended match or group mutations outside fixtures",
        status: "PASS",
        detail: `seed groups ${afterCounts.groups}, matches ${afterCounts.matches}`,
        ms: 0,
      }];
  const tests = [
    ...contract,
    ...leagueApply,
    ...sponsorAssignments,
    ...ageGroups,
    ...completedLock,
    ...rotateToken,
    ...clubPublicIdentity,
    ...release71,
    ...release71ResultReset,
    ...release711SessionBind,
    ...release711ExtraTime,
    ...release711MultiField,
    ...release712Atomic,
    ...release712HelperKo,
    ...concurrency,
    ...release71Concurrency,
    ...release71Pg52,
    ...release712Concurrency,
    ...drift,
  ];
  const counts = { PASS: 0, FAIL: 0, BLOCKED: 0, SKIPPED: 0 };
  for (const test of tests) counts[test.status] += 1;
  const status = counts.BLOCKED > 0 && counts.FAIL === 0 ? "BLOCKED" : counts.FAIL || counts.SKIPPED ? "FAIL" : "PASS";
  const report = {
    status,
    durationMs: Math.round(performance.now() - started),
    counts,
    executableTests: tests.length,
    postgres: cluster.version,
    isolation: {
      dataDirectory: before.data_directory,
      port: Number(after.port),
      serverAddr: after.server_addr,
      listenAddresses: after.listen_addresses,
      database: after.database_name,
      marker: after.marker,
    },
    migrations: applied,
    ignoredDatabaseUrl: Boolean(process.env.DATABASE_URL),
    tests,
  };
  printReport(report);
  process.exitCode = status === "PASS" ? 0 : status === "BLOCKED" ? 2 : 1;
} catch (error) {
  const status = statusOf(error);
  const report = {
    status,
    durationMs: Math.round(performance.now() - started),
    counts: { PASS: 0, FAIL: status === "FAIL" ? 1 : 0, BLOCKED: status === "BLOCKED" ? 1 : 0, SKIPPED: 0 },
    executableTests: 0,
    error: error instanceof Error ? error.message : String(error),
    tests: [{
      name: "Disposable PostgreSQL harness",
      status,
      detail: error instanceof Error ? error.message : String(error),
      ms: Math.round(performance.now() - started),
    }],
  };
  printReport(report);
  process.exitCode = status === "BLOCKED" ? 2 : 1;
} finally {
  if (cluster) cluster.stop();
}
