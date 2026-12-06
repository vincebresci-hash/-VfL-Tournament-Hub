"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireResultsManage } from "@/lib/rbac/action-access";
import { requireEditableTournament } from "@/lib/db/require-editable-tournament";
import { isMissingRelationError, toUserFacingDbError } from "@/lib/db/errors";
import { getAdminTournamentStage } from "@/lib/db/schedule-queries";
import {
  messageForMissingMigration,
  RESULT_RESET_MIGRATION_UNAVAILABLE_MESSAGE,
} from "@/lib/control/migration-unavailable";
import {
  planFullTournamentResultReset,
  planSingleMatchResultReset,
  type DependentKnockoutConflict,
} from "@/lib/control/result-reset";
import type { AdminTournamentRecord } from "@/types/admin";

/** Nil UUID — probe only; RPC exits with "Match not found" when present. */
const RESULT_RESET_PROBE_MATCH_ID = "00000000-0000-0000-0000-000000000000";

/**
 * True when result-reset RPCs are present in the connected DB.
 * Preview/Prod without the 7.1G migration → false (UI disables reset).
 */
export async function isResultResetReady(): Promise<boolean> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("reset_match_result_to_unplayed", {
    p_match_id: RESULT_RESET_PROBE_MATCH_ID,
    p_expected_row_version: 1,
    p_clear_knockout_participants: false,
  });
  if (!error) return true;
  return !isMissingRelationError(error);
}

function revalidateResultViews(tournament: Pick<AdminTournamentRecord, "id" | "slug">) {
  revalidatePath("/admin");
  revalidatePath("/admin/turniere");
  revalidatePath(`/admin/turniere/${tournament.id}`);
  revalidatePath(`/admin/turniere/${tournament.id}/ergebnisse`);
  revalidatePath(`/admin/turniere/${tournament.id}/spielplan`);
  revalidatePath(`/admin/turniere/${tournament.id}/ko-runde`);
  revalidatePath(`/admin/turniere/${tournament.id}/steuerung`);
  revalidatePath(`/turniere/${tournament.slug}`);
  revalidatePath(`/live/${tournament.slug}`);
  revalidatePath("/turniere");
  revalidatePath("/", "layout");
}

async function loadTournament(tournamentId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tournaments")
    .select("id, slug, status")
    .eq("id", tournamentId)
    .maybeSingle();

  if (error || !data) {
    return {
      tournament: null as null,
      error: toUserFacingDbError("Das Turnier wurde nicht gefunden.", error),
    };
  }

  return { tournament: data, error: null };
}

function rpcErrorMessage(error: { message?: string; code?: string } | null): string {
  const missing = messageForMissingMigration(error, RESULT_RESET_MIGRATION_UNAVAILABLE_MESSAGE);
  if (missing) return missing;

  const message = error?.message ?? "";
  if (/Not authorized|42501/i.test(message)) {
    return "Keine Berechtigung für Ergebnis-Korrekturen.";
  }
  if (/Stale row_version|40001/i.test(message)) {
    return "Der Spielstand hat sich geändert. Bitte Seite neu laden und erneut zurücksetzen.";
  }
  if (/abgeschlossen|check_violation/i.test(message)) {
    return "Das Turnier ist abgeschlossen. Bitte zuerst wiedereröffnen.";
  }
  if (/Confirmation required/i.test(message)) {
    return "Bitte die Zurücksetzung ausdrücklich bestätigen.";
  }
  return toUserFacingDbError("Die Ergebnis-Zurücksetzung ist fehlgeschlagen.", error);
}

export type ResetMatchResultActionResult = {
  error: string | null;
  code?: string | null;
  blocked?: DependentKnockoutConflict[];
  cascadeMatchIds?: string[];
};

/**
 * G2/G4/G5 — Admin-only single match reset to unplayed (not 0:0).
 * Helpers cannot call this (results.manage). Cascade for started KO deps
 * requires cascadeConfirmed === true.
 */
