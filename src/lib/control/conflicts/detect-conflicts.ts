/**
 * Release 7.1D — pure, rule-based conflict detector.
 *
 * No I/O, no clock access (`nowIso` is an explicit input), no AI. Reuses the
 * Release 7.1C prediction engine for delays, rest times and the predicted
 * tournament end.
 *
 *  critical: field overlap (live/scheduled), team double-booked, live match
 *            without field
 *  warning:  delay above threshold, rest time below minimum, predicted end past
 *            the soft deadline
 *  hint:     large idle gap on a field, unassigned field on an upcoming match
 */

import {
  buildTimePredictionModel,
  formatPredictionClock,
  type MatchTimePrediction,
  type TimeMatchInput,
  type TimePredictionModel,
} from "@/lib/control/time-predictions";
import {
  DEFAULT_DELAY_THRESHOLD_MINUTES,
  DEFAULT_LARGE_GAP_MINUTES,
  DEFAULT_UPCOMING_WINDOW_MINUTES,
  type ConflictIssue,
  type ConflictSettings,
  type ConflictSeverity,
} from "@/lib/control/conflicts/types";
import type { TournamentMatchRecord } from "@/types/schedule";

const MINUTE_MS = 60_000;

export type ConflictMatchInput = TimeMatchInput & {
  homeTeamId?: string | null;
  awayTeamId?: string | null;
};

export type ConflictFieldInput = { id: string; name: string };

export type DetectConflictsInput = {
  matches: readonly ConflictMatchInput[];
  fields: readonly ConflictFieldInput[];
  nowIso: string;
  settings?: ConflictSettings;
  /** Optional precomputed model (must be built from the same matches/now). */
  model?: TimePredictionModel;
};

/** Map a schedule record to detector input (adds team identity). */
export function matchRecordToConflictInput(
  match: TournamentMatchRecord,
): ConflictMatchInput {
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
    homeTeamId: match.homeApplicationId ?? match.homeExternalTeamId ?? null,
    awayTeamId: match.awayApplicationId ?? match.awayExternalTeamId ?? null,
  };
}

