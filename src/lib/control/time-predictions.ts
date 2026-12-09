/**
 * Release 7.1C — pure time prediction engine for Smart Tournament Control.
 *
 * Hard guarantees (covered by time-predictions-checks.ts):
 * - `scheduledAt` is the immutable PLAN. This module never returns a changed
 *   plan; predictions are separate values (`predictedKickoff`, `predictedEnd`).
 * - Matches with status `live` or `completed` are never moved: their start/end
 *   come from the recorded actuals and they are never part of a shift proposal.
 * - Knock-on: a delay on a field pushes the later `scheduled` matches of that
 *   SAME field (never other fields). Gaps in the plan are preserved because a
 *   scheduled match only moves when the field is still busy at its planned slot.
 * - Wall-clock alone never invents delay: a past-due `scheduled` match keeps its
 *   planned kickoff until the same field has live/completed activity (freeAt) or
 *   an explicit field/match delay override. Public surfaces must not show
 *   "Prognose ≈ now" before the tournament has actually started.
 * - No I/O, no clock access: `now` is always an explicit input.
 */

import { formatBerlinClock, isoToBerlinParts } from "@/lib/schedule/datetime";
import type { MatchStatus, TournamentMatchRecord } from "@/types/schedule";

const MINUTE_MS = 60_000;

export type TimeMatchStatus = MatchStatus;

export type TimeMatchInput = {
  id: string;
  /** Immutable plan. */
  scheduledAt: string | null;
  durationMinutes: number;
  status: TimeMatchStatus;
  actualStartedAt?: string | null;
  actualEndedAt?: string | null;
  pausedAt?: string | null;
  pauseTotalSeconds?: number | null;
  fieldId: string | null;
  /** Currently stored prediction (informational; the engine recomputes). */
  predictedKickoffAt?: string | null;
  sortOrder?: number | null;
  rowVersion?: number | null;
};

export type TimePredictionOptions = {
  /** Current time as ISO string (server timestamp). */
  now: string;
  /** Extra minutes added to the planned kickoff of every scheduled match on a field. */
  fieldDelayOverrides?: Record<string, number>;
  /** Extra minutes added to the planned kickoff of one scheduled match. */
  matchDelayOverrides?: Record<string, number>;
};

export type MatchTimePrediction = {
  matchId: string;
  fieldId: string | null;
  status: TimeMatchStatus;
  /** Original plan, passed through unchanged. */
  plannedKickoff: string | null;
  plannedEnd: string | null;
  predictedKickoff: string | null;
  predictedEnd: string | null;
  actualStart: string | null;
  actualEnd: string | null;
  /** predictedKickoff - plannedKickoff in whole minutes (0 when unknown). */
  delayMinutes: number;
  storedPredictedKickoffAt: string | null;
  rowVersion: number;
};

export type FieldTimePrediction = {
  fieldId: string | null;
  /** Largest current delay among live/scheduled matches on this field. */
  delayMinutes: number;
  nextMatchId: string | null;
  nextPlannedKickoff: string | null;
  nextPredictedKickoff: string | null;
  predictedFieldEnd: string | null;
};

export type TimePredictionSummary = {
  plannedTournamentEnd: string | null;
  predictedTournamentEnd: string | null;
  /** predictedTournamentEnd - plannedTournamentEnd in minutes. */
  tournamentDelayMinutes: number;
  maxDelayMinutes: number;
  liveCount: number;
  scheduledCount: number;
  completedCount: number;
  delayedScheduledCount: number;
};

export type TimePredictionModel = {
  now: string;
  matches: MatchTimePrediction[];
  fields: FieldTimePrediction[];
  summary: TimePredictionSummary;
};

export type PredictedScheduleShiftProposal = {
  matchId: string;
  fieldId: string | null;
  fromScheduledAt: string;
  toPredictedKickoffAt: string;
  delayMinutes: number;
  /** Currently stored predicted_kickoff_at (for UI diff only). */
  currentPredictedKickoffAt: string | null;
  rowVersion: number;
};

