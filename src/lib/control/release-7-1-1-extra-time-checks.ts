/**
 * Release 7.1.1 Hotfix — extra time (Verlängerung) + helper Gesamtturnier
 * progress contracts. Pure + filesystem reads only.
 */

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  computeExtraTimeCountdown,
  isExtraTimeOfferable,
  normalizeExtraTimeMinutes,
  resolveMatchClockPeriod,
} from "@/lib/control/extra-time";
import {
  classifyHelperProgressMatch,
  computeHelperTournamentProgress,
  type HelperProgressMatch,
} from "@/lib/control/helper-tournament-progress";
import { computeMatchCountdown } from "@/lib/control/match-countdown";

function read(path: string) {
  return readFileSync(join(process.cwd(), path), "utf8");
}

const PREPARED = "Release-7-1-1-Hotfix/PREPARED-20261208200000_helper_extra_time_period.sql";

export function runRelease711ExtraTimeChecks() {
  const T0 = Date.parse("2026-12-08T10:00:00.000Z");
  const at = (seconds: number) => new Date(T0 + seconds * 1000).toISOString();

  // --- Config normalization: null/0/out-of-range = disabled.
  assert.equal(normalizeExtraTimeMinutes(null), null);
  assert.equal(normalizeExtraTimeMinutes(undefined), null);
  assert.equal(normalizeExtraTimeMinutes(0), null);
  assert.equal(normalizeExtraTimeMinutes(-5), null);
  assert.equal(normalizeExtraTimeMinutes(31), null);
  assert.equal(normalizeExtraTimeMinutes(2.5), null);
  assert.equal(normalizeExtraTimeMinutes("5"), null);
  assert.equal(normalizeExtraTimeMinutes(5), 5);

  // --- Extra-time clock: separate period, only post-start pauses count.
  assert.equal(
    computeExtraTimeCountdown(
      { extraTimeStartedAt: null, extraTimeMinutes: 5, pauseTotalSeconds: 0 },
      T0,
    ),
    null,
    "no extra-time clock before explicit start",
  );
  const etStart = at(700);
  const etRunning = computeExtraTimeCountdown(
    {
      extraTimeStartedAt: etStart,
      extraTimeMinutes: 5,
      extraTimePauseBaseSeconds: 30,
      pauseTotalSeconds: 90, // 60 s paused during extra time
    },
    T0 + (700 + 120) * 1000,
  );
  assert.ok(etRunning);
  assert.equal(etRunning.isOvertime, false);
  assert.equal(etRunning.remainingSeconds, 5 * 60 - 60, "60 s played, 60 s paused");
  const etPaused = computeExtraTimeCountdown(
    {
      extraTimeStartedAt: etStart,
      extraTimeMinutes: 5,
      extraTimePauseBaseSeconds: 30,
      pauseTotalSeconds: 30,
      pausedAt: at(760),
    },
    T0 + 900 * 1000,
  );
  assert.ok(etPaused);
  assert.equal(etPaused.isPaused, true);
  assert.equal(etPaused.remainingSeconds, 5 * 60 - 60, "paused clock freezes");
  const etExpired = computeExtraTimeCountdown(
    { extraTimeStartedAt: etStart, extraTimeMinutes: 5, extraTimePauseBaseSeconds: 0, pauseTotalSeconds: 0 },
    T0 + (700 + 301) * 1000,
  );
  assert.ok(etExpired);
  assert.equal(etExpired.isOvertime, true);
  assert.equal(etExpired.remainingSeconds, 0, "frozen at 00:00 after extra time");

  // --- Clock period resolution.
  assert.equal(resolveMatchClockPeriod({ regulationExpired: false, extraTime: null }), "regulation");
  assert.equal(
    resolveMatchClockPeriod({ regulationExpired: true, extraTime: null }),
    "regulation-expired",
  );
  assert.equal(resolveMatchClockPeriod({ regulationExpired: true, extraTime: etRunning }), "extra-time");
  assert.equal(
    resolveMatchClockPeriod({ regulationExpired: true, extraTime: etExpired }),
    "extra-time-expired",
  );

  // --- Offer gate: KO draw after regulation, configured, never Bambini.
  const offer = {
    status: "live",
    phase: "knockout" as const,
    scoringEnabled: true,
    tournamentExtraTimeMinutes: 5,
    regulationExpired: true,
    extraTimeStartedAt: null,
    liveHomeScore: 1,
    liveAwayScore: 1,
  };
  assert.equal(isExtraTimeOfferable(offer), true);
  assert.equal(isExtraTimeOfferable({ ...offer, scoringEnabled: false }), false, "Bambini never");
  assert.equal(isExtraTimeOfferable({ ...offer, tournamentExtraTimeMinutes: null }), false, "no config");
  assert.equal(isExtraTimeOfferable({ ...offer, tournamentExtraTimeMinutes: 0 }), false, "0 = disabled");
  assert.equal(isExtraTimeOfferable({ ...offer, phase: "group" }), false, "group never");
  assert.equal(isExtraTimeOfferable({ ...offer, regulationExpired: false }), false, "only at 00:00");
  assert.equal(isExtraTimeOfferable({ ...offer, liveAwayScore: 2 }), false, "only draws");
  assert.equal(isExtraTimeOfferable({ ...offer, extraTimeStartedAt: at(1) }), false, "only once");
  assert.equal(isExtraTimeOfferable({ ...offer, status: "scheduled" }), false, "only live");

  // --- Gesamtturnier progress: mutually exclusive, sum = total.
  const base = { fieldId: "f1", durationMinutes: 10, pauseTotalSeconds: 0, pausedAt: null };
  const now = T0 + 20 * 60_000;
  const rows: HelperProgressMatch[] = [
    { ...base, id: "c1", status: "completed", actualStartedAt: at(0) },
    { ...base, id: "c2", status: "completed", actualStartedAt: at(0) },
    { ...base, id: "l1", status: "live", actualStartedAt: at(15 * 60) },
    { ...base, id: "p1", status: "live", actualStartedAt: at(15 * 60), pausedAt: at(16 * 60) },
    { ...base, id: "d1", status: "live", actualStartedAt: at(0) },
    { ...base, id: "d2", status: "live", actualStartedAt: at(0), pausedAt: at(12 * 60) },
    { ...base, id: "d3", status: "live", actualStartedAt: at(19 * 60), extraTimeStartedAt: at(1) },
    { ...base, id: "o1", status: "scheduled", actualStartedAt: null },
    { ...base, id: "o2", status: "scheduled", actualStartedAt: null },
    { ...base, id: "x1", status: "cancelled", actualStartedAt: null },
  ];
  assert.equal(classifyHelperProgressMatch(rows[4]!, now), "decision", "00:00 → decision");
  assert.equal(classifyHelperProgressMatch(rows[5]!, now), "decision", "paused after 00:00 → decision");
  assert.equal(classifyHelperProgressMatch(rows[6]!, now), "decision", "extra time → decision");
  assert.equal(classifyHelperProgressMatch(rows[9]!, now), null, "cancelled excluded");
  const progress = computeHelperTournamentProgress(rows, now);
  assert.deepEqual(
    { ...progress },
    { total: 9, completed: 2, live: 1, paused: 1, decision: 3, open: 2, percent: 22 },
  );
  assert.equal(
    progress.completed + progress.live + progress.paused + progress.decision + progress.open,
    progress.total,
  );
  assert.equal(computeHelperTournamentProgress([], now).percent, 0);
  // Same anchors as the board clock: a live match flips to decision exactly at 00:00.
  const edge = { ...base, id: "e", status: "live", actualStartedAt: at(0) };
  assert.equal(
    computeMatchCountdown({ actualStartedAt: at(0), durationMinutes: 10 }, T0 + 600_000).isOvertime,
    false,
  );
  assert.equal(classifyHelperProgressMatch(edge, T0 + 600_000), "live");
  assert.equal(classifyHelperProgressMatch(edge, T0 + 601_000), "decision");

  // --- Prepared SQL is archived and migration copy is applied; both stay RPC-only.
  assert.ok(existsSync(join(process.cwd(), PREPARED)), "prepared extra-time SQL exists");
  assert.ok(
    existsSync(
      join(process.cwd(), "supabase/migrations/20261208200000_helper_extra_time_period.sql"),
    ),
    "extra-time SQL migration file exists",
  );
  const prepared = read(PREPARED);
  const migration = read("supabase/migrations/20261208200000_helper_extra_time_period.sql");
  const rpcOnlyNoTableGrants = (sql: string) =>
    sql.includes(
      "GRANT EXECUTE ON FUNCTION public.helper_start_extra_time(text, uuid, integer) TO service_role",
    ) &&
    !/GRANT\s+(SELECT|INSERT|UPDATE|DELETE|ALL)[^;]*ON\s+(TABLE\s+)?public\./i.test(sql);
  assert.ok(prepared.includes("PREPARED ONLY"), "prepared header");
  assert.ok(prepared.includes("ADD COLUMN IF NOT EXISTS extra_time_minutes integer"), "tournament config column");
  assert.ok(prepared.includes("extra_time_started_at timestamptz"), "match period column");
  assert.ok(prepared.includes("trg_clear_match_extra_time_on_reset"), "reset clears extra time");
  assert.ok(prepared.includes("'Extra time not configured'"), "config + Bambini guard");
  assert.ok(prepared.includes("competition_format = 'bambini'"), "explicit Bambini guard");
  assert.ok(rpcOnlyNoTableGrants(prepared), "prepared SQL is RPC-only");
  assert.ok(rpcOnlyNoTableGrants(migration), "migration SQL is RPC-only");
  assert.ok(
    !/GRANT EXECUTE[^;]*helper_start_extra_time[^;]*TO (anon|authenticated)/i.test(prepared),
    "never anon/authenticated",
  );
  assert.ok(
    !/CREATE OR REPLACE FUNCTION public\.(helper_finish_match|helper_reset_live_match_to_unplayed|reset_match_result_to_unplayed|reset_tournament_results_to_unplayed)\b/.test(
      prepared,
    ),
    "existing finish/reset bodies untouched",
  );
  const runner = read("scripts/competition-postgres/run.mjs");
  assert.ok(runner.includes("release_7_1_1_helper_extra_time.sql"), "PG runner loads extra-time suite");
  const pgSuite = read("supabase/tests/release_7_1_1_helper_extra_time.sql");
  assert.ok(pgSuite.includes("app.disposable_competition_test"), "PG suite refuses non-disposable DB");
  assert.ok(pgSuite.includes(`\\i ${PREPARED}`), "PG suite loads the prepared SQL");

  // --- App wiring: gated UI, graceful without migration, isolated theme.
  const queries = read("src/lib/db/helper-field-queries.ts");
  assert.ok(queries.includes('.select("extra_time_minutes")'), "config read is a separate tolerant query");
  assert.ok(queries.includes("!extraTimeResult.error"), "missing column → extra time disabled");
  assert.ok(queries.includes("scoringEnabled && !extraTimeResult.error"), "Bambini → no extra time");
  assert.ok(!queries.includes('.from("applications")'), "no new applications reads");
  const actions = read("src/lib/db/helper-live-actions.ts");
  assert.ok(actions.includes("export async function helperStartExtraTimeAction"), "server action");
  assert.ok(actions.includes('"helper_start_extra_time"'), "calls prepared RPC");
  assert.ok(
    /helperStartExtraTimeAction[\s\S]*helperTournamentScoringEnabled[\s\S]*helper_start_extra_time/.test(actions),
    "server action rejects Bambini before RPC",
  );
  const board = read("src/components/helper/HelperFieldBoard.tsx");
  assert.ok(board.includes("Verlängerung starten"), "ET start button copy");
  assert.ok(board.includes("isExtraTimeOfferable"), "ET button gated by pure offer rule");
  assert.ok(board.includes('period="extra-time"'), "separate extra-time clock");
  assert.ok(
    board.includes("!canStartExtraTime") && board.includes("showPenaltyEntry"),
    "penalties wait until ET is no longer offerable (ET-first order)",
  );
  assert.ok(
    board.includes('clockPeriod === "regulation" || clockPeriod === "extra-time"') ||
      board.includes("pauseAllowed"),
    "pause hidden/disabled after regulation or extra-time expiry",
  );
  assert.ok(
    board.includes("formatMatchResultLabel") && board.includes('data-helper-last-official="true"'),
    "Zuletzt beendet shows official result incl. n.E.",
  );
  assert.ok(board.includes('data-helper-tournament-progress="true"'), "Gesamtturnier block");
  assert.ok(board.includes("Mein Spielfeld"), "field progress kept");
  assert.ok(board.includes('data-helper-field-progress="true"'), "field progress selector kept");
  assert.ok(board.includes("computeHelperTournamentProgress"), "progress via pure classifier");
  assert.ok(!/\.from\(|\.rpc\(/.test(board), "board performs no direct DB reads");
  const countdown = read("src/components/control/MatchCountdown.tsx");
  assert.ok(countdown.includes("Verlängerung abgelaufen"), "extra-time expired copy");
  const scheduleBoard = read("src/components/admin/TournamentScheduleBoard.tsx");
  assert.ok(
    scheduleBoard.includes('data-admin-extra-time-minutes="true"') &&
      scheduleBoard.includes("Keine (direkt Elfmeterschießen)"),
    "admin Spielparameter expose extra_time_minutes without auto-default",
  );
  const scheduleActions = read("src/lib/db/schedule-actions.ts");
  assert.ok(
    scheduleActions.includes("extra_time_minutes: extraTimeMinutes") &&
      scheduleActions.includes("extraTimeMinutes"),
    "saveScheduleSettingsAction persists extra_time_minutes (null = off)",
  );
  const css = read("src/app/globals.css");
  assert.ok(!css.includes("extra-time") && !css.includes("tournament-progress"), "no global CSS changes");

  return "ok";
}
