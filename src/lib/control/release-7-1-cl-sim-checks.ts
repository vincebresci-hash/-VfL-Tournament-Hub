/**
 * Release 7.1 Phase F — offline, pure integration simulation.
 *
 * Synthetic data only. No database, no network, no clock: every time is an
 * explicit input. The simulation chains the pure Release 7.1 building blocks
 * (Control HQ model → time predictions → conflict detector/assistant → interim
 * vs. official display → message audience isolation) over:
 *
 *   1. a Champions-League fixture with 18 teams on 3 fields: 36 league
 *      matches + the full Top-16 knockout (8 Round of 16, 4 QF, 2 SF, third
 *      place, final = 16) = 52 matches, including three helpers (one per
 *      field) that finish their live matches concurrently up to the official
 *      result,
 *   2. a classic groups + knockout mini fixture,
 *   3. a Bambini (no scoring) fixture.
 *
 * It additionally pins the SQL concurrency contract (source level) for
 * `finish_live_match_result` and `helper_finish_match`. This is NOT a
 * substitute for a PostgreSQL/RLS run; it only guards the contract text.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildControlHqModel } from "@/lib/control/control-hq-model";
import {
  buildTimePredictionModel,
  matchRecordToTimeInput,
  proposePredictedScheduleShifts,
} from "@/lib/control/time-predictions";
import {
  detectConflicts,
  matchRecordToConflictInput,
} from "@/lib/control/conflicts/detect-conflicts";
import { analyzeConflicts } from "@/lib/control/conflicts/propose-solutions";
import { planAssistantApply } from "@/lib/control/conflicts/apply-plan";
import { planPredictedScheduleShifts } from "@/lib/control/time-shift-apply";
import {
  displayScoreForLiveCard,
  isInterimScoreShown,
  officialScoresOnly,
} from "@/lib/control/live-score-display";
import {
  selectHelperMessages,
  selectPublicMessages,
} from "@/lib/control/live-message-visibility";
import {
  isMatchUnplayedForReset,
  planFullTournamentResultReset,
  planSingleMatchResultReset,
  unplayedResultFingerprint,
} from "@/lib/control/result-reset";
import { computeGroupStandings } from "@/lib/schedule/standings";
import {
  isBambiniWithoutScoring,
  resolveTournamentMode,
  tournamentNavigationModel,
} from "@/lib/schedule/tournament-navigation";
import type { LiveMessageRecord } from "@/types/live-messages";
import type {
  TournamentFieldRecord,
  TournamentMatchRecord,
} from "@/types/schedule";

const root = process.cwd();

function read(rel: string) {
  return readFileSync(join(root, rel), "utf8");
}

const MINUTE_MS = 60_000;
/** 2026-06-13 09:00 Europe/Berlin (CEST = UTC+2). */
const BASE_MS = Date.parse("2026-06-13T07:00:00.000Z");
const SLOT_MINUTES = 15;
const DURATION_MINUTES = 12;

const TOURNAMENT_ID = "sim-t-cl18";

function at(slot: number, extraMinutes = 0) {
  return new Date(
    BASE_MS + (slot * SLOT_MINUTES + extraMinutes) * MINUTE_MS,
  ).toISOString();
}

function teamId(index: number) {
  return `t${String(index + 1).padStart(2, "0")}`;
}

function makeFields(count: number): TournamentFieldRecord[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `f${i + 1}`,
    tournamentId: TOURNAMENT_ID,
    name: `Feld ${i + 1}`,
    sortOrder: i + 1,
  }));
}

function baseMatch(
  overrides: Partial<TournamentMatchRecord> &
    Pick<TournamentMatchRecord, "id">,
): TournamentMatchRecord {
  return {
    tournamentId: TOURNAMENT_ID,
    groupId: null,
    fieldId: null,
    homeApplicationId: null,
    awayApplicationId: null,
    scheduledAt: null,
    durationMinutes: DURATION_MINUTES,
    homeScore: null,
    awayScore: null,
    status: "scheduled",
    phase: "group",
    sortOrder: 0,
    round: null,
    nextMatchId: null,
    nextMatchSlot: null,
    loserNextMatchId: null,
    loserNextMatchSlot: null,
    decidedBy: "regular",
    homePenalties: null,
    awayPenalties: null,
    rowVersion: 1,
    ...overrides,
  };
}

/** Circle method: rounds of perfect pairings for an even team count. */
function circleRounds(teamCount: number, rounds: number): Array<Array<[number, number]>> {
  const rest = Array.from({ length: teamCount - 1 }, (_, i) => i + 1);
  const result: Array<Array<[number, number]>> = [];
  for (let r = 0; r < rounds; r += 1) {
    const order = [0, ...rest];
    const pairs: Array<[number, number]> = [];
    for (let i = 0; i < teamCount / 2; i += 1) {
      pairs.push([order[i]!, order[teamCount - 1 - i]!]);
    }
    result.push(pairs);
    rest.unshift(rest.pop()!);
  }
  return result;
}

type SimFixture = {
  fields: TournamentFieldRecord[];
  matches: TournamentMatchRecord[];
  teamLabels: Record<string, string>;
  /** slot index → matches in that slot, for assertions. */
  slotOf: Record<string, number>;
};

/**
 * 18 teams / 3 fields. League phase: 4 circle rounds × 9 pairings = 36 matches
 * (each team plays exactly 4 times, no repeat pairing), 3 slots per round.
 * Knockout placeholders (seeds only, Top-16 of the league table), slots 12-19:
 * 8 Round of 16 (slots 12-14), 4 quarter-finals (15-16), 2 semi-finals (17),
 * third-place match (18), final (19) = 16 KO matches, 52 in total.
 */
export function buildCl18Fixture(): SimFixture {
  const fields = makeFields(3);
  const matches: TournamentMatchRecord[] = [];
  const slotOf: Record<string, number> = {};
  const teamLabels: Record<string, string> = {};
  for (let i = 0; i < 18; i += 1) {
    teamLabels[teamId(i)] = `Team ${i + 1}`;
  }

  let sortOrder = 1;
  circleRounds(18, 4).forEach((pairs, roundIndex) => {
    pairs.forEach(([home, away], j) => {
      const slot = roundIndex * 3 + Math.floor(j / 3);
      const fieldIndex = j % 3;
      const id = `m-${slot}-f${fieldIndex + 1}`;
      slotOf[id] = slot;
      matches.push(
        baseMatch({
          id,
          fieldId: `f${fieldIndex + 1}`,
          homeApplicationId: teamId(home),
          awayApplicationId: teamId(away),
          scheduledAt: at(slot),
          phase: "group",
          sortOrder: sortOrder++,
        }),
      );
    });
  });

  const ko: Array<{ id: string; slot: number; field: string; round: TournamentMatchRecord["round"]; homeSeed?: number; awaySeed?: number }> = [
    { id: "ko-r16-1", slot: 12, field: "f1", round: "round-of-16", homeSeed: 1, awaySeed: 16 },
    { id: "ko-r16-2", slot: 12, field: "f2", round: "round-of-16", homeSeed: 2, awaySeed: 15 },
    { id: "ko-r16-3", slot: 12, field: "f3", round: "round-of-16", homeSeed: 3, awaySeed: 14 },
    { id: "ko-r16-4", slot: 13, field: "f1", round: "round-of-16", homeSeed: 4, awaySeed: 13 },
    { id: "ko-r16-5", slot: 13, field: "f2", round: "round-of-16", homeSeed: 5, awaySeed: 12 },
    { id: "ko-r16-6", slot: 13, field: "f3", round: "round-of-16", homeSeed: 6, awaySeed: 11 },
    { id: "ko-r16-7", slot: 14, field: "f1", round: "round-of-16", homeSeed: 7, awaySeed: 10 },
    { id: "ko-r16-8", slot: 14, field: "f2", round: "round-of-16", homeSeed: 8, awaySeed: 9 },
    { id: "ko-qf1", slot: 15, field: "f1", round: "quarterfinal" },
    { id: "ko-qf2", slot: 15, field: "f2", round: "quarterfinal" },
    { id: "ko-qf3", slot: 15, field: "f3", round: "quarterfinal" },
    { id: "ko-qf4", slot: 16, field: "f1", round: "quarterfinal" },
    { id: "ko-sf1", slot: 17, field: "f1", round: "semifinal" },
    { id: "ko-sf2", slot: 17, field: "f2", round: "semifinal" },
    { id: "ko-third", slot: 18, field: "f1", round: "third-place" },
    { id: "ko-final", slot: 19, field: "f1", round: "final" },
  ];
  for (const k of ko) {
    slotOf[k.id] = k.slot;
    matches.push(
      baseMatch({
        id: k.id,
        fieldId: k.field,
        scheduledAt: at(k.slot),
        phase: "knockout",
        round: k.round,
        homeSeed: k.homeSeed ?? null,
        awaySeed: k.awaySeed ?? null,
        sortOrder: sortOrder++,
      }),
    );
  }

  return { fields, matches, teamLabels, slotOf };
}

