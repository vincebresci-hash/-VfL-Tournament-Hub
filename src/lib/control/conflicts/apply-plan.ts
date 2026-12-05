/**
 * Release 7.1D — pure planner for the assistant apply path.
 *
 * The server action loads FRESH rows, then calls this planner, which
 * - requires the explicit `confirmed === true` flag,
 * - REVALIDATES by re-running detection + proposals on the fresh rows,
 * - rejects stale previews (fingerprint mismatch) and non-applicable actions,
 * - allows ONLY: set_predicted_kickoffs, confirm_reschedule_scheduled,
 *   assign_field — on `scheduled` matches,
 * - returns the exact, minimal column patches (no pairing / result /
 *   status mutation is representable here).
 *
 * No I/O.
 */

import {
  analyzeConflicts,
} from "@/lib/control/conflicts/propose-solutions";
import type {
  ConflictFieldInput,
  ConflictMatchInput,
} from "@/lib/control/conflicts/detect-conflicts";
import {
  APPLICABLE_SOLUTION_ACTIONS,
  type ConflictIssue,
  type ConflictSettings,
  type SolutionActionType,
  type SolutionProposal,
} from "@/lib/control/conflicts/types";

export const MAX_ASSISTANT_CHANGES = 100;

export type AssistantApplyFailureCode =
  | "confirm-required"
  | "invalid"
  | "not-found"
  | "stale"
  | "not-applicable"
  | "forbidden-action"
  | "not-scheduled"
  | "conflict";

/** Whitelisted column patches. Nothing else can be expressed. */
export type AssistantPatch =
  | { kind: "predicted"; predicted_kickoff_at: string }
  | {
      kind: "reschedule";
      scheduled_at: string;
      predicted_kickoff_at: null;
    }
  | { kind: "field"; field_id: string };

export type PlannedAssistantWrite = {
  matchId: string;
  expectedVersion: number;
  patch: AssistantPatch;
};

export type PlanAssistantApplyInput = {
  solutionId: unknown;
  fingerprint: unknown;
  confirmed: unknown;
  matches: readonly ConflictMatchInput[];
  fields: readonly ConflictFieldInput[];
  nowIso: string;
  settings?: ConflictSettings;
};

export type PlanAssistantApplyResult =
  | {
      ok: true;
      action: SolutionActionType;
      issue: ConflictIssue;
      solution: SolutionProposal;
      writes: PlannedAssistantWrite[];
    }
  | { ok: false; code: AssistantApplyFailureCode; error: string };

export type PreviewAssistantResult =
  | { ok: true; issue: ConflictIssue; solution: SolutionProposal }
  | { ok: false; code: "invalid" | "not-found"; error: string };

function fail(
  code: AssistantApplyFailureCode,
  error: string,
): { ok: false; code: AssistantApplyFailureCode; error: string } {
  return { ok: false, code, error };
}

export function isApplicableAssistantAction(
  value: unknown,
): value is Exclude<SolutionActionType, "flag_for_admin"> {
  return (
    typeof value === "string" &&
    (APPLICABLE_SOLUTION_ACTIONS as readonly string[]).includes(value)
  );
}

/** Revalidated preview: re-detects on the given (fresh) rows. */
export function previewAssistantSolution(input: {
  solutionId: unknown;
  matches: readonly ConflictMatchInput[];
  fields: readonly ConflictFieldInput[];
  nowIso: string;
  settings?: ConflictSettings;
}): PreviewAssistantResult {
  if (typeof input.solutionId !== "string" || input.solutionId.length === 0) {
    return { ok: false, code: "invalid", error: "Ungültige Lösung." };
  }
  const analysis = analyzeConflicts(input);
  const solution = analysis.proposals.find((p) => p.id === input.solutionId);
  const issue = solution
    ? analysis.issues.find((i) => i.id === solution.issueId)
    : undefined;
  if (!solution || !issue) {
    return {
      ok: false,
      code: "not-found",
      error:
        "Dieser Konflikt besteht nicht mehr oder der Vorschlag ist veraltet. Bitte Ansicht aktualisieren.",
    };
  }
  return { ok: true, issue, solution };
}

