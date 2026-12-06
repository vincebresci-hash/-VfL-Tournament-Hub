/**
 * Release 7.1D — rule-based solution proposals for detected conflicts.
 *
 * HARD GUARANTEES (covered by conflict-checks.ts):
 * - Proposals only ever touch `scheduled` matches. live / completed /
 *   cancelled matches are never part of `changes`.
 * - Proposals never change pairings (home/away participants), official
 *   results/scores or knockout links. They only describe writes to
 *   `predicted_kickoff_at`, `scheduled_at` or (null) `field_id`.
 * - Every proposal carries a full impact preview (affected match ids with
 *   from → to) and a fingerprint so apply can detect a stale preview.
 * - `flag_for_admin` is information only and not applicable.
 * - Pure: no I/O, no clock access.
 */

import {
  buildTimePredictionModel,
  proposePredictedScheduleShifts,
  type PredictedScheduleShiftProposal,
  type TimePredictionModel,
} from "@/lib/control/time-predictions";
import {
  detectConflicts,
  matchOccupancyWindow,
  windowsOverlap,
  type ConflictFieldInput,
  type ConflictMatchInput,
} from "@/lib/control/conflicts/detect-conflicts";
import type {
  ConflictAnalysis,
  ConflictIssue,
  ConflictSettings,
  ImpactEntry,
  SolutionActionType,
  SolutionChange,
  SolutionProposal,
} from "@/lib/control/conflicts/types";

export type ProposeSolutionsInput = {
  issues: readonly ConflictIssue[];
  matches: readonly ConflictMatchInput[];
  fields: readonly ConflictFieldInput[];
  nowIso: string;
  model?: TimePredictionModel;
};