type Progress = {
  /** Slots strictly below this index are completed (official scores set). */
  completedBeforeSlot: number;
  /** This slot is live on every field. */
  liveSlot: number;
  /** Field id → minutes the live match started late. */
  lateStartMinutes?: Record<string, number>;
  /** Field id → total pause seconds already accumulated by its live match. */
  pauseSecondsByField?: Record<string, number>;
};

/** Pure state transition for the fixture (no DB; mirrors stored columns). */
function applyProgress(
  fixture: SimFixture,
  progress: Progress,
): TournamentMatchRecord[] {
  return fixture.matches.map((match) => {
    const slot = fixture.slotOf[match.id]!;
    if (slot < progress.completedBeforeSlot) {
      const n = Number(match.sortOrder);
      return {
        ...match,
        status: "completed",
        homeScore: n % 4,
        awayScore: (n * 2) % 3,
        actualStartedAt: at(slot),
        actualEndedAt: at(slot, DURATION_MINUTES),
        rowVersion: 3,
      };
    }
    if (slot === progress.liveSlot) {
      const late = progress.lateStartMinutes?.[match.fieldId ?? ""] ?? 0;
      return {
        ...match,
        status: "live",
        actualStartedAt: at(slot, late),
        pauseTotalSeconds: progress.pauseSecondsByField?.[match.fieldId ?? ""] ?? 0,
        // Interim only: official score stays null until finish.
        liveHomeScore: 1,
        liveAwayScore: 0,
        homeScore: null,
        awayScore: null,
        rowVersion: 2,
      };
    }
    return match;
  });
}

function sorted(ids: readonly string[]) {
  return [...ids].sort();
}

// ---------------------------------------------------------------------------
// 1) CL 18 teams / 3 fields
// ---------------------------------------------------------------------------