export function planAssistantApply(
  input: PlanAssistantApplyInput,
): PlanAssistantApplyResult {
  // 1. Explicit confirmation, always first.
  if (input.confirmed !== true) {
    return fail(
      "confirm-required",
      "Bitte die Änderung ausdrücklich bestätigen.",
    );
  }
  if (typeof input.solutionId !== "string" || input.solutionId.length === 0) {
    return fail("invalid", "Ungültige Lösung.");
  }
  if (typeof input.fingerprint !== "string" || input.fingerprint.length === 0) {
    return fail("invalid", "Vorschau-Kennung fehlt. Bitte Vorschau neu laden.");
  }

  // 2. Revalidate: re-detect and re-propose on fresh rows.
  const preview = previewAssistantSolution(input);
  if (!preview.ok) {
    return fail(preview.code, preview.error);
  }
  const { issue, solution } = preview;

  if (solution.fingerprint !== input.fingerprint) {
    return fail(
      "stale",
      "Die Vorschau ist veraltet (Spielplan hat sich geändert). Bitte neu prüfen.",
    );
  }

  // 3. Allowed actions only.
  if (!isApplicableAssistantAction(solution.action)) {
    return fail(
      "forbidden-action",
      "Diese Aktion kann nicht automatisch angewendet werden.",
    );
  }
  if (!solution.applicable || solution.changes.length === 0) {
    return fail("not-applicable", "Dieser Vorschlag ist nicht anwendbar.");
  }
  if (solution.changes.length > MAX_ASSISTANT_CHANGES) {
    return fail("invalid", "Zu viele betroffene Spiele.");
  }

  // 4. Per-match safety on the fresh rows.
  const byId = new Map(input.matches.map((m) => [m.id, m]));
  const writes: PlannedAssistantWrite[] = [];
  for (const change of solution.changes) {
    const match = byId.get(change.matchId);
    if (!match) {
      return fail("invalid", "Ein Spiel gehört nicht zu diesem Turnier.");
    }
    if (match.status !== "scheduled") {
      return fail(
        "not-scheduled",
        "Laufende, beendete oder abgesagte Spiele werden nie verändert.",
      );
    }
    if ((match.rowVersion ?? 1) !== change.rowVersion) {
      return fail(
        "conflict",
        "Ein Spiel wurde zwischenzeitlich geändert. Bitte neu prüfen.",
      );
    }

    if (solution.action === "set_predicted_kickoffs") {
      if (!change.toPredictedKickoffAt) {
        return fail("invalid", "Prognosezeit fehlt.");
      }
      writes.push({
        matchId: change.matchId,
        expectedVersion: change.rowVersion,
        patch: {
          kind: "predicted",
          predicted_kickoff_at: change.toPredictedKickoffAt,
        },
      });
    } else if (solution.action === "confirm_reschedule_scheduled") {
      if (!change.toScheduledAt) {
        return fail("invalid", "Neue Anstoßzeit fehlt.");
      }
      writes.push({
        matchId: change.matchId,
        expectedVersion: change.rowVersion,
        patch: {
          kind: "reschedule",
          scheduled_at: change.toScheduledAt,
          predicted_kickoff_at: null,
        },
      });
    } else {
      // assign_field: only while the field is still empty.
      if (match.fieldId != null) {
        return fail(
          "conflict",
          "Dem Spiel wurde inzwischen ein Feld zugewiesen. Bitte neu prüfen.",
        );
      }
      if (!change.toFieldId || !input.fields.some((f) => f.id === change.toFieldId)) {
        return fail("invalid", "Unbekanntes Feld.");
      }
      writes.push({
        matchId: change.matchId,
        expectedVersion: change.rowVersion,
        patch: { kind: "field", field_id: change.toFieldId },
      });
    }
  }

  return { ok: true, action: solution.action, issue, solution, writes };
}
