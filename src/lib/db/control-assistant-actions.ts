"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClientIfConfigured } from "@/lib/supabase/service-role";
import { requireScheduleManage } from "@/lib/rbac/action-access";
import { requireEditableTournament } from "@/lib/db/require-editable-tournament";
import { getAdminTournamentById } from "@/lib/db/admin-queries";
import { getAdminTournamentStage } from "@/lib/db/schedule-queries";
import { toUserFacingDbError } from "@/lib/db/errors";
import {
  CONTROL_ASSISTANT_MIGRATION_UNAVAILABLE_MESSAGE,
  messageForMissingMigration,
} from "@/lib/control/migration-unavailable";
import { berlinWallTimeToIso } from "@/lib/schedule/datetime";
import { matchRecordToConflictInput } from "@/lib/control/conflicts/detect-conflicts";
import {
  planAssistantApply,
  previewAssistantSolution,
  type AssistantApplyFailureCode,
  type PlannedAssistantWrite,
} from "@/lib/control/conflicts/apply-plan";
import type {
  ConflictIssue,
  ConflictSettings,
  SolutionActionType,
  SolutionProposal,
} from "@/lib/control/conflicts/types";

/**
 * Release 7.1D — Smart Assistant preview + apply (rule-based, no paid AI).
 *
 * Safety contract:
 * - Both actions need `requireScheduleManage`.
 * - Every call REVALIDATES: matches are loaded fresh and conflicts are
 *   re-detected server-side. Client-supplied times/fields are never trusted;
 *   the client only names a solution id + the fingerprint it previewed.
 * - Apply needs `confirmed: true` (anything else is rejected before any read).
 * - Only three actions can be written: `set_predicted_kickoffs`
 *   (predicted_kickoff_at), `confirm_reschedule_scheduled` (scheduled_at,
 *   scheduled matches only) and `assign_field` (field_id, scheduled matches
 *   whose field is still null). Pairings, official results/scores and
 *   completed/live matches are never mutated.
 * - Writes go match by match with status + row_version guards and STOP at the
 *   first conflict (no DB transaction across rows; the applied count is
 *   reported).
 * - Audit is best-effort in `tournament_control_audit`.
 */

export type AssistantPreviewResult = {
  error: string | null;
  code: "ok" | "unauthorized" | "invalid" | "not-found" | "error";
  issue: ConflictIssue | null;
  solution: SolutionProposal | null;
};

export type AssistantApplyResult = {
  error: string | null;
  code:
    | "ok"
    | "unauthorized"
    | "locked"
    | "error"
    | AssistantApplyFailureCode;
  action: SolutionActionType | null;
  applied: number;
};

function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}

function isShortString(value: unknown, max: number): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= max;
}

type AuditClient = {
  from: (table: string) => {
    insert: (row: Record<string, unknown>) => PromiseLike<{ error: unknown }>;
  };
};

/** Best-effort audit; never blocks or fails the action. */
async function writeAssistantAudit(
  tournamentId: string,
  actorUserId: string | null,
  action: SolutionActionType,
  solutionId: string,
  writes: readonly PlannedAssistantWrite[],
  appliedCount: number,
) {
  try {
    const admin = createServiceRoleClientIfConfigured();
    if (!admin) return;
    await (admin as unknown as AuditClient).from("tournament_control_audit").insert({
      tournament_id: tournamentId,
      actor_type: "admin",
      actor_user_id: actorUserId,
      action: `assistant.${action}`,
      entity_type: "tournament_matches",
      payload: {
        solutionId,
        applied: appliedCount,
        planned: writes.length,
        matches: writes.map((write) => ({
          matchId: write.matchId,
          patch: write.patch,
        })),
      },
    });
  } catch {
    // table may not exist yet (migration not applied) — ignore
  }
}

/** Fresh load for revalidation (never cached, never client-supplied). */
async function loadFreshContext(tournamentId: string) {
  const [stage, tournament] = await Promise.all([
    getAdminTournamentStage(tournamentId),
    getAdminTournamentById(tournamentId),
  ]);
  if (!stage.ready || !tournament) return null;

  let softDeadlineIso: string | null = null;
  if (tournament.date && tournament.endTime) {
    try {
      softDeadlineIso = berlinWallTimeToIso(tournament.date, tournament.endTime);
    } catch {
      softDeadlineIso = null;
    }
  }
  const settings: ConflictSettings = {
    minimumRestMinutes: tournament.minimumRestMinutes ?? null,
    softDeadlineIso,
  };

  return {
    matches: stage.matches.map(matchRecordToConflictInput),
    fields: stage.fields.map((field) => ({ id: field.id, name: field.name })),
    settings,
    nowIso: new Date().toISOString(),
  };
}