export function runCl18ThreeFieldSimulation() {
  const fixture = buildCl18Fixture();

  // --- fixture sanity: 36 league + 16 KO = 52, exact games per team, no repeats ---
  assert.equal(fixture.matches.length, 52, "CL fixture size (36 league + 16 KO)");
  const league = fixture.matches.filter((m) => m.phase === "group");
  assert.equal(league.length, 36, "36 league matches (18 teams × 4 / 2)");
  const koMatches = fixture.matches.filter((m) => m.phase === "knockout");
  assert.equal(koMatches.length, 16, "KO phase size");
  const roundCount = (round: string) => koMatches.filter((m) => m.round === round).length;
  assert.equal(roundCount("round-of-16"), 8, "8 Round of 16");
  assert.equal(roundCount("quarterfinal"), 4, "4 quarter-finals");
  assert.equal(roundCount("semifinal"), 2, "2 semi-finals");
  assert.equal(roundCount("third-place"), 1, "1 third-place match");
  assert.equal(roundCount("final"), 1, "1 final");
  const maxLeagueSlot = Math.max(...league.map((m) => fixture.slotOf[m.id]!));
  const minKoSlot = Math.min(...koMatches.map((m) => fixture.slotOf[m.id]!));
  assert(maxLeagueSlot < minKoSlot, "league ends before the knockout starts");
  // Rounds are strictly ordered in time (R16 → QF → SF → 3rd → final).
  const roundOrder = ["round-of-16", "quarterfinal", "semifinal", "third-place", "final"];
  for (let i = 1; i < roundOrder.length; i += 1) {
    const prevMax = Math.max(
      ...koMatches.filter((m) => m.round === roundOrder[i - 1]).map((m) => fixture.slotOf[m.id]!),
    );
    const nextMin = Math.min(
      ...koMatches.filter((m) => m.round === roundOrder[i]).map((m) => fixture.slotOf[m.id]!),
    );
    assert(prevMax < nextMin, `${roundOrder[i - 1]} finishes before ${roundOrder[i]}`);
  }
  const games = new Map<string, number>();
  const pairs = new Set<string>();
  for (const m of league) {
    for (const id of [m.homeApplicationId!, m.awayApplicationId!]) {
      games.set(id, (games.get(id) ?? 0) + 1);
    }
    const key = [m.homeApplicationId, m.awayApplicationId].sort().join("+");
    assert(!pairs.has(key), "no repeated league pairing");
    pairs.add(key);
  }
  assert.equal(games.size, 18);
  assert([...games.values()].every((n) => n === 4), "every team plays exactly 4");

  // ---------------------------------------------------------------------
  // A) Control HQ model — baseline (nothing started)
  // ---------------------------------------------------------------------
  const mode = resolveTournamentMode({
    competitionFormat: "champions-league",
    groupCount: 0,
    ageGroup: "U13",
  });
  assert.equal(mode, "champions-league");

  const baselineNow = at(0, -30);
  const baselineHq = buildControlHqModel({
    tournamentId: TOURNAMENT_ID,
    fields: fixture.fields,
    matches: fixture.matches,
    teamLabels: fixture.teamLabels,
    mode,
  });
  assert.equal(baselineHq.metrics.total, 52);
  assert.equal(baselineHq.metrics.scheduled, 52);
  assert.equal(baselineHq.metrics.live, 0);
  assert.equal(baselineHq.metrics.unassignedField, 0);
  assert.equal(baselineHq.metrics.fieldsConfigured, 3);
  assert.equal(baselineHq.scoringEnabled, true);
  assert.equal(baselineHq.fields.length, 3, "three field boards, no 'Ohne Feld'");
  assert.deepEqual(
    baselineHq.fields.map((f) => f.fieldName),
    ["Feld 1", "Feld 2", "Feld 3"],
  );
  assert(baselineHq.fields.every((f) => f.upcoming.length === 4 && f.current === null));
  assert.equal(baselineHq.nextKickoffClock !== null, true);

  const baselinePredictions = buildTimePredictionModel(
    fixture.matches.map(matchRecordToTimeInput),
    { now: baselineNow },
  );
  assert.equal(baselinePredictions.summary.maxDelayMinutes, 0, "on schedule: no delay");
  assert.equal(
    baselinePredictions.summary.predictedTournamentEnd,
    baselinePredictions.summary.plannedTournamentEnd,
  );
  assert.deepEqual(
    proposePredictedScheduleShifts(baselinePredictions),
    [],
    "on schedule: nothing to propose",
  );
  const baselineIssues = detectConflicts({
    matches: fixture.matches.map(matchRecordToConflictInput),
    fields: fixture.fields,
    nowIso: baselineNow,
  });
  assert.equal(
    baselineIssues.filter((i) => i.severity === "critical").length,
    0,
    "synthetic CL plan has no critical conflicts",
  );

  // ---------------------------------------------------------------------
  // B) Mid tournament: slots 0-4 completed, slot 5 live on all fields,
  //    field 1 started its live match 10 minutes late and paused for 5 minutes
  //    (predicted end = start + 12 + 5 = slot + 27 min).
  // ---------------------------------------------------------------------
  const LIVE_SLOT = 5;
  const LATE = 10;
  const now = at(LIVE_SLOT, LATE + 1);
  const midMatches = applyProgress(fixture, {
    completedBeforeSlot: LIVE_SLOT,
    liveSlot: LIVE_SLOT,
    lateStartMinutes: { f1: LATE },
    pauseSecondsByField: { f1: 300 },
  });

  const midHq = buildControlHqModel({
    tournamentId: TOURNAMENT_ID,
    fields: fixture.fields,
    matches: midMatches,
    teamLabels: fixture.teamLabels,
    mode,
  });
  assert.equal(midHq.metrics.completed, 15, "5 slots × 3 fields completed");
  assert.equal(midHq.metrics.live, 3);
  assert.equal(midHq.liveMatchCountLabel, "3 Live-Spiele");
  for (const board of midHq.fields) {
    assert(board.current, `${board.fieldName} has a current live match`);
    assert.equal(board.current!.status, "live");
    assert.equal(
      board.current!.officialScore,
      null,
      "HQ never shows an interim score as official",
    );
    assert(board.recentCompleted.length >= 1);
    assert(board.recentCompleted.every((r) => r.officialScore !== null));
  }

  // --- time predictions: knock-on only on the delayed field ---------------
  const timeInputs = midMatches.map(matchRecordToTimeInput);
  const predictions = buildTimePredictionModel(timeInputs, { now });
  const byId = new Map(predictions.matches.map((p) => [p.matchId, p]));
  for (const match of midMatches) {
    const prediction = byId.get(match.id)!;
    assert.equal(
      prediction.plannedKickoff,
      match.scheduledAt,
      "scheduledAt (plan) is echoed unchanged",
    );
  }
  const f1Scheduled = midMatches.filter(
    (m) => m.fieldId === "f1" && m.status === "scheduled",
  );
  const f2Scheduled = midMatches.filter(
    (m) => m.fieldId === "f2" && m.status === "scheduled",
  );
  const f3Scheduled = midMatches.filter(
    (m) => m.fieldId === "f3" && m.status === "scheduled",
  );
  assert(f1Scheduled.length > 0 && f2Scheduled.length > 0 && f3Scheduled.length > 0);
  const f1Sorted = [...f1Scheduled].sort((a, b) =>
    String(a.scheduledAt).localeCompare(String(b.scheduledAt)),
  );
  const f1Delays = f1Sorted.map((m) => byId.get(m.id)!.delayMinutes);
  assert(f1Delays[0]! >= 10, "field 1: first following match is ≥10 min late");
  assert(
    f1Delays.every((d, i) => i === 0 || d <= f1Delays[i - 1]!),
    "field 1: delay never grows; plan gaps (pitch 15 vs. duration 12) absorb it",
  );
  assert(f1Delays.some((d) => d > 0), "field 1: delay knocks on past the first match");
  assert.equal(f1Delays[f1Delays.length - 1], 0, "field 1: delay is absorbed before the final");
  assert(
    f2Scheduled.every((m) => byId.get(m.id)!.delayMinutes === 0),
    "field 2 is unaffected",
  );
  assert(
    f3Scheduled.every((m) => byId.get(m.id)!.delayMinutes === 0),
    "field 3 is unaffected",
  );
  assert(predictions.summary.maxDelayMinutes >= 10);
  assert.equal(
    predictions.summary.tournamentDelayMinutes,
    0,
    "tournament end is unchanged once the plan gaps have absorbed the delay",
  );
  assert(predictions.summary.delayedScheduledCount >= 1);
  assert.equal(predictions.summary.liveCount, 3);

  // Proposals touch only scheduled field-1 matches; never live/completed.
  const shifts = proposePredictedScheduleShifts(predictions);
  assert(shifts.length > 0, "shift proposals exist");
  const statusById = new Map(midMatches.map((m) => [m.id, m.status]));
  for (const shift of shifts) {
    assert.equal(statusById.get(shift.matchId), "scheduled", "only scheduled matches");
    assert.equal(shift.fieldId, "f1", "only the delayed field");
  }

  // Confirm-only: planner refuses to touch a live match.
  const liveF1 = midMatches.find((m) => m.fieldId === "f1" && m.status === "live")!;
  const refusal = planPredictedScheduleShifts({
    matches: timeInputs,
    matchIds: [liveF1.id],
    expectedVersions: { [liveF1.id]: liveF1.rowVersion ?? 1 },
    mode: "predict-only",
    nowIso: now,
  });
  assert.equal(refusal.ok, false, "live match can never be shifted");

  // Predict-only plan: writes predicted, never rewrites the schedule.
  const shiftIds = shifts.map((s) => s.matchId);
  const plan = planPredictedScheduleShifts({
    matches: timeInputs,
    matchIds: shiftIds,
    expectedVersions: Object.fromEntries(shifts.map((s) => [s.matchId, s.rowVersion])),
    mode: "predict-only",
    nowIso: now,
  });
  assert.equal(plan.ok, true);
  if (plan.ok) {
    assert(plan.updates.every((u) => u.rewritesSchedule === false));
    assert.equal(plan.updates.length, shifts.length);
  }
  // Stale version → conflict, nothing planned.
  const stalePlan = planPredictedScheduleShifts({
    matches: timeInputs,
    matchIds: shiftIds,
    expectedVersions: Object.fromEntries(shifts.map((s) => [s.matchId, 99])),
    mode: "predict-only",
    nowIso: now,
  });
  assert.equal(stalePlan.ok, false, "stale row_version is rejected");

  // --- conflict detection --------------------------------------------------
  const conflictInputs = midMatches.map(matchRecordToConflictInput);
  const midIssues = detectConflicts({
    matches: conflictInputs,
    fields: fixture.fields,
    nowIso: now,
  });
  assert(
    midIssues.some((i) => i.kind === "delay_over_threshold"),
    "delay above threshold is flagged (warning)",
  );
  // The 15-minute late live match runs into the next planned slot on field 1.
  const midOverlap = midIssues.filter((i) => i.kind === "field_overlap");
  assert(midOverlap.length >= 1, "live overrun into planned slot is detected");
  assert(midOverlap.every((i) => i.severity === "critical"));
  assert(
    midOverlap.every((i) => i.fieldId === "f1"),
    "overlap only on the delayed field",
  );

  // Once the admin has confirmed the predictions (predicted_kickoff_at
  // stored), the occupancy windows no longer overlap.
  const predictedById = new Map(shifts.map((s) => [s.matchId, s.toPredictedKickoffAt]));
  const confirmedMatches = midMatches.map((m) =>
    predictedById.has(m.id)
      ? { ...m, predictedKickoffAt: predictedById.get(m.id)! }
      : m,
  );
  const afterConfirm = detectConflicts({
    matches: confirmedMatches.map(matchRecordToConflictInput),
    fields: fixture.fields,
    nowIso: now,
  });
  assert.equal(
    afterConfirm.filter((i) => i.kind === "field_overlap").length,
    0,
    "confirmed predictions resolve the overlap",
  );

  // Injected hard conflicts: field overlap (m-8-f2 moved onto f1) and a team
  // double-booked in one slot (m-9-f2 reuses the home team of m-9-f1).
  const injected = midMatches.map((m) => {
    if (m.id === "m-8-f2") return { ...m, fieldId: "f1" };
    if (m.id === "m-9-f2") {
      const donor = midMatches.find((x) => x.id === "m-9-f1")!;
      return { ...m, homeApplicationId: donor.homeApplicationId };
    }
    return m;
  });
  const injectedAnalysis = analyzeConflicts({
    matches: injected.map(matchRecordToConflictInput),
    fields: fixture.fields,
    nowIso: now,
  });
  const critical = injectedAnalysis.issues.filter((i) => i.severity === "critical");
  assert(
    critical.some(
      (i) =>
        i.kind === "field_overlap" &&
        i.matchIds.includes("m-8-f2") &&
        i.matchIds.includes("m-8-f1"),
    ),
    "injected field overlap detected",
  );
  assert(
    critical.some(
      (i) =>
        i.kind === "team_double_booked" &&
        i.matchIds.includes("m-9-f1") &&
        i.matchIds.includes("m-9-f2"),
    ),
    "injected team double booking detected",
  );
  assert.equal(
    injectedAnalysis.issues[0]!.severity,
    "critical",
    "critical issues sort first",
  );
  const injectedStatus = new Map(injected.map((m) => [m.id, m.status]));
  for (const proposal of injectedAnalysis.proposals) {
    if (proposal.action === "flag_for_admin") {
      assert.equal(proposal.applicable, false, "flag_for_admin is info only");
    }
    for (const change of proposal.changes) {
      assert.equal(
        injectedStatus.get(change.matchId),
        "scheduled",
        "assistant never proposes live/completed matches",
      );
    }
    assert(
      proposal.impact.affectedMatchIds.every(
        (id) => injectedStatus.get(id) === "scheduled",
      ),
    );
  }
  // Apply requires explicit confirmation, even for a valid proposal.
  const applicable = injectedAnalysis.proposals.find((p) => p.applicable);
  if (applicable) {
    const unconfirmed = planAssistantApply({
      solutionId: applicable.id,
      fingerprint: applicable.fingerprint,
      confirmed: false,
      matches: injected.map(matchRecordToConflictInput),
      fields: fixture.fields,
      nowIso: now,
    });
    assert.equal(unconfirmed.ok, false);
    if (!unconfirmed.ok) assert.equal(unconfirmed.code, "confirm-required");
    const bogus = planAssistantApply({
      solutionId: applicable.id,
      fingerprint: "stale-fingerprint",
      confirmed: true,
      matches: injected.map(matchRecordToConflictInput),
      fields: fixture.fields,
      nowIso: now,
    });
    assert.equal(bogus.ok, false, "stale fingerprint is rejected");
  }

  // ---------------------------------------------------------------------
  // C) Interim ≠ official
  // ---------------------------------------------------------------------
  const liveMatches = midMatches.filter((m) => m.status === "live");
  assert.equal(liveMatches.length, 3);
  for (const live of liveMatches) {
    assert.equal(displayScoreForLiveCard(live, "live"), "1 : 0", "live card shows interim");
    assert.equal(isInterimScoreShown(live, "live"), true);
    assert.equal(officialScoresOnly(live), null, "interim is not official");
    assert.equal(live.homeScore, null);
    assert.equal(live.awayScore, null);
  }
  // Standings: only completed matches with official scores count.
  const memberIds = Array.from({ length: 18 }, (_, i) => teamId(i));
  const standings = computeGroupStandings(memberIds, midMatches);
  const officialGames = midMatches.filter(
    (m) => m.phase === "group" && m.status === "completed",
  ).length;
  assert.equal(
    standings.reduce((sum, row) => sum + row.played, 0),
    officialGames * 2,
    "standings count only completed official results (live interim excluded)",
  );
  const withoutInterim = computeGroupStandings(
    memberIds,
    midMatches.map((m) =>
      m.status === "live" ? { ...m, liveHomeScore: 9, liveAwayScore: 9 } : m,
    ),
  );
  assert.deepEqual(
    withoutInterim.map((r) => [r.applicationId, r.points, r.goalsFor]),
    standings.map((r) => [r.applicationId, r.points, r.goalsFor]),
    "changing interim scores never changes standings",
  );
  // A completed match with a stale interim value still shows only official.
  const completed = midMatches.find((m) => m.status === "completed")!;
  const staleInterim = { ...completed, liveHomeScore: 7, liveAwayScore: 7 };
  assert.equal(
    displayScoreForLiveCard(staleInterim, "completed"),
    `${completed.homeScore} : ${completed.awayScore}`,
    "completed shows official only",
  );
  assert.equal(isInterimScoreShown(staleInterim, "completed"), false);

  // ---------------------------------------------------------------------
  // D) Message audience isolation across 3 fields
  // ---------------------------------------------------------------------
  const nowDate = new Date(now);
  const iso = (minutes: number) =>
    new Date(nowDate.getTime() + minutes * MINUTE_MS).toISOString();
  const msg = (
    id: string,
    overrides: Partial<LiveMessageRecord> = {},
  ): LiveMessageRecord => ({
    id,
    tournamentId: TOURNAMENT_ID,
    category: "info",
    audience: "public",
    fieldId: null,
    title: `Titel ${id}`,
    body: `SECRET-BODY-${id}`,
    status: "published",
    pinned: false,
    publishAt: iso(-30),
    expiresAt: null,
    withdrawnAt: null,
    surfaceLive: true,
    surfaceArena: false,
    createdAt: iso(-60),
    updatedAt: iso(-60),
    ...overrides,
  });
  const messages: LiveMessageRecord[] = [
    msg("pub", { pinned: true }),
    msg("helpers", { audience: "helpers" }),
    msg("field-1", { audience: "fields", fieldId: "f1" }),
    msg("field-2", { audience: "fields", fieldId: "f2" }),
    msg("field-3", { audience: "fields", fieldId: "f3" }),
    msg("draft", { status: "draft" }),
    msg("withdrawn", { status: "withdrawn", withdrawnAt: iso(-5) }),
    msg("expired", { expiresAt: iso(-1) }),
    msg("future", { publishAt: iso(30) }),
    msg("other-tournament", { tournamentId: "other-t" }),
    msg("pub-hidden-surface", { surfaceLive: false }),
  ];
  // The pure public selector is tournament-agnostic (the query layer scopes by
  // tournament id), so the simulation scopes first, exactly like the query.
  const scopedMessages = messages.filter((m) => m.tournamentId === TOURNAMENT_ID);
  const publicView = selectPublicMessages(scopedMessages, nowDate);
  assert.deepEqual(
    publicView.map((m) => m.id),
    ["pub"],
    "public view: published, due, public, live-surface messages of this tournament only",
  );
  assert.equal(publicView[0]!.id, "pub", "pinned first");
  const publicJson = JSON.stringify(publicView);
  for (const secret of ["helpers", "field-1", "field-2", "field-3", "draft", "withdrawn", "expired", "future"]) {
    assert(
      !publicJson.includes(`SECRET-BODY-${secret}`),
      `public payload must not contain ${secret}`,
    );
  }
  for (const m of publicView) {
    const keys = Object.keys(m);
    assert(!keys.includes("audience") && !keys.includes("fieldId") && !keys.includes("status"));
  }
  const ctx = (fieldId: string) => ({ tournamentId: TOURNAMENT_ID, fieldId });
  const helper1 = selectHelperMessages(messages, ctx("f1"), nowDate).map((m) => m.id);
  const helper2 = selectHelperMessages(messages, ctx("f2"), nowDate).map((m) => m.id);
  const helper3 = selectHelperMessages(messages, ctx("f3"), nowDate).map((m) => m.id);
  assert.deepEqual(sorted(helper1), sorted(["pub", "helpers", "field-1", "pub-hidden-surface"]));
  assert.deepEqual(sorted(helper2), sorted(["pub", "helpers", "field-2", "pub-hidden-surface"]));
  assert.deepEqual(sorted(helper3), sorted(["pub", "helpers", "field-3", "pub-hidden-surface"]));
  assert(!helper1.includes("field-2") && !helper1.includes("field-3"), "no cross-field leak");
  assert(!helper2.includes("field-1") && !helper2.includes("field-3"));
  assert(!helper3.includes("field-1") && !helper3.includes("field-2"));
  for (const list of [helper1, helper2, helper3]) {
    for (const hidden of ["draft", "withdrawn", "expired", "future", "other-tournament"]) {
      assert(!list.includes(hidden), `helper never sees ${hidden}`);
    }
  }

  // ---------------------------------------------------------------------
  // E) Finish transition (pure): after finishing, official = interim and the
  //    match drops out of every delay window. Mirrors the SQL effect.
  // ---------------------------------------------------------------------
  const finishedLive = liveMatches.map((m) => ({
    ...m,
    status: "completed" as const,
    homeScore: m.liveHomeScore ?? 0,
    awayScore: m.liveAwayScore ?? 0,
    liveHomeScore: null,
    liveAwayScore: null,
    actualEndedAt: now,
    rowVersion: (m.rowVersion ?? 1) + 1,
  }));
  const finishedIds = new Set(finishedLive.map((m) => m.id));
  const afterFinish = midMatches.map(
    (m) => finishedLive.find((f) => f.id === m.id) ?? m,
  );
  assert.equal(afterFinish.filter((m) => m.status === "live").length, 0);
  for (const finished of afterFinish.filter((m) => finishedIds.has(m.id))) {
    assert.equal(displayScoreForLiveCard(finished, "completed"), "1 : 0");
    assert.deepEqual(officialScoresOnly(finished), { home: 1, away: 0 });
  }
  const afterFinishStandings = computeGroupStandings(memberIds, afterFinish);
  assert.equal(
    afterFinishStandings.reduce((sum, row) => sum + row.played, 0),
    (officialGames + liveMatches.filter((m) => m.phase === "group").length) * 2,
    "official result enters standings only after finish",
  );

  // ---------------------------------------------------------------------
  // F) Three concurrent helpers (one per field) → official completion.
  //    Pure model of helper_set_live_score / helper_finish_match: each helper
  //    is scoped to its own field, finishing is a compare-and-swap on
  //    row_version and idempotent for already-completed matches.
  // ---------------------------------------------------------------------
  simulateConcurrentHelpers({ fixture, midMatches, memberIds, officialGames });
}