export async function resetMatchResultAction(
  tournamentId: string,
  matchId: string,
  expectedRowVersion: number,
  options: { cascadeConfirmed?: boolean } = {},
): Promise<ResetMatchResultActionResult> {
  const access = await requireResultsManage();
  if (access.error) {
    return { error: access.error, code: "forbidden" };
  }

  const loaded = await loadTournament(tournamentId);
  if (!loaded.tournament) {
    return { error: loaded.error, code: "not_found" };
  }

  const editable = await requireEditableTournament(tournamentId);
  if (editable.error) {
    return { error: editable.error, code: "locked" };
  }

  const stage = await getAdminTournamentStage(tournamentId);
  const plan = planSingleMatchResultReset({
    matchId,
    matches: stage.matches,
    cascadeConfirmed: options.cascadeConfirmed === true,
  });

  if (!plan.ok) {
    return {
      error: plan.message,
      code: plan.code,
      blocked: plan.blocked,
      cascadeMatchIds: plan.cascadeMatchIds,
    };
  }

  const supabase = await createClient();
  const clearSourceParticipants = plan.clearKnockoutParticipants.includes(plan.matchId);
  const { error: sourceError } = await supabase.rpc("reset_match_result_to_unplayed", {
    p_match_id: plan.matchId,
    p_expected_row_version: expectedRowVersion,
    p_clear_knockout_participants: clearSourceParticipants,
  });
  if (sourceError) {
    return { error: rpcErrorMessage(sourceError), code: "rpc" };
  }

  for (const dependentId of [
    ...new Set([...plan.cascadeMatchIds, ...plan.clearKnockoutParticipants]),
  ]) {
    if (dependentId === plan.matchId) continue;
    const dependent = stage.matches.find((match) => match.id === dependentId);
    if (!dependent) continue;
    const { error: depError } = await supabase.rpc("reset_match_result_to_unplayed", {
      p_match_id: dependentId,
      p_expected_row_version: dependent.rowVersion ?? 1,
      p_clear_knockout_participants: true,
    });
    if (depError) {
      return { error: rpcErrorMessage(depError), code: "rpc_cascade" };
    }
  }

  revalidateResultViews(loaded.tournament);
  return { error: null, cascadeMatchIds: plan.cascadeMatchIds };
}

export type ResetTournamentResultsActionResult = {
  error: string | null;
  code?: string | null;
  resetCount?: number;
  clearedKnockoutSlots?: number;
};

/**
 * G3/G5 — Full tournament result reset for re-sim. Preserves match IDs,
 * schedule, seeds, structure, sponsors, images, live URL. No schedule regen.
 */
export async function resetTournamentResultsAction(
  tournamentId: string,
  confirmed: boolean,
): Promise<ResetTournamentResultsActionResult> {
  const access = await requireResultsManage();
  if (access.error) {
    return { error: access.error, code: "forbidden" };
  }

  if (confirmed !== true) {
    return {
      error: "Die vollständige Ergebnis-Zurücksetzung erfordert eine Bestätigung.",
      code: "confirm_required",
    };
  }

  const loaded = await loadTournament(tournamentId);
  if (!loaded.tournament) {
    return { error: loaded.error, code: "not_found" };
  }

  const editable = await requireEditableTournament(tournamentId);
  if (editable.error) {
    return { error: editable.error, code: "locked" };
  }

  // Pure plan validates shape; RPC performs the atomic write.
  const stage = await getAdminTournamentStage(tournamentId);
  planFullTournamentResultReset(stage.matches);

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("reset_tournament_results_to_unplayed", {
    p_tournament_id: tournamentId,
    p_confirmed: true,
  });

  if (error) {
    return { error: rpcErrorMessage(error), code: "rpc" };
  }

  const payload = (data ?? {}) as {
    reset_count?: number;
    cleared_knockout_slots?: number;
  };

  revalidateResultViews(loaded.tournament);
  return {
    error: null,
    resetCount: payload.reset_count ?? 0,
    clearedKnockoutSlots: payload.cleared_knockout_slots ?? 0,
  };
}
