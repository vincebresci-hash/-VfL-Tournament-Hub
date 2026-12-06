"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClientIfConfigured } from "@/lib/supabase/service-role";
import { requireScheduleManage } from "@/lib/rbac/action-access";
import { requireEditableTournament } from "@/lib/db/require-editable-tournament";
import { getAdminTournamentStage } from "@/lib/db/schedule-queries";
import { toUserFacingDbError } from "@/lib/db/errors";
import {
  CONTROL_TIME_MIGRATION_UNAVAILABLE_MESSAGE,
  messageForMissingMigration,
} from "@/lib/control/migration-unavailable";
import { matchRecordToTimeInput } from "@/lib/control/time-predictions";
import {
  isScheduleShiftMode,
  planPredictedScheduleShifts,
  type ScheduleShiftMode,
} from "@/lib/control/time-shift-apply";

/**
 * Release 7.1C — admin-confirmed application of predicted schedule shifts.
 *
 * - There is NO silent rewrite: this action only runs on an explicit admin
 *   click, for explicitly selected match ids.
 * - Default mode `predict-only` writes `predicted_kickoff_at` only; the planned
 *   `scheduled_at` is preserved.
 * - `confirm-reschedule` may change `scheduled_at`, strictly for matches that
 *   are still `scheduled`. Live/completed matches are rejected.
 * - Predictions are recomputed SERVER-SIDE from fresh rows; client-supplied
 *   times are never trusted.
 */

export type ApplyPredictedShiftsResult = {
  error: string | null;
  code: "ok" | "unauthorized" | "locked" | "invalid" | "conflict" | "not-scheduled" | "error";
  mode: ScheduleShiftMode;
  applied: number;
  skipped: number;
};

function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}

function result(
  code: ApplyPredictedShiftsResult["code"],
  error: string | null,
  mode: ScheduleShiftMode,
  applied = 0,
  skipped = 0,
): ApplyPredictedShiftsResult {
  return { error, code, mode, applied, skipped };
}

type AuditClient = {
  from: (table: string) => {
    insert: (row: Record<string, unknown>) => PromiseLike<{ error: unknown }>;
  };
};

/** Best-effort audit; never blocks or fails the schedule action. */
async function writeAudit(
  tournamentId: string,
  actorUserId: string | null,
  mode: ScheduleShiftMode,
  entries: Array<{ matchId: string; from: string | null; to: string | null }>,
) {
  try {
    const admin = createServiceRoleClientIfConfigured();
    if (!admin) return;
    await (admin as unknown as AuditClient).from("tournament_control_audit").insert({
      tournament_id: tournamentId,
      actor_type: "admin",
      actor_user_id: actorUserId,
      action:
        mode === "confirm-reschedule"
          ? "schedule.shift.reschedule"
          : "schedule.shift.predict",
      entity_type: "tournament_matches",
      payload: {
        mode,
        count: entries.length,
        matches: entries.map((entry) => ({
          matchId: entry.matchId,
          from: entry.from,
          to: entry.to,
        })),
      },
    });
  } catch {
    // table may not exist yet (migration not applied) — ignore
  }
}

export async function applyPredictedScheduleShiftsAction(
  tournamentId: string,
  matchIds: string[],
  expectedVersions: Record<string, number>,
  mode: ScheduleShiftMode = "predict-only",
): Promise<ApplyPredictedShiftsResult> {
  const safeMode: ScheduleShiftMode = isScheduleShiftMode(mode) ? mode : "predict-only";

  const access = await requireScheduleManage();
  if (access.error) {
    return result("unauthorized", access.error, safeMode);
  }

  if (!isScheduleShiftMode(mode)) {
    return result("invalid", "Ungültiger Modus.", safeMode);
  }
  if (
    !isUuid(tournamentId) ||
    !Array.isArray(matchIds) ||
    !matchIds.every(isUuid) ||
    !expectedVersions ||
    typeof expectedVersions !== "object"
  ) {
    return result("invalid", "Ungültige Eingabe.", safeMode);
  }

  // Completed/archived tournaments are read-only (R7 Phase D lock pattern).
  const editable = await requireEditableTournament(tournamentId);
  if (editable.error) {
    return result("locked", editable.error, safeMode);
  }

  const stage = await getAdminTournamentStage(tournamentId);
  if (!stage.ready) {
    return result("error", CONTROL_TIME_MIGRATION_UNAVAILABLE_MESSAGE, safeMode);
  }

  const plan = planPredictedScheduleShifts({
    matches: stage.matches.map(matchRecordToTimeInput),
    matchIds,
    expectedVersions,
    mode,
    nowIso: new Date().toISOString(),
  });
  if (!plan.ok) {
    return result(plan.code, plan.error, safeMode);
  }
  if (plan.updates.length === 0) {
    return result("ok", null, plan.mode, 0, plan.skipped.length);
  }

  const supabase = await createClient();
  let applied = 0;

  for (const update of plan.updates) {
    const patch = update.rewritesSchedule
      ? {
          scheduled_at: update.toKickoffAt,
          // The plan now equals the prediction; clear the forecast.
          predicted_kickoff_at: null,
          row_version: update.expectedVersion + 1,
        }
      : {
          predicted_kickoff_at: update.toKickoffAt,
          row_version: update.expectedVersion + 1,
        };

    // Status + version guards make this safe against a match going live or
    // being edited between load and write.
    const { data, error } = await supabase
      .from("tournament_matches")
      .update(patch)
      .eq("id", update.matchId)
      .eq("tournament_id", tournamentId)
      .eq("status", "scheduled")
      .eq("row_version", update.expectedVersion)
      .select("id");

    if (error) {
      return result(
        "error",
        messageForMissingMigration(error, CONTROL_TIME_MIGRATION_UNAVAILABLE_MESSAGE) ??
          toUserFacingDbError("Die Vorhersage konnte nicht gespeichert werden.", error),
        plan.mode,
        applied,
        plan.skipped.length,
      );
    }
    if (!data || data.length === 0) {
      return result(
        "conflict",
        "Ein Spiel wurde zwischenzeitlich geändert (z. B. gestartet). Bitte aktualisieren und erneut prüfen.",
        plan.mode,
        applied,
        plan.skipped.length,
      );
    }
    applied += 1;
  }

  await writeAudit(
    tournamentId,
    access.session?.user?.id ?? null,
    plan.mode,
    plan.updates.map((update) => ({
      matchId: update.matchId,
      from: update.fromScheduledAt,
      to: update.toKickoffAt,
    })),
  );

  revalidatePath(`/admin/turniere/${tournamentId}/steuerung`);
  revalidatePath(`/admin/turniere/${tournamentId}`);
  revalidatePath("/live");

  return result("ok", null, plan.mode, applied, plan.skipped.length);
}