type HelperResult =
  | { ok: true; idempotent: boolean }
  | { ok: false; code: "scope" | "conflict" | "not-live" };

type HelperOp =
  | { kind: "score"; helperField: string; matchId: string; home: number; away: number }
  | {
      kind: "finish";
      helperField: string;
      matchId: string;
      expectedVersion: number;
      home: number;
      away: number;
    };

/** Pure mirror of the helper RPCs. Mutates `state` in place on success. */
function applyHelperOp(
  state: Map<string, TournamentMatchRecord>,
  op: HelperOp,
  nowIso: string,
): HelperResult {
  const match = state.get(op.matchId)!;
  // Field scope is checked first (no cross-field probing, even when completed).
  if (match.fieldId !== op.helperField) return { ok: false, code: "scope" };
  if (op.kind === "finish" && match.status === "completed") {
    return { ok: true, idempotent: true };
  }
  if (match.status !== "live") return { ok: false, code: "not-live" };
  if (op.kind === "score") {
    // Interim only: never touches the official columns.
    state.set(match.id, {
      ...match,
      liveHomeScore: op.home,
      liveAwayScore: op.away,
      rowVersion: (match.rowVersion ?? 1) + 1,
    });
    return { ok: true, idempotent: false };
  }
  if (match.rowVersion !== op.expectedVersion) return { ok: false, code: "conflict" };
  state.set(match.id, {
    ...match,
    status: "completed",
    homeScore: op.home,
    awayScore: op.away,
    liveHomeScore: null,
    liveAwayScore: null,
    actualEndedAt: nowIso,
    rowVersion: (match.rowVersion ?? 1) + 1,
  });
  return { ok: true, idempotent: false };
}