/** Map a schedule match record to the engine input (no behaviour change). */
export function matchRecordToTimeInput(
  match: TournamentMatchRecord,
): TimeMatchInput {
  return {
    id: match.id,
    scheduledAt: match.scheduledAt ?? null,
    durationMinutes: match.durationMinutes,
    status: match.status,
    actualStartedAt: match.actualStartedAt ?? null,
    actualEndedAt: match.actualEndedAt ?? null,
    pausedAt: match.pausedAt ?? null,
    pauseTotalSeconds: match.pauseTotalSeconds ?? 0,
    fieldId: match.fieldId ?? null,
    predictedKickoffAt: match.predictedKickoffAt ?? null,
    sortOrder: match.sortOrder,
    rowVersion: match.rowVersion ?? 1,
  };
}

function parseMs(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

function toIso(ms: number | null): string | null {
  return ms == null ? null : new Date(ms).toISOString();
}

function safeDurationMs(minutes: number): number {
  return Math.max(0, Number.isFinite(minutes) ? minutes : 0) * MINUTE_MS;
}

function ceilToMinute(ms: number): number {
  return Math.ceil(ms / MINUTE_MS) * MINUTE_MS;
}

function diffMinutes(laterMs: number | null, earlierMs: number | null): number {
  if (laterMs == null || earlierMs == null) return 0;
  const value = Math.round((laterMs - earlierMs) / MINUTE_MS);
  return Object.is(value, -0) ? 0 : value;
}

function plannedOrder(a: TimeMatchInput, b: TimeMatchInput) {
  const aMs = parseMs(a.scheduledAt);
  const bMs = parseMs(b.scheduledAt);
  if (aMs != null && bMs != null && aMs !== bMs) return aMs - bMs;
  if (aMs != null && bMs == null) return -1;
  if (aMs == null && bMs != null) return 1;
  return (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.id.localeCompare(b.id);
}

/** End of a running match: start + duration + pauses (open pause included). */
function liveEndMs(match: TimeMatchInput, startMs: number, nowMs: number): number {
  const pausedSoFarMs = Math.max(0, match.pauseTotalSeconds ?? 0) * 1000;
  const openPauseMs = (() => {
    const pausedAtMs = parseMs(match.pausedAt);
    return pausedAtMs != null ? Math.max(0, nowMs - pausedAtMs) : 0;
  })();
  const computed =
    startMs + safeDurationMs(match.durationMinutes) + pausedSoFarMs + openPauseMs;
  // A live match has not ended yet: never predict an end in the past.
  return Math.max(computed, nowMs);
}

/**
 * Build the full per-match / per-field / tournament prediction model.
 * Input matches are not mutated; `scheduledAt` is only ever echoed back.
 */
export function buildTimePredictionModel(
  matches: readonly TimeMatchInput[],
  options: TimePredictionOptions,
): TimePredictionModel {
  const nowMs = parseMs(options.now) ?? 0;
  const fieldOverrides = options.fieldDelayOverrides ?? {};
  const matchOverrides = options.matchDelayOverrides ?? {};

  const results = new Map<string, MatchTimePrediction>();

  const base = (match: TimeMatchInput): MatchTimePrediction => {
    const plannedMs = parseMs(match.scheduledAt);
    return {
      matchId: match.id,
      fieldId: match.fieldId,
      status: match.status,
      plannedKickoff: match.scheduledAt,
      plannedEnd: toIso(
        plannedMs == null ? null : plannedMs + safeDurationMs(match.durationMinutes),
      ),
      predictedKickoff: match.scheduledAt,
      predictedEnd: toIso(
        plannedMs == null ? null : plannedMs + safeDurationMs(match.durationMinutes),
      ),
      actualStart: match.actualStartedAt ?? null,
      actualEnd: match.actualEndedAt ?? null,
      delayMinutes: 0,
      storedPredictedKickoffAt: match.predictedKickoffAt ?? null,
      rowVersion: match.rowVersion ?? 1,
    };
  };

  // Group by field; unassigned matches never knock on (no shared resource).
  const byField = new Map<string, TimeMatchInput[]>();
  const unassigned: TimeMatchInput[] = [];
  for (const match of matches) {
    if (match.fieldId == null) {
      unassigned.push(match);
      continue;
    }
    const list = byField.get(match.fieldId) ?? [];
    list.push(match);
    byField.set(match.fieldId, list);
  }

  const processSequence = (sequence: TimeMatchInput[], chain: boolean) => {
    let freeAtMs: number | null = null;

    for (const match of [...sequence].sort(plannedOrder)) {
      const result = base(match);
      const plannedMs = parseMs(match.scheduledAt);
      const durationMs = safeDurationMs(match.durationMinutes);

      if (match.status === "cancelled") {
        // Cancelled matches occupy nothing and are excluded from tournament end.
        result.predictedKickoff = match.scheduledAt;
        result.predictedEnd = null;
        result.plannedEnd = null;
        results.set(match.id, result);
        continue;
      }

      if (match.status === "completed") {
        const startMs = parseMs(match.actualStartedAt) ?? plannedMs;
        const endMs =
          parseMs(match.actualEndedAt) ??
          (startMs == null ? null : startMs + durationMs);
        result.predictedKickoff = toIso(startMs);
        result.predictedEnd = toIso(endMs);
        result.delayMinutes = diffMinutes(startMs, plannedMs);
        if (chain && endMs != null) {
          freeAtMs = freeAtMs == null ? endMs : Math.max(freeAtMs, endMs);
        }
        results.set(match.id, result);
        continue;
      }

      if (match.status === "live") {
        const startMs = parseMs(match.actualStartedAt) ?? plannedMs ?? nowMs;
        const endMs = liveEndMs(match, startMs, nowMs);
        result.predictedKickoff = toIso(startMs);
        result.predictedEnd = toIso(endMs);
        // Overrun of a live match counts as delay of its slot end.
        result.delayMinutes = diffMinutes(startMs, plannedMs);
        if (chain) {
          freeAtMs = freeAtMs == null ? endMs : Math.max(freeAtMs, endMs);
        }
        results.set(match.id, result);
        continue;
      }

      // scheduled
      if (plannedMs == null) {
        result.predictedKickoff = null;
        result.predictedEnd = null;
        results.set(match.id, result);
        continue;
      }

      const extraMinutes =
        (match.fieldId ? (fieldOverrides[match.fieldId] ?? 0) : 0) +
        (matchOverrides[match.id] ?? 0);
      // Planned kickoff (+ explicit overrides) is the baseline. Wall-clock `now`
      // only clamps when this field already has knock-on delay from live/completed
      // play — never invent a pre-start "Prognose" solely because plan < now.
      const plannedWithExtras = plannedMs + extraMinutes * MINUTE_MS;
      const candidates: number[] = [plannedWithExtras];
      if (chain && freeAtMs != null) {
        candidates.push(nowMs, freeAtMs);
      }
      let predictedMs = Math.max(...candidates);
      if (predictedMs > plannedMs) {
        predictedMs = ceilToMinute(predictedMs);
      }
      const predictedEndMs = predictedMs + durationMs;

      result.predictedKickoff = toIso(predictedMs);
      result.predictedEnd = toIso(predictedEndMs);
      result.delayMinutes = diffMinutes(predictedMs, plannedMs);
      if (chain) {
        freeAtMs = predictedEndMs;
      }
      results.set(match.id, result);
    }
  };

  for (const sequence of byField.values()) {
    processSequence(sequence, true);
  }
  for (const match of unassigned) {
    processSequence([match], false);
  }

  const ordered = matches.map((match) => results.get(match.id)!);

  // Per-field aggregation.
  const fieldIds = [...byField.keys()];
  const fieldSummaries: FieldTimePrediction[] = fieldIds.map((fieldId) =>
    summarizeField(fieldId, ordered.filter((m) => m.fieldId === fieldId)),
  );
  if (unassigned.length > 0) {
    fieldSummaries.push(
      summarizeField(
        null,
        ordered.filter((m) => m.fieldId == null),
      ),
    );
  }

  const active = ordered.filter((m) => m.status !== "cancelled");
  const plannedEndMax = maxIso(active.map((m) => m.plannedEnd));
  const predictedEndMax = maxIso(active.map((m) => m.predictedEnd));

  const summary: TimePredictionSummary = {
    plannedTournamentEnd: plannedEndMax,
    predictedTournamentEnd: predictedEndMax,
    tournamentDelayMinutes: diffMinutes(
      parseMs(predictedEndMax),
      parseMs(plannedEndMax),
    ),
    maxDelayMinutes: active.reduce(
      (max, m) =>
        m.status === "completed" ? max : Math.max(max, m.delayMinutes),
      0,
    ),
    liveCount: ordered.filter((m) => m.status === "live").length,
    scheduledCount: ordered.filter((m) => m.status === "scheduled").length,
    completedCount: ordered.filter((m) => m.status === "completed").length,
    delayedScheduledCount: ordered.filter(
      (m) => m.status === "scheduled" && m.delayMinutes !== 0,
    ).length,
  };

  return {
    now: new Date(nowMs).toISOString(),
    matches: ordered,
    fields: fieldSummaries,
    summary,
  };
}

function maxIso(values: Array<string | null>): string | null {
  let best: number | null = null;
  for (const value of values) {
    const ms = parseMs(value);
    if (ms != null && (best == null || ms > best)) best = ms;
  }
  return toIso(best);
}

function summarizeField(
  fieldId: string | null,
  predictions: MatchTimePrediction[],
): FieldTimePrediction {
  const open = predictions.filter(
    (m) => m.status === "scheduled" || m.status === "live",
  );
  const nextScheduled = predictions
    .filter((m) => m.status === "scheduled" && m.predictedKickoff)
    .sort(
      (a, b) =>
        (parseMs(a.predictedKickoff) ?? 0) - (parseMs(b.predictedKickoff) ?? 0),
    )[0];

  return {
    fieldId,
    delayMinutes: open.reduce((max, m) => Math.max(max, m.delayMinutes), 0),
    nextMatchId: nextScheduled?.matchId ?? null,
    nextPlannedKickoff: nextScheduled?.plannedKickoff ?? null,
    nextPredictedKickoff: nextScheduled?.predictedKickoff ?? null,
    predictedFieldEnd: maxIso(
      predictions.filter((m) => m.status !== "cancelled").map((m) => m.predictedEnd),
    ),
  };
}

/**
 * Proposals for the admin confirm step. ONLY `scheduled` matches whose
 * predicted kickoff differs from the plan. Live/completed/cancelled matches are
 * never proposed, regardless of their delay.
 */
export function proposePredictedScheduleShifts(
  model: TimePredictionModel,
): PredictedScheduleShiftProposal[] {
  return model.matches
    .filter(
      (match) =>
        match.status === "scheduled" &&
        match.plannedKickoff != null &&
        match.predictedKickoff != null &&
        match.delayMinutes !== 0,
    )
    .map((match) => ({
      matchId: match.matchId,
      fieldId: match.fieldId,
      fromScheduledAt: match.plannedKickoff as string,
      toPredictedKickoffAt: match.predictedKickoff as string,
      delayMinutes: match.delayMinutes,
      currentPredictedKickoffAt: match.storedPredictedKickoffAt,
      rowVersion: match.rowVersion,
    }));
}

// ---------------------------------------------------------------------------
// Europe/Berlin display helpers (reuse schedule datetime utils)
// ---------------------------------------------------------------------------

/** "14:30 Uhr" or "—". */
export function formatPredictionClock(iso: string | null | undefined): string {
  return formatBerlinClock(iso);
}

/** "06.06. 14:30 Uhr" in Europe/Berlin, or "—". */
export function formatPredictionDateTime(iso: string | null | undefined): string {
  if (!iso || parseMs(iso) == null) return "—";
  const { date, time } = isoToBerlinParts(iso);
  const [, month, day] = date.split("-");
  return `${day}.${month}. ${time} Uhr`;
}

/** "pünktlich", "+12 Min", "−3 Min". */
export function formatDelayLabel(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes === 0) return "pünktlich";
  return minutes > 0 ? `+${minutes} Min` : `−${Math.abs(minutes)} Min`;
}