export async function previewAssistantSolutionAction(
  tournamentId: string,
  solutionId: string,
): Promise<AssistantPreviewResult> {
  const empty = { issue: null, solution: null } as const;

  const access = await requireScheduleManage();
  if (access.error) {
    return { error: access.error, code: "unauthorized", ...empty };
  }
  if (!isUuid(tournamentId) || !isShortString(solutionId, 400)) {
    return { error: "Ungültige Eingabe.", code: "invalid", ...empty };
  }

  // Revalidate: re-detect on fresh rows and return the FRESH preview.
  const context = await loadFreshContext(tournamentId);
  if (!context) {
    return {
      error: CONTROL_ASSISTANT_MIGRATION_UNAVAILABLE_MESSAGE,
      code: "error",
      ...empty,
    };
  }

  const preview = previewAssistantSolution({ solutionId, ...context });
  if (!preview.ok) {
    return { error: preview.error, code: preview.code, ...empty };
  }
  return {
    error: null,
    code: "ok",
    issue: preview.issue,
    solution: preview.solution,
  };
}

export async function applyAssistantSolutionAction(
  tournamentId: string,
  solutionId: string,
  fingerprint: string,
  confirmed: boolean,
): Promise<AssistantApplyResult> {
  const fail = (
    code: AssistantApplyResult["code"],
    error: string,
    applied = 0,
    action: SolutionActionType | null = null,
  ): AssistantApplyResult => ({ error, code, action, applied });

  // No apply without the explicit confirm flag — checked before anything else.
  if (confirmed !== true) {
    return fail("confirm-required", "Bitte die Änderung ausdrücklich bestätigen.");
  }

  const access = await requireScheduleManage();
  if (access.error) {
    return fail("unauthorized", access.error);
  }
  if (
    !isUuid(tournamentId) ||
    !isShortString(solutionId, 400) ||
    !isShortString(fingerprint, 64)
  ) {
    return fail("invalid", "Ungültige Eingabe.");
  }

  const editable = await requireEditableTournament(tournamentId);
  if (editable.error) {
    return fail("locked", editable.error);
  }

  // Revalidate before apply: fresh rows + re-detection + fingerprint check.
  const context = await loadFreshContext(tournamentId);
  if (!context) {
    return fail("error", CONTROL_ASSISTANT_MIGRATION_UNAVAILABLE_MESSAGE);
  }

  const plan = planAssistantApply({
    solutionId,
    fingerprint,
    confirmed,
    ...context,
  });
  if (!plan.ok) {
    return fail(plan.code, plan.error);
  }

  const supabase = await createClient();
  let applied = 0;

  for (const write of plan.writes) {
    const { patch } = write;
    const nextVersion = write.expectedVersion + 1;

    // Status + version guards (+ field still empty for assign_field) make each
    // write safe against a match going live / being edited meanwhile.
    let query = supabase
      .from("tournament_matches")
      .update(
        patch.kind === "predicted"
          ? {
              predicted_kickoff_at: patch.predicted_kickoff_at,
              row_version: nextVersion,
            }
          : patch.kind === "reschedule"
            ? {
                scheduled_at: patch.scheduled_at,
                predicted_kickoff_at: patch.predicted_kickoff_at,
                row_version: nextVersion,
              }
            : { field_id: patch.field_id, row_version: nextVersion },
      )
      .eq("id", write.matchId)
      .eq("tournament_id", tournamentId)
      .eq("status", "scheduled")
      .eq("row_version", write.expectedVersion);
    if (patch.kind === "field") {
      query = query.is("field_id", null);
    }

    const { data, error } = await query.select("id");

    if (error) {
      await writeAssistantAudit(
        tournamentId,
        access.session?.user?.id ?? null,
        plan.action,
        solutionId,
        plan.writes,
        applied,
      );
      return fail(
        "error",
        messageForMissingMigration(error, CONTROL_ASSISTANT_MIGRATION_UNAVAILABLE_MESSAGE) ??
          toUserFacingDbError("Die Änderung konnte nicht gespeichert werden.", error),
        applied,
        plan.action,
      );
    }
    if (!data || data.length === 0) {
      // Stop on conflict: remaining matches are NOT touched.
      await writeAssistantAudit(
        tournamentId,
        access.session?.user?.id ?? null,
        plan.action,
        solutionId,
        plan.writes,
        applied,
      );
      return fail(
        "conflict",
        "Ein Spiel wurde zwischenzeitlich geändert (z. B. gestartet). Es wurde abgebrochen – bitte neu prüfen.",
        applied,
        plan.action,
      );
    }
    applied += 1;
  }

  await writeAssistantAudit(
    tournamentId,
    access.session?.user?.id ?? null,
    plan.action,
    solutionId,
    plan.writes,
    applied,
  );

  revalidatePath(`/admin/turniere/${tournamentId}/steuerung`);
  revalidatePath(`/admin/turniere/${tournamentId}`);
  revalidatePath("/live");

  return { error: null, code: "ok", action: plan.action, applied };
}