function simulateConcurrentHelpers(input: {
  fixture: SimFixture;
  midMatches: TournamentMatchRecord[];
  memberIds: string[];
  officialGames: number;
}) {
  const { fixture, midMatches, memberIds } = input;
  const mode = "champions-league" as const;
  const state = new Map(midMatches.map((m) => [m.id, m]));
  const liveByField = new Map(
    midMatches.filter((m) => m.status === "live").map((m) => [m.fieldId!, m]),
  );
  assert.equal(liveByField.size, 3, "one live match per field = one helper per field");
  const [f1Live, f2Live, f3Live] = ["f1", "f2", "f3"].map((f) => liveByField.get(f)!);
  const completedLeague = () =>
    [...state.values()].filter((m) => m.phase === "group" && m.status === "completed").length;
  const playedTotal = () =>
    computeGroupStandings(memberIds, [...state.values()]).reduce((s, r) => s + r.played, 0);
  const finishAt = at(5, 30);

  assert.equal(completedLeague(), input.officialGames);
  assert.equal(playedTotal(), input.officialGames * 2);

  // Interleaved timeline: all three helpers push interim updates first, then
  // finish in a different order than they started (h3, h1, h2).
  const timeline: HelperOp[] = [
    { kind: "score", helperField: "f1", matchId: f1Live!.id, home: 2, away: 0 },
    { kind: "score", helperField: "f2", matchId: f2Live!.id, home: 0, away: 3 },
    { kind: "score", helperField: "f3", matchId: f3Live!.id, home: 1, away: 1 },
  ];
  for (const op of timeline) {
    assert.deepEqual(applyHelperOp(state, op, finishAt), { ok: true, idempotent: false });
    const m = state.get(op.matchId)!;
    assert.equal(m.homeScore, null, "interim update never writes official score");
    assert.equal(m.status, "live");
    assert.equal(
      playedTotal(),
      input.officialGames * 2,
      "interim updates on 3 fields never change standings",
    );
  }
  // Isolation: a helper cannot touch a neighbouring field's match.
  assert.deepEqual(
    applyHelperOp(
      state,
      { kind: "score", helperField: "f1", matchId: f2Live!.id, home: 9, away: 9 },
      finishAt,
    ),
    { ok: false, code: "scope" },
    "helper 1 cannot score on field 2",
  );
  assert.equal(state.get(f2Live!.id)!.liveHomeScore, 0, "cross-field attempt changed nothing");

  const hqWhileLive = buildControlHqModel({
    tournamentId: TOURNAMENT_ID,
    fields: fixture.fields,
    matches: [...state.values()],
    teamLabels: fixture.teamLabels,
    mode,
  });
  assert.equal(hqWhileLive.metrics.live, 3, "three live matches while helpers play");
  assert(
    hqWhileLive.fields.every((f) => f.current?.officialScore === null),
    "HQ shows no official score for any of the three live matches",
  );

  const finishOrder: Array<{ field: string; match: TournamentMatchRecord; home: number; away: number }> = [
    { field: "f3", match: f3Live!, home: 2, away: 2 },
    { field: "f1", match: f1Live!, home: 3, away: 0 },
    { field: "f2", match: f2Live!, home: 0, away: 3 },
  ];
  let expectedCompleted = input.officialGames;
  for (const step of finishOrder) {
    const current = state.get(step.match.id)!;
    // A stale helper (read the version before its own interim update) loses.
    assert.deepEqual(
      applyHelperOp(
        state,
        {
          kind: "finish",
          helperField: step.field,
          matchId: step.match.id,
          expectedVersion: (current.rowVersion ?? 1) - 1,
          home: step.home,
          away: step.away,
        },
        finishAt,
      ),
      { ok: false, code: "conflict" },
      `stale finish on ${step.field} is rejected`,
    );
    assert.equal(state.get(step.match.id)!.status, "live", "rejected finish changes nothing");
    assert.equal(completedLeague(), expectedCompleted);

    const result = applyHelperOp(
      state,
      {
        kind: "finish",
        helperField: step.field,
        matchId: step.match.id,
        expectedVersion: current.rowVersion ?? 1,
        home: step.home,
        away: step.away,
      },
      finishAt,
    );
    assert.deepEqual(result, { ok: true, idempotent: false });
    expectedCompleted += 1;
    const done = state.get(step.match.id)!;
    assert.equal(done.status, "completed");
    assert.equal(done.homeScore, step.home, "official home score set");
    assert.equal(done.awayScore, step.away, "official away score set");
    assert.equal(done.liveHomeScore, null, "interim home cleared");
    assert.equal(done.liveAwayScore, null, "interim away cleared");
    assert.deepEqual(officialScoresOnly(done), { home: step.home, away: step.away });
    assert.equal(displayScoreForLiveCard(done, "completed"), `${step.home} : ${step.away}`);
    // Standings count only completed matches: exactly one more game per finish,
    // while the other helpers' still-live matches stay excluded.
    assert.equal(completedLeague(), expectedCompleted);
    assert.equal(playedTotal(), expectedCompleted * 2, "standings = completed matches only");

    // Idempotent re-finish (double tap / retry): no write, version unchanged.
    const versionBefore = done.rowVersion;
    assert.deepEqual(
      applyHelperOp(
        state,
        {
          kind: "finish",
          helperField: step.field,
          matchId: step.match.id,
          expectedVersion: 0,
          home: 9,
          away: 9,
        },
        finishAt,
      ),
      { ok: true, idempotent: true },
    );
    assert.equal(state.get(step.match.id)!.rowVersion, versionBefore);
    assert.equal(state.get(step.match.id)!.homeScore, step.home, "retry cannot overwrite official");
    // Completed matches are locked for further interim updates.
    assert.deepEqual(
      applyHelperOp(
        state,
        { kind: "score", helperField: step.field, matchId: step.match.id, home: 5, away: 5 },
        finishAt,
      ),
      { ok: false, code: "not-live" },
    );
  }

  const afterThree = [...state.values()];
  assert.equal(afterThree.filter((m) => m.status === "live").length, 0, "no live match left");
  assert.equal(completedLeague(), input.officialGames + 3);
  const hqAfter = buildControlHqModel({
    tournamentId: TOURNAMENT_ID,
    fields: fixture.fields,
    matches: afterThree,
    teamLabels: fixture.teamLabels,
    mode,
  });
  assert.equal(hqAfter.metrics.live, 0);
  assert.equal(hqAfter.metrics.completed, 18, "15 + 3 concurrently finished");
  assert.equal(hqAfter.metrics.scheduled, 34, "52 − 18 still scheduled");

  // Carry the three helpers through the rest of the league phase: every slot
  // all three go live, push interim scores and finish — in rotating order.
  const leagueSlots = Math.max(
    ...fixture.matches.filter((m) => m.phase === "group").map((m) => fixture.slotOf[m.id]!),
  );
  for (let slot = 6; slot <= leagueSlots; slot += 1) {
    const slotMatches = fixture.matches.filter((m) => fixture.slotOf[m.id] === slot);
    assert.equal(slotMatches.length, 3, `league slot ${slot} uses all three fields`);
    const fieldsInSlot = new Set(slotMatches.map((m) => m.fieldId));
    assert.equal(fieldsInSlot.size, 3, "one match per field per slot");
    for (const m of slotMatches) {
      state.set(m.id, {
        ...state.get(m.id)!,
        status: "live",
        actualStartedAt: at(slot),
        liveHomeScore: 0,
        liveAwayScore: 0,
        rowVersion: 2,
      });
    }
    const rotated = [...slotMatches.slice(slot % 3), ...slotMatches.slice(0, slot % 3)];
    for (const m of rotated) {
      const field = m.fieldId!;
      assert.equal(
        applyHelperOp(state, { kind: "score", helperField: field, matchId: m.id, home: 1, away: 0 }, at(slot, 8)).ok,
        true,
      );
    }
    let completedInSlot = 0;
    for (const m of [...rotated].reverse()) {
      const before = completedLeague();
      assert.equal(playedTotal(), before * 2);
      const live = state.get(m.id)!;
      assert.deepEqual(
        applyHelperOp(
          state,
          {
            kind: "finish",
            helperField: m.fieldId!,
            matchId: m.id,
            expectedVersion: live.rowVersion ?? 1,
            home: (slot + 1) % 4,
            away: slot % 3,
          },
          at(slot, DURATION_MINUTES),
        ),
        { ok: true, idempotent: false },
      );
      completedInSlot += 1;
      assert.equal(completedLeague(), before + 1);
      assert.equal(playedTotal(), (before + 1) * 2, "standings follow completed only");
    }
    assert.equal(completedInSlot, 3);
    assert(
      [...state.values()].filter((m) => fixture.slotOf[m.id] === slot).every(
        (m) => m.status === "completed" && m.liveHomeScore === null && m.liveAwayScore === null,
      ),
      `slot ${slot}: all three fields officially completed, interim cleared`,
    );
  }

  // End of league phase: all 36 league matches official, every team 4 games,
  // the 16 knockout matches (8 R16 … final) are still untouched placeholders.
  const finalState = [...state.values()];
  assert.equal(completedLeague(), 36, "league fully completed by the three helpers");
  const finalStandings = computeGroupStandings(memberIds, finalState);
  assert(finalStandings.every((row) => row.played === 4), "every team played exactly 4");
  assert.equal(finalStandings.reduce((s, r) => s + r.played, 0), 72);
  assert.equal(
    finalState.filter((m) => m.phase === "knockout" && m.status === "scheduled").length,
    16,
    "knockout untouched (8 R16 + 4 QF + 2 SF + 3rd + final)",
  );
  const hqEnd = buildControlHqModel({
    tournamentId: TOURNAMENT_ID,
    fields: fixture.fields,
    matches: finalState,
    teamLabels: fixture.teamLabels,
    mode,
  });
  assert.equal(hqEnd.metrics.completed, 36);
  assert.equal(hqEnd.metrics.scheduled, 16);
  assert.equal(hqEnd.metrics.live, 0);
  assert.equal(hqEnd.metrics.total, 52);

  // G3/L4 — full result reset → unplayed baseline fingerprint, then play again.
  const unplayedBaseline = unplayedResultFingerprint(
    fixture.matches.map((match) => ({
      ...match,
      status: "scheduled" as const,
      homeScore: null,
      awayScore: null,
      liveHomeScore: null,
      liveAwayScore: null,
      actualStartedAt: null,
      actualEndedAt: null,
      pausedAt: null,
    })),
  );
  const fullPlan = planFullTournamentResultReset(finalState);
  assert.ok(fullPlan.matchIds.length >= 36, "full reset covers completed league matches");
  assert.equal(fullPlan.clearKnockoutParticipantIds.length, 16);

  const afterReset = finalState.map((match) => {
    const clearKo = fullPlan.clearKnockoutParticipantIds.includes(match.id);
    return {
      ...match,
      status: "scheduled" as const,
      homeScore: null,
      awayScore: null,
      homePenalties: null,
      awayPenalties: null,
      liveHomeScore: null,
      liveAwayScore: null,
      actualStartedAt: null,
      actualEndedAt: null,
      pausedAt: null,
      pauseTotalSeconds: 0,
      homeApplicationId: clearKo ? null : match.homeApplicationId,
      awayApplicationId: clearKo ? null : match.awayApplicationId,
      homeExternalTeamId: clearKo ? null : match.homeExternalTeamId,
      awayExternalTeamId: clearKo ? null : match.awayExternalTeamId,
    };
  });
  assert.ok(afterReset.every(isMatchUnplayedForReset), "after full reset every match is unplayed");
  assert.equal(
    unplayedResultFingerprint(afterReset),
    unplayedBaseline,
    "full reset matches unplayed baseline fingerprint (IDs/schedule/seeds preserved)",
  );

  // Cascade contract on an explicit feeder → completed dependent (fixture KO
  // placeholders may not yet wire nextMatchId until fill/propagation).
  const feeder = afterReset.find((m) => m.phase === "knockout" && m.round === "semifinal")!;
  const dependentId = afterReset.find((m) => m.phase === "knockout" && m.round === "final")!.id;
  const withDep = afterReset.map((m) => {
    if (m.id === feeder.id) {
      return {
        ...m,
        status: "completed" as const,
        homeScore: 1,
        awayScore: 0,
        homeApplicationId: "t1",
        awayApplicationId: "t2",
        nextMatchId: dependentId,
      };
    }
    if (m.id === dependentId) {
      return {
        ...m,
        status: "completed" as const,
        homeScore: 2,
        awayScore: 1,
        homeApplicationId: "t1",
        awayApplicationId: "t3",
      };
    }
    return m;
  });
  const depPlan = planSingleMatchResultReset({ matchId: feeder.id, matches: withDep });
  assert.equal(depPlan.ok, false);
  if (!depPlan.ok) assert.equal(depPlan.code, "dependent_started");
  const depCascade = planSingleMatchResultReset({
    matchId: feeder.id,
    matches: withDep,
    cascadeConfirmed: true,
  });
  assert.equal(depCascade.ok, true);

  // Re-sim one league slot after reset (helpers can play through again).
  const replay = applyProgress(fixture, {
    completedBeforeSlot: 1,
    liveSlot: 1,
  });
  assert.equal(
    replay.filter((m) => m.status === "completed").length,
    3,
    "after reset baseline, helpers can complete the first slot again",
  );
}

