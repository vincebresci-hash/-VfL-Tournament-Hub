/**
 * Release 7.1C — contract checks for time predictions, countdown and the
 * confirm-apply planner/action.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  buildTimePredictionModel,
  formatDelayLabel,
  formatPredictionClock,
  formatPredictionDateTime,
  proposePredictedScheduleShifts,
  type TimeMatchInput,
} from "@/lib/control/time-predictions";
import {
  computeMatchCountdown,
  formatCountdown,
  serverClockOffsetMs,
} from "@/lib/control/match-countdown";
import { planPredictedScheduleShifts } from "@/lib/control/time-shift-apply";

const root = process.cwd();

function read(rel: string) {
  return readFileSync(join(root, rel), "utf8");
}

const T0 = Date.parse("2026-06-06T08:00:00.000Z");
const at = (minutes: number) => new Date(T0 + minutes * 60_000).toISOString();

function match(
  overrides: Partial<TimeMatchInput> & Pick<TimeMatchInput, "id">,
): TimeMatchInput {
  return {
    scheduledAt: at(0),
    durationMinutes: 10,
    status: "scheduled",
    actualStartedAt: null,
    actualEndedAt: null,
    pausedAt: null,
    pauseTotalSeconds: 0,
    fieldId: "f1",
    predictedKickoffAt: null,
    sortOrder: 0,
    rowVersion: 1,
    ...overrides,
  };
}

function byId(model: ReturnType<typeof buildTimePredictionModel>, id: string) {
  const found = model.matches.find((m) => m.matchId === id);
  assert.ok(found, `prediction for ${id}`);
  return found;
}

export function runTimePredictionContractChecks() {
  // --- Knock-on: live match 20 min late pushes later scheduled on same field.
  const knockOnInput: TimeMatchInput[] = [
    match({
      id: "live1",
      scheduledAt: at(0),
      status: "live",
      actualStartedAt: at(5), // started 5 min late
      durationMinutes: 10,
    }),
    match({ id: "next1", scheduledAt: at(10), sortOrder: 1 }),
    match({ id: "next2", scheduledAt: at(20), sortOrder: 2 }),
    match({ id: "otherField", scheduledAt: at(10), fieldId: "f2", sortOrder: 3 }),
  ];
  const snapshot = JSON.stringify(knockOnInput);
  const model = buildTimePredictionModel(knockOnInput, { now: at(6) });

  assert.equal(JSON.stringify(knockOnInput), snapshot, "inputs are not mutated");

  const live1 = byId(model, "live1");
  assert.equal(live1.plannedKickoff, at(0), "live planned kickoff preserved");
  assert.equal(live1.actualStart, at(5));
  assert.equal(live1.predictedKickoff, at(5), "live keeps actual start");
  assert.equal(live1.predictedEnd, at(15));
  assert.equal(live1.delayMinutes, 5);

  const next1 = byId(model, "next1");
  assert.equal(next1.plannedKickoff, at(10), "planned scheduledAt unchanged");
  assert.equal(next1.predictedKickoff, at(15), "knock-on: pushed to live end");
  assert.equal(next1.delayMinutes, 5);
  assert.equal(next1.predictedEnd, at(25));

  const next2 = byId(model, "next2");
  assert.equal(next2.plannedKickoff, at(20));
  assert.equal(next2.predictedKickoff, at(25), "knock-on chains to later match");
  assert.equal(next2.delayMinutes, 5);

  const other = byId(model, "otherField");
  assert.equal(other.predictedKickoff, at(10), "other field not affected");
  assert.equal(other.delayMinutes, 0);

  // Gaps in the plan are preserved (no constant shift).
  const gapModel = buildTimePredictionModel(
    [
      match({
        id: "g-live",
        status: "live",
        actualStartedAt: at(3),
        durationMinutes: 10,
      }),
      match({ id: "g-after-gap", scheduledAt: at(60), sortOrder: 1 }),
    ],
    { now: at(5) },
  );
  assert.equal(byId(gapModel, "g-after-gap").delayMinutes, 0, "gap absorbs delay");

  // Overrun: live match still running past regular time keeps pushing.
  const overrun = buildTimePredictionModel(
    [
      match({ id: "o-live", status: "live", actualStartedAt: at(0), durationMinutes: 10 }),
      match({ id: "o-next", scheduledAt: at(10), sortOrder: 1 }),
    ],
    { now: at(14) },
  );
  assert.equal(byId(overrun, "o-live").predictedEnd, at(14), "live end never in past");
  assert.equal(byId(overrun, "o-next").predictedKickoff, at(14));
  assert.equal(byId(overrun, "o-next").delayMinutes, 4);

  // Pause extends predicted end (closed pause + open pause).
  const paused = buildTimePredictionModel(
    [
      match({
        id: "p-live",
        status: "live",
        actualStartedAt: at(0),
        durationMinutes: 10,
        pauseTotalSeconds: 120,
        pausedAt: at(4),
      }),
      match({ id: "p-next", scheduledAt: at(10), sortOrder: 1 }),
    ],
    { now: at(6) },
  );
  assert.equal(byId(paused, "p-live").predictedEnd, at(14), "10 + 2 closed + 2 open pause");

  // Past-due scheduled match WITHOUT field activity keeps the plan (no invented delay).
  const lateStart = buildTimePredictionModel(
    [match({ id: "late", scheduledAt: at(0) })],
    { now: at(7) },
  );
  assert.equal(byId(lateStart, "late").predictedKickoff, at(0));
  assert.equal(byId(lateStart, "late").delayMinutes, 0);

  // Past-due AFTER completed play on the same field: knock-on + now clamp applies.
  const lateAfterDone = buildTimePredictionModel(
    [
      match({
        id: "done",
        status: "completed",
        scheduledAt: at(0),
        actualStartedAt: at(0),
        actualEndedAt: at(10),
        sortOrder: 0,
      }),
      match({ id: "late", scheduledAt: at(5), sortOrder: 1 }),
    ],
    { now: at(12) },
  );
  assert.equal(byId(lateAfterDone, "late").predictedKickoff, at(12));
  assert.equal(byId(lateAfterDone, "late").delayMinutes, 7);

  // Pre-tournament: league later + KO with stale past plan → both stay planned (no Prognose≈now).
  const preStart = buildTimePredictionModel(
    [
      match({
        id: "liga",
        scheduledAt: at(120),
        fieldId: "f1",
        sortOrder: 0,
      }),
      match({
        id: "ko",
        scheduledAt: at(0),
        fieldId: "f2",
        sortOrder: 1,
      }),
    ],
    { now: at(90) },
  );
  assert.equal(byId(preStart, "liga").predictedKickoff, at(120));
  assert.equal(byId(preStart, "liga").delayMinutes, 0);
  assert.equal(byId(preStart, "ko").predictedKickoff, at(0));
  assert.equal(byId(preStart, "ko").delayMinutes, 0);
  assert.equal(preStart.summary.delayedScheduledCount, 0);

  // Delay overrides.
  const overridden = buildTimePredictionModel(
    [
      match({ id: "ov1", scheduledAt: at(30) }),
      match({ id: "ov2", scheduledAt: at(60), fieldId: "f2" }),
    ],
    { now: at(0), fieldDelayOverrides: { f1: 15 }, matchDelayOverrides: { ov2: 5 } },
  );
  assert.equal(byId(overridden, "ov1").predictedKickoff, at(45));
  assert.equal(byId(overridden, "ov2").predictedKickoff, at(65));
  assert.equal(byId(overridden, "ov1").plannedKickoff, at(30), "override leaves plan");

  // --- Live / completed never move and never appear in proposals.
  const mixed: TimeMatchInput[] = [
    match({
      id: "done",
      status: "completed",
      scheduledAt: at(0),
      actualStartedAt: at(8),
      actualEndedAt: at(20),
    }),
    match({
      id: "running",
      status: "live",
      scheduledAt: at(10),
      actualStartedAt: at(21),
      sortOrder: 1,
    }),
    match({ id: "queued", scheduledAt: at(20), sortOrder: 2 }),
    match({ id: "cancelled", status: "cancelled", scheduledAt: at(30), sortOrder: 3 }),
  ];
  const mixedModel = buildTimePredictionModel(mixed, { now: at(25) });
  const proposals = proposePredictedScheduleShifts(mixedModel);
  assert.deepEqual(
    proposals.map((p) => p.matchId),
    ["queued"],
    "only scheduled matches are proposed",
  );
  assert.equal(proposals[0]?.fromScheduledAt, at(20));
  assert.equal(proposals[0]?.toPredictedKickoffAt, at(31), "after live end at 31");
  assert.equal(byId(mixedModel, "done").predictedKickoff, at(8), "completed keeps actual");
  assert.equal(byId(mixedModel, "done").predictedEnd, at(20));
  assert.ok(
    !proposals.some((p) => ["done", "running", "cancelled"].includes(p.matchId)),
    "live/completed/cancelled never in reschedule proposals",
  );

  // Predicted tournament end = max predicted end.
  assert.equal(
    mixedModel.summary.predictedTournamentEnd,
    at(41),
    "predicted end = queued 31 + 10",
  );
  assert.equal(mixedModel.summary.plannedTournamentEnd, at(30), "cancelled excluded from plan end");
  assert.equal(mixedModel.summary.tournamentDelayMinutes, 11);

  // On-time tournament → no proposals.
  const onTime = buildTimePredictionModel(
    [match({ id: "x", scheduledAt: at(30) }), match({ id: "y", scheduledAt: at(45), sortOrder: 1 })],
    { now: at(0) },
  );
  assert.equal(proposePredictedScheduleShifts(onTime).length, 0);

  // Per-field summary.
  const f1 = mixedModel.fields.find((f) => f.fieldId === "f1");
  assert.equal(f1?.nextMatchId, "queued");
  assert.equal(f1?.nextPredictedKickoff, at(31));
  assert.equal(f1?.delayMinutes, 11);

  // Berlin display helpers (CEST = UTC+2 in June).
  assert.equal(formatPredictionClock("2026-06-06T08:00:00.000Z"), "10:00 Uhr");
  assert.equal(formatPredictionDateTime("2026-06-06T08:00:00.000Z"), "06.06. 10:00 Uhr");
  assert.equal(formatPredictionClock(null), "—");
  assert.equal(formatDelayLabel(0), "pünktlich");
  assert.equal(formatDelayLabel(12), "+12 Min");
  assert.equal(formatDelayLabel(-3), "−3 Min");

  // --- Countdown: server-timestamp based, never auto-finishes.
  const cdInput = {
    actualStartedAt: at(0),
    durationMinutes: 10,
    pauseTotalSeconds: 60,
    pausedAt: null,
  };
  const running = computeMatchCountdown(cdInput, T0 + 5 * 60_000);
  assert.equal(running.state, "running");
  assert.equal(running.remainingSeconds, 6 * 60, "10 min - 5 min + 1 min pause");
  assert.equal(formatCountdown(running), "06:00");

  const pausedCd = computeMatchCountdown(
    { ...cdInput, pausedAt: at(4) },
    T0 + 6 * 60_000,
  );
  assert.equal(pausedCd.state, "paused");
  assert.equal(pausedCd.remainingSeconds, 7 * 60, "open pause is not counted as played time");

  const overtime = computeMatchCountdown(cdInput, T0 + 12 * 60_000);
  assert.equal(overtime.isOvertime, true);
  assert.equal(overtime.state, "overtime");
  assert.equal(overtime.remainingSeconds, 0);
  assert.equal(overtime.overtimeSeconds, 60);
  assert.equal(formatCountdown(overtime), "+01:00");
  assert.ok(
    !("status" in overtime) && !("finished" in overtime) && !("shouldFinish" in overtime),
    "countdown never signals finishing",
  );

  const none = computeMatchCountdown(
    { actualStartedAt: null, durationMinutes: 10 },
    T0,
  );
  assert.equal(none.hasTimestamps, false);
  assert.equal(formatCountdown(none), "–");
  assert.equal(serverClockOffsetMs(at(0), T0 - 5000), 5000);

  // --- Apply planner: predict-only default, reschedule rules, version guard.
  const planInput = (extra: Partial<Parameters<typeof planPredictedScheduleShifts>[0]>) =>
    planPredictedScheduleShifts({
      matches: mixed,
      matchIds: ["queued"],
      expectedVersions: { queued: 1 },
      nowIso: at(25),
      ...extra,
    });

  const defaultPlan = planInput({});
  assert.ok(defaultPlan.ok);
  if (defaultPlan.ok) {
    assert.equal(defaultPlan.mode, "predict-only", "default mode predict-only");
    assert.equal(defaultPlan.updates[0]?.rewritesSchedule, false);
    assert.equal(defaultPlan.updates[0]?.toKickoffAt, at(31));
  }

  const reschedulePlan = planInput({ mode: "confirm-reschedule" });
  assert.ok(reschedulePlan.ok);
  if (reschedulePlan.ok) {
    assert.equal(reschedulePlan.updates[0]?.rewritesSchedule, true);
  }

  for (const id of ["running", "done", "cancelled"]) {
    for (const mode of ["predict-only", "confirm-reschedule"] as const) {
      const rejected = planInput({ matchIds: [id], expectedVersions: { [id]: 1 }, mode });
      assert.equal(rejected.ok, false, `${id} rejected in ${mode}`);
      if (!rejected.ok) assert.equal(rejected.code, "not-scheduled");
    }
  }

  const mixedSelection = planInput({
    matchIds: ["queued", "running"],
    expectedVersions: { queued: 1, running: 1 },
    mode: "confirm-reschedule",
  });
  assert.equal(mixedSelection.ok, false, "any live match rejects the whole request");

  const conflict = planInput({ expectedVersions: { queued: 7 } });
  assert.equal(conflict.ok, false);
  if (!conflict.ok) assert.equal(conflict.code, "conflict");

  const missingVersion = planInput({ expectedVersions: {} });
  assert.equal(missingVersion.ok, false);

  assert.equal(planInput({ matchIds: [] }).ok, false, "empty selection rejected");
  assert.equal(planInput({ matchIds: ["nope"], expectedVersions: { nope: 1 } }).ok, false);
  assert.equal(
    planInput({ mode: "bogus" as unknown as "predict-only" }).ok,
    false,
    "unknown mode rejected",
  );

  // Inputs untouched by planning.
  assert.equal(mixed[2]?.scheduledAt, at(20), "plan input scheduledAt untouched");

  // --- Source contracts.
  const engineSrc = read("src/lib/control/time-predictions.ts");
  const countdownSrc = read("src/lib/control/match-countdown.ts");
  const applySrc = read("src/lib/control/time-shift-apply.ts");
  const actionSrc = read("src/lib/db/control-time-actions.ts");
  const panelSrc = read("src/components/admin/control/ControlTimePanel.tsx");
  const countdownUiSrc = read("src/components/control/MatchCountdown.tsx");
  const helperSrc = read("src/components/helper/HelperFieldBoard.tsx");
  const pageSrc = read("src/app/admin/turniere/[id]/steuerung/page.tsx");

  for (const [name, src] of [
    ["engine", engineSrc],
    ["countdown", countdownSrc],
    ["apply planner", applySrc],
  ] as const) {
    assert.ok(
      !/supabase|"use server"|\.update\(|\.rpc\(|Date\.now\(|new Date\(\)/.test(src),
      `${name} is pure (no I/O, no implicit clock)`,
    );
  }
  assert.ok(
    engineSrc.includes('from "@/lib/schedule/datetime"') &&
      engineSrc.includes("formatBerlinClock"),
    "engine reuses Berlin datetime utils",
  );
  assert.ok(
    !/finish|status:\s*"completed"/i.test(countdownSrc.replace(/\/\*[\s\S]*?\*\//g, "")),
    "countdown has no finish logic",
  );

  assert.ok(actionSrc.includes("export async function applyPredictedScheduleShiftsAction"));
  assert.ok(actionSrc.includes("requireScheduleManage"), "action requires schedule.manage");
  assert.ok(actionSrc.includes("requireEditableTournament"), "action honours completed lock");
  assert.ok(actionSrc.includes("tournament_control_audit"), "best-effort audit");
  assert.ok(actionSrc.includes('.eq("status", "scheduled")'), "write guarded by scheduled status");
  assert.ok(actionSrc.includes('.eq("row_version"'), "write guarded by row_version");
  assert.ok(
    actionSrc.indexOf("requireScheduleManage()") <
      actionSrc.indexOf("requireEditableTournament("),
    "RBAC before lock check before write",
  );
  assert.ok(
    /predict-only/.test(actionSrc) && /confirm-reschedule/.test(actionSrc),
  );
  // predict-only patch must not mention scheduled_at.
  const predictPatch = actionSrc.slice(
    actionSrc.indexOf(": {\n          predicted_kickoff_at: update.toKickoffAt"),
  );
  assert.ok(
    !predictPatch.slice(0, 160).includes("scheduled_at"),
    "predict-only writes predicted_kickoff_at only",
  );

  assert.ok(panelSrc.includes("Vorhersagen aktualisieren"));
  assert.ok(panelSrc.includes("Vorhersagen übernehmen"));
  assert.ok(panelSrc.includes("Spielplan verschieben"));
  assert.ok(panelSrc.includes('role="alertdialog"'), "explicit confirm dialog");
  assert.ok(panelSrc.includes("MatchCountdown"), "admin live countdown");
  assert.ok(panelSrc.includes("Europe/Berlin"), "Berlin note in UI");
  assert.ok(pageSrc.includes("ControlTimePanel"), "page mounts time panel");
  assert.ok(countdownUiSrc.includes("computeMatchCountdown"), "UI reuses countdown helper");
  assert.ok(
    helperSrc.includes("MatchCountdown") && helperSrc.includes("serverNowIso"),
    "helper board shows countdown",
  );
  assert.ok(
    !countdownUiSrc.includes("Action") && !helperSrc.includes("autoFinish"),
    "no auto-finish wiring",
  );
}
