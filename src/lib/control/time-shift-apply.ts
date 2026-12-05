/**
 * Release 7.1C — pure validation/planning for "apply predicted shifts".
 *
 * No I/O. The server action (control-time-actions.ts) loads fresh matches,
 * calls this planner and only then writes. Rules:
 * - default mode `predict-only`: writes predicted_kickoff_at ONLY; the original
 *   scheduled_at (the plan) stays untouched.
 * - `confirm-reschedule` is the only mode that may change scheduled_at, and
 *   only on matches that are still `scheduled`.
 * - live / completed / cancelled matches are rejected, never skipped silently.
 * - optimistic row_version per match; any mismatch rejects the whole request.
 */

import {
  buildTimePredictionModel,
  proposePredictedScheduleShifts,
  type TimeMatchInput,
} from "@/lib/control/time-predictions";

export type ScheduleShiftMode = "predict-only" | "confirm-reschedule";

export const SCHEDULE_SHIFT_MODES: readonly ScheduleShiftMode[] = [
  "predict-only",
  "confirm-reschedule",
];

export const MAX_SHIFT_MATCHES = 200;

export type PlannedShiftUpdate = {
  matchId: string;
  expectedVersion: number;
  fromScheduledAt: string | null;
  /** New predicted_kickoff_at (predict-only) or new scheduled_at (confirm-reschedule). */
  toKickoffAt: string | null;
  /** True only for confirm-reschedule. */
  rewritesSchedule: boolean;
};

export type PlanShiftFailureCode = "invalid" | "conflict" | "not-scheduled";

export type PlanShiftResult =
  | {
      ok: true;
      mode: ScheduleShiftMode;
      updates: PlannedShiftUpdate[];
      skipped: Array<{ matchId: string; reason: "no-change" }>;
    }
  | { ok: false; code: PlanShiftFailureCode; error: string };

export type PlanShiftInput = {
  matches: readonly TimeMatchInput[];
  matchIds: readonly string[];
  expectedVersions: Record<string, number>;
  mode?: ScheduleShiftMode | null;
  nowIso: string;
};

export function isScheduleShiftMode(value: unknown): value is ScheduleShiftMode {
  return (
    typeof value === "string" &&
    (SCHEDULE_SHIFT_MODES as readonly string[]).includes(value)
  );
}

function fail(code: PlanShiftFailureCode, error: string): PlanShiftResult {
  return { ok: false, code, error };
}

export function planPredictedScheduleShifts(
  input: PlanShiftInput,
): PlanShiftResult {
  const mode: ScheduleShiftMode = input.mode ?? "predict-only";
  if (!isScheduleShiftMode(mode)) {
    return fail("invalid", "Ungültiger Modus.");
  }

  const ids = [...new Set(input.matchIds)];
  if (ids.length === 0) {
    return fail("invalid", "Bitte mindestens ein Spiel auswählen.");
  }
  if (ids.length > MAX_SHIFT_MATCHES) {
    return fail("invalid", "Zu viele Spiele ausgewählt.");
  }

  const byId = new Map(input.matches.map((match) => [match.id, match]));

  for (const id of ids) {
    const match = byId.get(id);
    if (!match) {
      return fail("invalid", "Ein Spiel gehört nicht zu diesem Turnier.");
    }
    if (match.status !== "scheduled") {
      return fail(
        "not-scheduled",
        "Laufende oder beendete Spiele werden nie verschoben. Bitte nur geplante Spiele auswählen.",
      );
    }
    const expected = input.expectedVersions[id];
    if (typeof expected !== "number" || !Number.isInteger(expected) || expected < 1) {
      return fail("invalid", "Versionsangabe fehlt oder ist ungültig.");
    }
    if (expected !== (match.rowVersion ?? 1)) {
      return fail(
        "conflict",
        "Ein Spiel wurde zwischenzeitlich geändert. Bitte die Ansicht aktualisieren und erneut versuchen.",
      );
    }
  }

  const model = buildTimePredictionModel(input.matches, { now: input.nowIso });
  const proposals = new Map(
    proposePredictedScheduleShifts(model).map((p) => [p.matchId, p]),
  );

  const updates: PlannedShiftUpdate[] = [];
  const skipped: Array<{ matchId: string; reason: "no-change" }> = [];

  for (const id of ids) {
    const match = byId.get(id)!;
    const proposal = proposals.get(id);
    const expectedVersion = input.expectedVersions[id] as number;

    if (!proposal) {
      // Prediction equals plan. In predict-only mode a stale stored prediction
      // is cleared so UI/live views do not show an outdated forecast.
      if (mode === "predict-only" && match.predictedKickoffAt) {
        updates.push({
          matchId: id,
          expectedVersion,
          fromScheduledAt: match.scheduledAt,
          toKickoffAt: null,
          rewritesSchedule: false,
        });
      } else {
        skipped.push({ matchId: id, reason: "no-change" });
      }
      continue;
    }

    updates.push({
      matchId: id,
      expectedVersion,
      fromScheduledAt: proposal.fromScheduledAt,
      toKickoffAt: proposal.toPredictedKickoffAt,
      rewritesSchedule: mode === "confirm-reschedule",
    });
  }

  return { ok: true, mode, updates, skipped };
}