// ---------------------------------------------------------------------------
// 2) Classic groups + knockout mini fixture
// ---------------------------------------------------------------------------

export function runClassicGroupsKnockoutMiniSimulation() {
  const tId = "sim-t-classic";
  const fields = makeFields(2).map((f) => ({ ...f, tournamentId: tId }));
  const labels: Record<string, string> = {
    a1: "A1", a2: "A2", a3: "A3", b1: "B1", b2: "B2", b3: "B3",
  };
  const mk = (
    id: string,
    slot: number,
    field: string,
    home: string | null,
    away: string | null,
    extra: Partial<TournamentMatchRecord> = {},
  ) =>
    baseMatch({
      id,
      tournamentId: tId,
      fieldId: field,
      homeApplicationId: home,
      awayApplicationId: away,
      scheduledAt: at(slot),
      sortOrder: slot * 10 + (field === "f1" ? 1 : 2),
      ...extra,
    });
  const matches: TournamentMatchRecord[] = [
    mk("ga-1", 0, "f1", "a1", "a2", { groupId: "ga" }),
    mk("gb-1", 0, "f2", "b1", "b2", { groupId: "gb" }),
    mk("ga-2", 1, "f1", "a1", "a3", { groupId: "ga" }),
    mk("gb-2", 1, "f2", "b1", "b3", { groupId: "gb" }),
    mk("ga-3", 2, "f1", "a2", "a3", { groupId: "ga" }),
    mk("gb-3", 2, "f2", "b2", "b3", { groupId: "gb" }),
    mk("sf-1", 3, "f1", null, null, { phase: "knockout", round: "semifinal" }),
    mk("sf-2", 3, "f2", null, null, { phase: "knockout", round: "semifinal" }),
    mk("final", 4, "f1", null, null, { phase: "knockout", round: "final" }),
  ];

  const mode = resolveTournamentMode({
    competitionFormat: "groups-knockout",
    groupCount: 2,
    ageGroup: "U15",
  });
  assert.equal(mode, "groups-knockout");
  const nav = tournamentNavigationModel({ mode, hasKnockout: true });
  assert.equal(nav.showTable, true);
  assert.equal(nav.showResults, true);

  const hq = buildControlHqModel({
    tournamentId: tId,
    fields,
    matches,
    teamLabels: labels,
    mode,
  });
  assert.equal(hq.metrics.total, 9);
  assert.equal(hq.metrics.fieldsConfigured, 2);
  assert.equal(hq.scoringEnabled, true);
  assert.equal(hq.fields.length, 2);

  // Round 1 live, interim 2:2 on A. `lateB` = minutes group B started late.
  const runningWith = (lateB: number) =>
    matches.map((m) => {
      if (m.id === "ga-1") {
        return { ...m, status: "live" as const, actualStartedAt: at(0), liveHomeScore: 2, liveAwayScore: 2 };
      }
      if (m.id === "gb-1") {
        return { ...m, status: "live" as const, actualStartedAt: at(0, lateB), liveHomeScore: 0, liveAwayScore: 1 };
      }
      return m;
    });

  // Scenario A: 2 min late stays inside the 3 min plan gap → no conflict.
  const now = at(0, 6);
  const running = runningWith(2);
  const issues = detectConflicts({
    matches: running.map(matchRecordToConflictInput),
    fields,
    nowIso: now,
  });
  assert.equal(
    issues.filter((i) => i.severity === "critical").length,
    0,
    "healthy classic mini fixture has no critical conflicts",
  );
  const predictionsA = buildTimePredictionModel(running.map(matchRecordToTimeInput), { now });
  assert.equal(
    predictionsA.summary.delayedScheduledCount,
    0,
    "2 min late start is absorbed by the plan gap (no scheduled match is delayed)",
  );
  assert.deepEqual(proposePredictedScheduleShifts(predictionsA), []);

  // Scenario B: 5 min late overruns into the next slot of the same teams on
  // field 2 → detected, only field 2 is affected and proposals are
  // scheduled-only.
  const lateRunning = runningWith(5);
  const predictions = buildTimePredictionModel(lateRunning.map(matchRecordToTimeInput), { now });
  const byId = new Map(predictions.matches.map((p) => [p.matchId, p]));
  assert.equal(byId.get("ga-2")!.delayMinutes, 0, "field 1 on time");
  assert(byId.get("gb-2")!.delayMinutes >= 1, "field 2 delayed by late start");
  const shifts = proposePredictedScheduleShifts(predictions);
  assert(shifts.length >= 1);
  assert(
    shifts.every((s) => s.fieldId === "f2"),
    "no proposal on the on-time field",
  );
  const lateIssues = detectConflicts({
    matches: lateRunning.map(matchRecordToConflictInput),
    fields,
    nowIso: now,
  });
  assert(
    lateIssues.some((i) => i.kind === "field_overlap" && i.fieldId === "f2"),
    "late live match overlapping the next slot is flagged",
  );
  assert(!lateIssues.some((i) => i.fieldId === "f1" && i.severity === "critical"));
  const predictedById = new Map(shifts.map((s) => [s.matchId, s.toPredictedKickoffAt]));
  const confirmed = lateRunning.map((m) =>
    predictedById.has(m.id) ? { ...m, predictedKickoffAt: predictedById.get(m.id)! } : m,
  );
  const confirmedIssues = detectConflicts({
    matches: confirmed.map(matchRecordToConflictInput),
    fields,
    nowIso: now,
  });
  assert.equal(
    confirmedIssues.filter((i) => i.severity === "critical").length,
    0,
    "confirmed predictions clear the critical conflicts",
  );

  // Standings stay official-only while live; after finishing group A match 1.
  const standingsLive = computeGroupStandings(["a1", "a2", "a3"], running);
  assert(standingsLive.every((r) => r.played === 0 && r.points === 0), "interim never scores");
  const finished = running.map((m) =>
    m.id === "ga-1"
      ? { ...m, status: "completed" as const, homeScore: 2, awayScore: 1, liveHomeScore: null, liveAwayScore: null }
      : m,
  );
  const standingsDone = computeGroupStandings(["a1", "a2", "a3"], finished);
  const a1 = standingsDone.find((r) => r.applicationId === "a1")!;
  assert.equal(a1.points, 3);
  assert.equal(a1.played, 1);
  assert.equal(standingsDone.find((r) => r.applicationId === "a3")!.played, 0);
  assert.equal(displayScoreForLiveCard(finished.find((m) => m.id === "ga-1")!, "completed"), "2 : 1");
}