/** FNV-1a 32-bit, hex. Stable, dependency-free. */
function hashString(value: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

export function solutionId(issueId: string, action: SolutionActionType) {
  return `${issueId}::${action}`;
}

export function fingerprintSolution(
  action: SolutionActionType,
  changes: readonly SolutionChange[],
): string {
  const normalized = [...changes]
    .sort((a, b) => a.matchId.localeCompare(b.matchId))
    .map((c) => [
      c.matchId,
      c.rowVersion,
      c.toScheduledAt,
      c.toPredictedKickoffAt,
      c.toFieldId,
    ]);
  return hashString(JSON.stringify([action, normalized]));
}

function buildImpact(
  action: SolutionActionType,
  changes: readonly SolutionChange[],
) {
  const entries: ImpactEntry[] = changes.map((change) => {
    if (action === "assign_field") {
      return {
        matchId: change.matchId,
        kind: "field" as const,
        from: change.fromFieldId,
        to: change.toFieldId,
      };
    }
    if (action === "confirm_reschedule_scheduled") {
      return {
        matchId: change.matchId,
        kind: "scheduled_at" as const,
        from: change.fromScheduledAt,
        to: change.toScheduledAt,
      };
    }
    return {
      matchId: change.matchId,
      kind: "predicted_kickoff" as const,
      from: change.fromPredictedKickoffAt ?? change.fromScheduledAt,
      to: change.toPredictedKickoffAt,
    };
  });
  return {
    affectedMatchIds: [...new Set(changes.map((c) => c.matchId))],
    entries,
  };
}

function makeProposal(
  issue: ConflictIssue,
  action: SolutionActionType,
  title: string,
  description: string,
  changes: SolutionChange[],
): SolutionProposal {
  return {
    id: solutionId(issue.id, action),
    issueId: issue.id,
    action,
    title,
    description,
    applicable: action !== "flag_for_admin" && changes.length > 0,
    fingerprint: fingerprintSolution(action, changes),
    changes,
    impact: buildImpact(action, changes),
  };
}

function shiftToChange(
  shift: PredictedScheduleShiftProposal,
  mode: "predict" | "reschedule",
): SolutionChange {
  return {
    matchId: shift.matchId,
    rowVersion: shift.rowVersion,
    fromScheduledAt: shift.fromScheduledAt,
    toScheduledAt: mode === "reschedule" ? shift.toPredictedKickoffAt : shift.fromScheduledAt,
    fromPredictedKickoffAt: shift.currentPredictedKickoffAt,
    toPredictedKickoffAt: mode === "reschedule" ? null : shift.toPredictedKickoffAt,
    fromFieldId: shift.fieldId,
    toFieldId: shift.fieldId,
  };
}

/** Fields without any overlapping live/scheduled match in `matchId`'s window. */
function freeFieldsFor(
  match: ConflictMatchInput,
  matches: readonly ConflictMatchInput[],
  fields: readonly ConflictFieldInput[],
  model: TimePredictionModel,
  nowMs: number,
): ConflictFieldInput[] {
  const predictions = new Map(model.matches.map((p) => [p.matchId, p]));
  const window = matchOccupancyWindow(match, predictions.get(match.id), nowMs);
  if (!window) return [];
  return fields.filter((field) => {
    return !matches.some((other) => {
      if (other.id === match.id || other.fieldId !== field.id) return false;
      if (other.status !== "live" && other.status !== "scheduled") return false;
      const otherWindow = matchOccupancyWindow(
        other,
        predictions.get(other.id),
        nowMs,
      );
      return otherWindow != null && windowsOverlap(window, otherWindow);
    });
  });
}

export function proposeSolutions(input: ProposeSolutionsInput): SolutionProposal[] {
  const { issues, matches, fields, nowIso } = input;
  const nowMs = Date.parse(nowIso) || 0;
  const model =
    input.model ?? buildTimePredictionModel(matches, { now: nowIso });
  const byId = new Map(matches.map((m) => [m.id, m]));
  const shifts = proposePredictedScheduleShifts(model).filter((shift) => {
    const match = byId.get(shift.matchId);
    // Guard: only scheduled matches, and only if the forecast really differs.
    return (
      match?.status === "scheduled" &&
      shift.toPredictedKickoffAt !== shift.currentPredictedKickoffAt
    );
  });

  const proposals: SolutionProposal[] = [];

  for (const issue of issues) {
    const issueMatchIds = new Set(issue.matchIds);

    if (issue.kind === "field_overlap" || issue.kind === "delay_over_threshold") {
      const relevant =
        issue.kind === "field_overlap" || issue.fieldId != null
          ? shifts.filter((shift) => shift.fieldId === issue.fieldId)
          : shifts.filter((shift) => issueMatchIds.has(shift.matchId));
      if (relevant.length > 0) {
        proposals.push(
          makeProposal(
            issue,
            "set_predicted_kickoffs",
            "Spätere Spiele nur als Prognose verschieben",
            "Speichert voraussichtliche Anstoßzeiten. Der geplante Spielplan (scheduled_at) bleibt unverändert.",
            relevant.map((shift) => shiftToChange(shift, "predict")),
          ),
          makeProposal(
            issue,
            "confirm_reschedule_scheduled",
            "Geplante Anstoßzeiten verschieben",
            "Ändert die geplanten Anstoßzeiten der betroffenen, noch nicht gestarteten Spiele. Der ursprüngliche Plan geht verloren.",
            relevant.map((shift) => shiftToChange(shift, "reschedule")),
          ),
        );
      }
    }

    if (issue.kind === "unassigned_field_upcoming") {
      const match = byId.get(issue.matchIds[0] ?? "");
      if (match && match.status === "scheduled" && match.fieldId == null) {
        const free = freeFieldsFor(match, matches, fields, model, nowMs);
        if (free.length === 1) {
          const target = free[0]!;
          proposals.push(
            makeProposal(
              issue,
              "assign_field",
              `Feld „${target.name}“ zuweisen`,
              "Genau ein Feld ist zu diesem Zeitpunkt frei. Es werden weder Paarung noch Zeit geändert.",
              [
                {
                  matchId: match.id,
                  rowVersion: match.rowVersion ?? 1,
                  fromScheduledAt: match.scheduledAt,
                  toScheduledAt: match.scheduledAt,
                  fromPredictedKickoffAt: match.predictedKickoffAt ?? null,
                  toPredictedKickoffAt: match.predictedKickoffAt ?? null,
                  fromFieldId: null,
                  toFieldId: target.id,
                },
              ],
            ),
          );
        }
      }
    }

    // Everything critical/warning can at least be flagged for the admin.
    if (issue.severity !== "hint") {
      proposals.push(
        makeProposal(
          issue,
          "flag_for_admin",
          "Manuell prüfen",
          "Keine automatische Änderung. Bitte im Spielplan oder mit den Helfern vor Ort klären.",
          [],
        ),
      );
    }
  }

  return proposals;
}

export type AnalyzeConflictsInput = {
  matches: readonly ConflictMatchInput[];
  fields: readonly ConflictFieldInput[];
  nowIso: string;
  settings?: ConflictSettings;
};

/** Detect + propose in one call (single shared prediction model). */
export function analyzeConflicts(input: AnalyzeConflictsInput): ConflictAnalysis {
  const model = buildTimePredictionModel(input.matches, { now: input.nowIso });
  const issues = detectConflicts({ ...input, model });
  const proposals = proposeSolutions({
    issues,
    matches: input.matches,
    fields: input.fields,
    nowIso: input.nowIso,
    model,
  });
  return { issues, proposals };
}