function parseMs(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

type Window = { startMs: number; endMs: number };

function overlaps(a: Window, b: Window) {
  return a.startMs < b.endMs && b.startMs < a.endMs;
}

function pairKey(a: string, b: string) {
  return [a, b].sort().join("+");
}

const SEVERITY_ORDER: Record<ConflictSeverity, number> = {
  critical: 0,
  warning: 1,
  hint: 2,
};

function teamsOf(match: ConflictMatchInput): string[] {
  return [
    ...new Set(
      [match.homeTeamId, match.awayTeamId].filter(
        (id): id is string => typeof id === "string" && id.length > 0,
      ),
    ),
  ];
}

/**
 * Effective occupancy window:
 * - live: actual start → predicted end (never before now)
 * - scheduled: stored prediction (if the admin already confirmed one) else plan
 * - completed / cancelled / no time: not occupying anything
 */
function occupancyWindow(
  match: ConflictMatchInput,
  prediction: MatchTimePrediction | undefined,
  nowMs: number,
): Window | null {
  if (match.status === "live") {
    const startMs =
      parseMs(match.actualStartedAt) ?? parseMs(match.scheduledAt) ?? nowMs;
    const endMs = parseMs(prediction?.predictedEnd) ?? startMs;
    return { startMs, endMs: Math.max(endMs, startMs + 1) };
  }
  if (match.status === "scheduled") {
    const startMs =
      parseMs(match.predictedKickoffAt) ?? parseMs(match.scheduledAt);
    if (startMs == null) return null;
    const durationMs = Math.max(0, match.durationMinutes || 0) * MINUTE_MS;
    return { startMs, endMs: startMs + Math.max(durationMs, 1) };
  }
  return null;
}

export function detectConflicts(input: DetectConflictsInput): ConflictIssue[] {
  const { matches, fields, nowIso } = input;
  const settings = input.settings ?? {};
  const nowMs = parseMs(nowIso) ?? 0;
  const model =
    input.model ?? buildTimePredictionModel(matches, { now: nowIso });
  const predictions = new Map(model.matches.map((p) => [p.matchId, p]));
  const fieldName = (id: string | null) =>
    id == null
      ? "Ohne Feld"
      : (fields.find((field) => field.id === id)?.name ?? "Feld");

  const issues: ConflictIssue[] = [];
  const open = matches.filter(
    (m) => m.status === "live" || m.status === "scheduled",
  );
  const windows = new Map<string, Window>();
  for (const match of open) {
    const window = occupancyWindow(match, predictions.get(match.id), nowMs);
    if (window) windows.set(match.id, window);
  }

  // ---- critical: overlap on the same field -------------------------------
  const byField = new Map<string, ConflictMatchInput[]>();
  for (const match of open) {
    if (match.fieldId == null || !windows.has(match.id)) continue;
    const list = byField.get(match.fieldId) ?? [];
    list.push(match);
    byField.set(match.fieldId, list);
  }
  for (const [fieldId, list] of byField) {
    for (let i = 0; i < list.length; i += 1) {
      for (let j = i + 1; j < list.length; j += 1) {
        const a = list[i]!;
        const b = list[j]!;
        if (!overlaps(windows.get(a.id)!, windows.get(b.id)!)) continue;
        issues.push({
          id: `field_overlap:${pairKey(a.id, b.id)}`,
          severity: "critical",
          kind: "field_overlap",
          title: `Feldüberschneidung auf ${fieldName(fieldId)}`,
          detail:
            "Zwei laufende oder geplante Spiele belegen dasselbe Feld zur selben Zeit.",
          matchIds: [a.id, b.id].sort(),
          fieldId,
          teamIds: [],
        });
      }
    }
  }

  // ---- critical: team double-booked --------------------------------------
  const byTeam = new Map<string, ConflictMatchInput[]>();
  for (const match of open) {
    if (!windows.has(match.id)) continue;
    for (const teamId of teamsOf(match)) {
      const list = byTeam.get(teamId) ?? [];
      list.push(match);
      byTeam.set(teamId, list);
    }
  }
  for (const [teamId, list] of byTeam) {
    for (let i = 0; i < list.length; i += 1) {
      for (let j = i + 1; j < list.length; j += 1) {
        const a = list[i]!;
        const b = list[j]!;
        if (!overlaps(windows.get(a.id)!, windows.get(b.id)!)) continue;
        issues.push({
          id: `team_double_booked:${teamId}:${pairKey(a.id, b.id)}`,
          severity: "critical",
          kind: "team_double_booked",
          title: "Team doppelt eingeplant",
          detail:
            "Ein Team ist in zwei Spielen zur selben Zeit eingeplant (Felder: " +
            `${fieldName(a.fieldId)} / ${fieldName(b.fieldId)}).`,
          matchIds: [a.id, b.id].sort(),
          fieldId: null,
          teamIds: [teamId],
        });
      }
    }
  }

  // ---- critical: live match without field --------------------------------
  for (const match of matches) {
    if (match.status === "live" && match.fieldId == null) {
      issues.push({
        id: `live_missing_field:${match.id}`,
        severity: "critical",
        kind: "live_missing_field",
        title: "Laufendes Spiel ohne Feld",
        detail:
          "Dieses Spiel läuft, hat aber kein Feld. Bitte manuell prüfen – laufende Spiele werden nicht automatisch umgeplant.",
        matchIds: [match.id],
        fieldId: null,
        teamIds: [],
      });
    }
  }

  // ---- warning: delay above threshold (aggregated per field) -------------
  const threshold = settings.delayThresholdMinutes ?? DEFAULT_DELAY_THRESHOLD_MINUTES;
  const delayedByField = new Map<string, MatchTimePrediction[]>();
  for (const match of open) {
    const prediction = predictions.get(match.id);
    if (!prediction || prediction.delayMinutes <= threshold) continue;
    // A confirmed forecast (already stored) is acknowledged, not re-flagged.
    if (
      match.status === "scheduled" &&
      match.predictedKickoffAt != null &&
      match.predictedKickoffAt === prediction.predictedKickoff
    ) {
      continue;
    }
    const key = match.fieldId ?? "none";
    const list = delayedByField.get(key) ?? [];
    list.push(prediction);
    delayedByField.set(key, list);
  }
  for (const [key, list] of delayedByField) {
    const fieldId = key === "none" ? null : key;
    const maxDelay = Math.max(...list.map((p) => p.delayMinutes));
    issues.push({
      id: `delay_over_threshold:${key}`,
      severity: "warning",
      kind: "delay_over_threshold",
      title: `Verzug auf ${fieldName(fieldId)}: +${maxDelay} Min`,
      detail: `Verzug über ${threshold} Min. Spätere geplante Spiele auf diesem Feld verschieben sich voraussichtlich.`,
      matchIds: list.map((p) => p.matchId).sort(),
      fieldId,
      teamIds: [],
    });
  }

  // ---- warning: rest time below minimum ----------------------------------
  const minRest = settings.minimumRestMinutes ?? 0;
  if (minRest > 0) {
    const restByTeam = new Map<string, ConflictMatchInput[]>();
    for (const match of matches) {
      if (match.status === "cancelled") continue;
      for (const teamId of teamsOf(match)) {
        const list = restByTeam.get(teamId) ?? [];
        list.push(match);
        restByTeam.set(teamId, list);
      }
    }
    for (const [teamId, list] of restByTeam) {
      const timed = list
        .map((match) => ({ match, prediction: predictions.get(match.id) }))
        .filter(
          (entry) =>
            parseMs(entry.prediction?.predictedKickoff) != null &&
            parseMs(entry.prediction?.predictedEnd) != null,
        )
        .sort(
          (a, b) =>
            parseMs(a.prediction!.predictedKickoff)! -
              parseMs(b.prediction!.predictedKickoff)! ||
            a.match.id.localeCompare(b.match.id),
        );
      for (let i = 0; i + 1 < timed.length; i += 1) {
        const prev = timed[i]!;
        const next = timed[i + 1]!;
        if (prev.match.status === "completed" && next.match.status === "completed") {
          continue;
        }
        const gapMs =
          parseMs(next.prediction!.predictedKickoff)! -
          parseMs(prev.prediction!.predictedEnd)!;
        // gapMs < 0 is an overlap (reported as critical elsewhere).
        if (gapMs < 0 || gapMs >= minRest * MINUTE_MS) continue;
        const gapMin = Math.round(gapMs / MINUTE_MS);
        issues.push({
          id: `rest_time_below_minimum:${teamId}:${pairKey(prev.match.id, next.match.id)}`,
          severity: "warning",
          kind: "rest_time_below_minimum",
          title: "Ruhezeit unterschritten",
          detail: `Nur ${gapMin} Min Pause (Minimum ${minRest} Min) zwischen zwei Spielen desselben Teams.`,
          matchIds: [prev.match.id, next.match.id].sort(),
          fieldId: null,
          teamIds: [teamId],
        });
      }
    }
  }

  // ---- warning: predicted end past soft deadline -------------------------
  const deadlineMs = parseMs(settings.softDeadlineIso);
  const predictedEndMs = parseMs(model.summary.predictedTournamentEnd);
  if (deadlineMs != null && predictedEndMs != null && predictedEndMs > deadlineMs) {
    const late = model.matches
      .filter(
        (p) =>
          p.status !== "completed" &&
          p.status !== "cancelled" &&
          (parseMs(p.predictedEnd) ?? 0) > deadlineMs,
      )
      .map((p) => p.matchId)
      .sort();
    issues.push({
      id: "predicted_end_after_deadline:tournament",
      severity: "warning",
      kind: "predicted_end_after_deadline",
      title: "Prognose Turnierende nach Zeitlimit",
      detail: `Prognose ${formatPredictionClock(model.summary.predictedTournamentEnd)} liegt nach dem Zeitlimit ${formatPredictionClock(settings.softDeadlineIso)}.`,
      matchIds: late,
      fieldId: null,
      teamIds: [],
    });
  }

  // ---- hint: large idle gap on a field -----------------------------------
  const largeGap = settings.largeGapMinutes ?? DEFAULT_LARGE_GAP_MINUTES;
  const gapByField = new Map<string, MatchTimePrediction[]>();
  for (const prediction of model.matches) {
    if (prediction.fieldId == null || prediction.status === "cancelled") continue;
    if (
      parseMs(prediction.predictedKickoff) == null ||
      parseMs(prediction.predictedEnd) == null
    ) {
      continue;
    }
    const list = gapByField.get(prediction.fieldId) ?? [];
    list.push(prediction);
    gapByField.set(prediction.fieldId, list);
  }
  for (const [fieldId, list] of gapByField) {
    const sorted = [...list].sort(
      (a, b) =>
        parseMs(a.predictedKickoff)! - parseMs(b.predictedKickoff)! ||
        a.matchId.localeCompare(b.matchId),
    );
    for (let i = 0; i + 1 < sorted.length; i += 1) {
      const prev = sorted[i]!;
      const next = sorted[i + 1]!;
      if (next.status !== "scheduled") continue;
      const nextStartMs = parseMs(next.predictedKickoff)!;
      if (nextStartMs <= nowMs) continue;
      const gapMs = nextStartMs - parseMs(prev.predictedEnd)!;
      if (gapMs <= largeGap * MINUTE_MS) continue;
      issues.push({
        id: `large_gap:${fieldId}:${pairKey(prev.matchId, next.matchId)}`,
        severity: "hint",
        kind: "large_gap",
        title: `Große Lücke auf ${fieldName(fieldId)}`,
        detail: `${Math.round(gapMs / MINUTE_MS)} Min Leerlauf zwischen zwei Spielen.`,
        matchIds: [prev.matchId, next.matchId].sort(),
        fieldId,
        teamIds: [],
      });
    }
  }

  // ---- hint: unassigned field on upcoming scheduled match ----------------
  const upcomingWindow =
    settings.upcomingWindowMinutes ?? DEFAULT_UPCOMING_WINDOW_MINUTES;
  for (const match of matches) {
    if (match.status !== "scheduled" || match.fieldId != null) continue;
    const startMs = parseMs(match.scheduledAt);
    if (startMs == null || startMs > nowMs + upcomingWindow * MINUTE_MS) continue;
    issues.push({
      id: `unassigned_field_upcoming:${match.id}`,
      severity: "hint",
      kind: "unassigned_field_upcoming",
      title: "Anstehendes Spiel ohne Feld",
      detail: `Geplant ${formatPredictionClock(match.scheduledAt)} – bitte ein Feld zuweisen.`,
      matchIds: [match.id],
      fieldId: null,
      teamIds: [],
    });
  }

  return issues.sort(
    (a, b) =>
      SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
      a.id.localeCompare(b.id),
  );
}

/** Occupancy window helper shared with the solution proposer. */
export function matchOccupancyWindow(
  match: ConflictMatchInput,
  prediction: MatchTimePrediction | undefined,
  nowMs: number,
): Window | null {
  return occupancyWindow(match, prediction, nowMs);
}

export function windowsOverlap(a: Window, b: Window) {
  return overlaps(a, b);
}