// ---------------------------------------------------------------------------
// 3) Bambini (no scoring) fixture
// ---------------------------------------------------------------------------

export function runBambiniSimulation() {
  const tId = "sim-t-bambini";
  const fields = makeFields(2).map((f) => ({ ...f, tournamentId: tId }));
  const labels: Record<string, string> = {};
  const matches: TournamentMatchRecord[] = [];
  const pairings: Array<[string, string]> = [
    ["k1", "k2"], ["k3", "k4"], ["k5", "k6"], ["k1", "k3"], ["k2", "k5"], ["k4", "k6"],
  ];
  for (let i = 1; i <= 6; i += 1) labels[`k${i}`] = `Kinder ${i}`;
  pairings.forEach(([home, away], index) => {
    const slot = Math.floor(index / 2);
    matches.push(
      baseMatch({
        id: `b-${index}`,
        tournamentId: tId,
        fieldId: index % 2 === 0 ? "f1" : "f2",
        homeApplicationId: home,
        awayApplicationId: away,
        scheduledAt: at(slot),
        phase: "group",
        sortOrder: index + 1,
      }),
    );
  });

  assert.equal(
    isBambiniWithoutScoring({ ageGroup: "Bambini", playFormat: null }),
    true,
  );
  assert.equal(
    isBambiniWithoutScoring({ ageGroup: "U13", playFormat: "Funino ohne Wertung" }),
    true,
  );
  assert.equal(isBambiniWithoutScoring({ ageGroup: "U13", playFormat: "7 gegen 7" }), false);
  const mode = resolveTournamentMode({
    competitionFormat: "groups-knockout",
    groupCount: 2,
    ageGroup: "Bambini",
  });
  assert.equal(mode, "bambini-no-scoring");
  assert.equal(
    resolveTournamentMode({
      competitionFormat: "champions-league",
      groupCount: 0,
      ageGroup: "Bambini",
    }),
    "champions-league",
    "an explicit CL tournament is never reduced to a Bambini festival",
  );
  const nav = tournamentNavigationModel({ mode });
  assert.equal(nav.showTable, false, "no tables for Bambini");
  assert.equal(nav.showKnockout, false, "no knockout for Bambini");
  assert.equal(nav.showResults, false, "no result entry for Bambini");
  assert.equal(nav.showSchedule, true);
  assert.equal(nav.showLive, true);

  const now = at(0, 2);
  const running = matches.map((m) =>
    m.id === "b-0" || m.id === "b-1"
      ? { ...m, status: "live" as const, actualStartedAt: at(0) }
      : m,
  );
  const hq = buildControlHqModel({
    tournamentId: tId,
    fields,
    matches: running,
    teamLabels: labels,
    mode,
  });
  assert.equal(hq.scoringEnabled, false, "HQ reports scoring disabled");
  assert.equal(hq.metrics.live, 2);
  assert(
    hq.fields.every(
      (f) =>
        (f.current === null || f.current.officialScore === null) &&
        f.recentCompleted.every((r) => r.officialScore === null),
    ),
    "no scores anywhere in the Bambini HQ model",
  );
  // Time management remains available (schedule/time only).
  const predictions = buildTimePredictionModel(running.map(matchRecordToTimeInput), { now });
  assert.equal(predictions.summary.liveCount, 2);
  assert.equal(predictions.summary.maxDelayMinutes, 0);
  const issues = detectConflicts({
    matches: running.map(matchRecordToConflictInput),
    fields,
    nowIso: now,
  });
  assert.equal(issues.filter((i) => i.severity === "critical").length, 0);
  // Live card: no interim data exists, so no score is ever displayed.
  const live = running.find((m) => m.id === "b-0")!;
  assert.equal(displayScoreForLiveCard(live, "live"), "–");
  assert.equal(isInterimScoreShown(live, "live"), false);

  // Server-side scoring guard (source level): authoritative, before the RPC,
  // fail-closed when the tournament cannot be resolved.
  const actions = read("src/lib/db/helper-live-actions.ts");
  const guardIndex = actions.indexOf("helperTournamentScoringEnabled(helper.context.tournamentId)");
  const rpcIndex = actions.indexOf('rpc("helper_set_live_score"');
  assert(guardIndex > 0 && rpcIndex > 0, "bambini guard and scoring RPC exist");
  assert(guardIndex < rpcIndex, "bambini guard runs before the scoring RPC");
  assert(actions.includes('fail("bambini"'), "scoring rejected with bambini code");
  const queries = read("src/lib/db/helper-field-queries.ts");
  const enabledSource = queries.slice(
    queries.indexOf("export async function helperTournamentScoringEnabled"),
  );
  assert(
    enabledSource.includes("scoringEnabledFromTournamentRow") ||
      enabledSource.includes("tournamentScoringEnabled("),
    "reuses the shared rule",
  );
  const navSource = read("src/lib/schedule/tournament-navigation.ts");
  assert(navSource.includes("isBambiniWithoutScoring("), "shared Bambini rule exists");
  assert(
    navSource.includes('competitionFormat === "bambini"') &&
      navSource.includes("tournamentScoringEnabled"),
    "explicit Bambini format feeds the shared scoring gate",
  );
  assert(
    /if \(error \|\| !data\) \{\s*return false;\s*\}/.test(enabledSource) ||
      (/if \(!admin\) \{\s*return false;\s*\}/.test(enabledSource) &&
        /if \(!data\) \{\s*return false;\s*\}/.test(enabledSource)),
    "scoring guard fails closed",
  );
}

// ---------------------------------------------------------------------------
// 4) Concurrency contract (source-level SQL, no PostgreSQL required)
// ---------------------------------------------------------------------------

function sqlFunctionBody(sql: string, name: string): string {
  const start = sql.search(
    new RegExp(`CREATE OR REPLACE FUNCTION public\\.${name}\\(`, "i"),
  );
  assert(start >= 0, `SQL function ${name} exists`);
  const rest = sql.slice(start + 1);
  const next = rest.search(/\nCREATE OR REPLACE FUNCTION /i);
  return next < 0 ? rest : rest.slice(0, next);
}

function assertFinishContract(body: string, label: string) {
  const lock = body.search(/FROM public\.tournament_matches[\s\S]*?FOR UPDATE/i);
  assert(lock >= 0, `${label}: row is locked FOR UPDATE`);

  const idem = body.search(/IF v_match\.status = 'completed'/i);
  assert(idem >= 0, `${label}: has idempotent completed path`);
  const idemBlock = body.slice(idem, idem + 400);
  assert(/'idempotent',\s*true/i.test(idemBlock), `${label}: completed returns idempotent=true`);
  assert(/RETURN jsonb_build_object/i.test(idemBlock), `${label}: completed path returns without writing`);
  assert(!/UPDATE public\.tournament_matches/i.test(idemBlock), `${label}: idempotent path writes nothing`);

  const versionCheck = body.search(
    /IF v_match\.row_version IS DISTINCT FROM p_expected_row_version THEN/i,
  );
  assert(versionCheck >= 0, `${label}: compares expected row_version`);
  assert(
    /Row version conflict'\s*USING ERRCODE = '40001'/i.test(body.slice(versionCheck, versionCheck + 200)),
    `${label}: stale version raises 40001`,
  );
  assert(lock < idem && idem < versionCheck, `${label}: lock → idempotent → version check order`);

  const update = body.search(/UPDATE public\.tournament_matches/i);
  assert(update > versionCheck, `${label}: UPDATE only after the version check`);
  const updateBlock = body.slice(update);
  assert(/status = 'completed'/i.test(updateBlock), `${label}: sets completed`);
  assert(/row_version = row_version \+ 1/i.test(updateBlock), `${label}: bumps row_version`);
  assert(
    /WHERE id = v_match\.id\s+AND row_version = p_expected_row_version/i.test(updateBlock),
    `${label}: guarded UPDATE (compare-and-swap on row_version)`,
  );
  assert(
    /IF NOT FOUND THEN\s+RAISE EXCEPTION 'Row version conflict' USING ERRCODE = '40001'/i.test(updateBlock),
    `${label}: lost race after the guard raises 40001`,
  );
  assert(
    /live_home_score = NULL/i.test(updateBlock) && /live_away_score = NULL/i.test(updateBlock),
    `${label}: interim scores cleared at finish`,
  );
}

export function runFinishConcurrencyContractChecks() {
  const liveMigration = read(
    "supabase/migrations/20261206120000_release_7_1_match_live_control.sql",
  );
  const helperMigration = read(
    "supabase/migrations/20261206121000_release_7_1_helper_tokens.sql",
  );
  const fieldLockMigration = read(
    "supabase/migrations/20261206125000_release_7_1_field_lock_empty.sql",
  );
  assert(
    /FROM public\.tournament_fields[\s\S]*FOR UPDATE/i.test(fieldLockMigration) &&
      fieldLockMigration.includes("assert_field_has_no_other_live_match"),
    "empty-field lock serializes via tournament_fields FOR UPDATE",
  );

  const admin = sqlFunctionBody(liveMigration, "finish_live_match_result");
  assertFinishContract(admin, "finish_live_match_result");
  assert(
    /has_rbac_permission\('results\.manage'\)/.test(admin) &&
      /has_rbac_permission\('schedule\.manage'\)/.test(admin),
    "finish_live_match_result: RBAC gate",
  );
  assert(
    /GRANT EXECUTE ON FUNCTION public\.finish_live_match_result\([^)]*\) TO authenticated/.test(liveMigration) &&
      !/finish_live_match_result[^;]*TO (anon|PUBLIC)/i.test(liveMigration),
    "finish_live_match_result: authenticated only",
  );

  const helper = sqlFunctionBody(helperMigration, "helper_finish_match");
  assertFinishContract(helper, "helper_finish_match");
  assert(
    /Field scope violation/.test(helper),
    "helper_finish_match: field scope enforced before finishing",
  );
  const scope = helper.search(/Field scope violation/);
  const idem = helper.search(/IF v_match\.status = 'completed'/i);
  assert(scope < idem, "helper_finish_match: scope check precedes the idempotent path (no cross-field probing)");
  assert(
    /assert_tournament_editable_for_control/.test(helper),
    "helper_finish_match: completed-tournament lock",
  );
  assert(/helper_finish_match/.test(helper) && /tournament_control_audit/.test(helper), "helper_finish_match: audit row");

  // Companion live mutations: completed matches are locked, stale versions lose.
  const setScore = sqlFunctionBody(helperMigration, "helper_set_live_score");
  assert(/IF v_match\.status <> 'live' THEN/i.test(setScore), "helper_set_live_score: completed matches locked");
  assert(/Row version conflict'\s*USING ERRCODE = '40001'/i.test(setScore), "helper_set_live_score: version conflict");
  assert(/AND row_version = p_expected_row_version/i.test(setScore), "helper_set_live_score: guarded UPDATE");
  assert(
    !/home_score\s*=/i.test(setScore.replace(/live_home_score\s*=/gi, "")),
    "helper_set_live_score never writes official scores",
  );

  // Revocation is one-way: nothing re-activates a token/session (reopen
  // cannot resurrect a revoked helper link), and every read path rejects it.
  assert(
    !/revoked_at\s*=\s*(NULL|null)\b/.test(helperMigration) &&
      !/SET[^;]*revoked_at\s*=\s*NULL/i.test(helperMigration),
    "revoked_at is never cleared",
  );
  for (const fn of ["exchange_tournament_helper_token", "resolve_helper_session"]) {
    assert(
      /revoked_at IS NOT NULL/i.test(sqlFunctionBody(helperMigration, fn)),
      `${fn}: rejects revoked tokens/sessions`,
    );
  }

  // Application layer maps 40001 → conflict (no silent retry/overwrite).
  const actions = read("src/lib/db/helper-live-actions.ts");
  assert(
    /error\.code === "40001" \|\| message\.includes\("Row version conflict"\)/.test(actions),
    "app maps 40001 to a conflict result",
  );
  assert(actions.includes('return fail("conflict", CONFLICT_ERROR)'), "conflict surfaces to the UI");
}

export function runRelease71ClSimChecks() {
  runCl18ThreeFieldSimulation();
  runClassicGroupsKnockoutMiniSimulation();
  runBambiniSimulation();
  runFinishConcurrencyContractChecks();
}

/**
 * Deterministic mid-tournament snapshot of the CL 18-team / 3-field fixture
 * (slots 0-4 completed, slot 5 live; field 1 started 10 min late and paused
 * 5 min). Used by the Phase F screenshot harness with the real components.
 */
export function buildCl18MidTournamentSnapshot() {
  const fixture = buildCl18Fixture();
  const matches = applyProgress(fixture, {
    completedBeforeSlot: 5,
    liveSlot: 5,
    lateStartMinutes: { f1: 10 },
    pauseSecondsByField: { f1: 300 },
  });
  return {
    tournamentId: TOURNAMENT_ID,
    fields: fixture.fields,
    matches,
    teamLabels: fixture.teamLabels,
    nowIso: at(5, 11),
  };
}
