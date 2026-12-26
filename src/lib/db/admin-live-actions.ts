"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAnyPermissionAccess } from "@/lib/rbac/action-access";
import { isMissingRelationError, toUserFacingDbError } from "@/lib/db/errors";
import { runPostFinishKnockoutControl } from "@/lib/db/knockout-post-finish";
import {
  messageForMissingMigration,
  MIGRATION_UNAVAILABLE_HINT,
} from "@/lib/control/migration-unavailable";
import { parseCompetitionFormat } from "@/lib/schedule/competition-config";
import { tournamentScoringEnabled } from "@/lib/schedule/tournament-navigation";

/**
 * Release 7.1 — Admin live match control (same status truth as helper RPCs).
 * AuthZ: results.manage OR schedule.manage. Optimistic row_version.
 */

async function assertAdminScoringAllowed(tournamentId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("tournaments")
    .select("competition_format, age_group, play_format")
    .eq("id", tournamentId)
    .maybeSingle();
  if (!data) {
    return "Das Turnier wurde nicht gefunden.";
  }
  const parsed = parseCompetitionFormat(data.competition_format ?? null);
  if (
    !tournamentScoringEnabled({
      competitionFormat: parsed.ok ? parsed.format : null,
      ageGroup: data.age_group,
      playFormat: data.play_format,
    })
  ) {
    return "In diesem Bambini-/Kinderfestival-Modus sind keine Ergebniswertungen erlaubt.";
  }
  return null;
}

export type AdminLiveActionCode =
  | "ok"
  | "unauthorized"
  | "conflict"
  | "locked"
  | "invalid"
  | "field_busy"
  | "unavailable"
  | "error";

export type AdminLiveActionResult = {
  error: string | null;
  code: AdminLiveActionCode;
  rowVersion?: number;
};

const CONFLICT_ERROR =
  "Das Spiel wurde zwischenzeitlich geändert. Bitte Seite neu laden und erneut versuchen.";
const FIELD_BUSY_ERROR =
  "Auf diesem Feld läuft bereits ein Spiel. Bitte zuerst beenden oder pausiertes Spiel fortsetzen.";

function fail(code: AdminLiveActionCode, error: string): AdminLiveActionResult {
  return { error, code };
}

function mapRpcError(error: { message?: string; code?: string }): AdminLiveActionResult {
  const missing = messageForMissingMigration(error, MIGRATION_UNAVAILABLE_HINT);
  if (missing) return fail("unavailable", missing);

  const message = error.message ?? "";
  if (error.code === "40001" || message.includes("Row version conflict")) {
    return fail("conflict", CONFLICT_ERROR);
  }
  if (message.includes("Field already has an active match")) {
    return fail("field_busy", FIELD_BUSY_ERROR);
  }
  if (error.code === "42501" || /Not authorized/i.test(message)) {
    return fail("unauthorized", "Keine Berechtigung für die Live-Steuerung.");
  }
  if (
    error.code === "23514" ||
    message.includes("Steuerung ist gesperrt") ||
    message.includes("Tournament locked")
  ) {
    return fail("locked", "Das Turnier ist abgeschlossen. Steuerung ist gesperrt.");
  }
  if (message.includes("Match is not live")) {
    return fail("invalid", "Das Spiel läuft nicht (mehr).");
  }
  if (message.includes("cannot be started")) {
    return fail("invalid", "Das Spiel kann nicht gestartet werden.");
  }
  if (message.includes("cannot be finished") || message.includes("Match cannot be finished")) {
    return fail("invalid", "Das Spiel kann nicht beendet werden.");
  }
  if (error.code === "22023") {
    return fail("invalid", "Ungültige Eingabe.");
  }
  return fail("error", toUserFacingDbError("Die Aktion konnte nicht gespeichert werden.", error));
}

function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}

function isRowVersion(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1;
}

function isScore(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= 99
  );
}

function rowVersionFrom(data: unknown): number | undefined {
  const value = (data as { row_version?: unknown } | null)?.row_version;
  return typeof value === "number" ? value : undefined;
}

async function requireLiveControl() {
  return requireAnyPermissionAccess(["results.manage", "schedule.manage"]);
}

function revalidateLiveSurfaces(tournamentId: string) {
  revalidatePath(`/admin/turniere/${tournamentId}/ergebnisse`);
  revalidatePath(`/admin/turniere/${tournamentId}/steuerung`);
  revalidatePath(`/admin/turniere/${tournamentId}`);
  revalidatePath("/live");
  revalidatePath("/", "layout");
}

export async function isAdminLiveControlReady(): Promise<boolean> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_start_match", {
    p_match_id: "00000000-0000-0000-0000-000000000000",
    p_expected_row_version: 1,
  });
  if (!error) return true;
  return !isMissingRelationError(error);
}

export async function adminStartMatchAction(
  tournamentId: string,
  matchId: string,
  expectedRowVersion: number,
): Promise<AdminLiveActionResult> {
  if (!isUuid(tournamentId) || !isUuid(matchId) || !isRowVersion(expectedRowVersion)) {
    return fail("invalid", "Ungültige Eingabe.");
  }
  await requireLiveControl();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_start_match", {
    p_match_id: matchId,
    p_expected_row_version: expectedRowVersion,
  });
  if (error) return mapRpcError(error);
  revalidateLiveSurfaces(tournamentId);
  return { error: null, code: "ok", rowVersion: rowVersionFrom(data) };
}

export async function adminPauseResumeMatchAction(
  tournamentId: string,
  matchId: string,
  expectedRowVersion: number,
  pause: boolean,
): Promise<AdminLiveActionResult> {
  if (
    !isUuid(tournamentId) ||
    !isUuid(matchId) ||
    !isRowVersion(expectedRowVersion) ||
    typeof pause !== "boolean"
  ) {
    return fail("invalid", "Ungültige Eingabe.");
  }
  await requireLiveControl();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_pause_resume_match", {
    p_match_id: matchId,
    p_expected_row_version: expectedRowVersion,
    p_pause: pause,
  });
  if (error) return mapRpcError(error);
  revalidateLiveSurfaces(tournamentId);
  return { error: null, code: "ok", rowVersion: rowVersionFrom(data) };
}

export async function adminSetLiveScoreAction(
  tournamentId: string,
  matchId: string,
  expectedRowVersion: number,
  liveHomeScore: number,
  liveAwayScore: number,
): Promise<AdminLiveActionResult> {
  if (
    !isUuid(tournamentId) ||
    !isUuid(matchId) ||
    !isRowVersion(expectedRowVersion) ||
    !isScore(liveHomeScore) ||
    !isScore(liveAwayScore)
  ) {
    return fail("invalid", "Bitte gültige Tore (0–99) eintragen.");
  }
  await requireLiveControl();
  const scoringGate = await assertAdminScoringAllowed(tournamentId);
  if (scoringGate) {
    return fail("locked", scoringGate);
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_set_live_score", {
    p_match_id: matchId,
    p_expected_row_version: expectedRowVersion,
    p_live_home_score: liveHomeScore,
    p_live_away_score: liveAwayScore,
    p_live_home_penalties: null,
    p_live_away_penalties: null,
  });
  if (error) return mapRpcError(error);
  revalidateLiveSurfaces(tournamentId);
  return { error: null, code: "ok", rowVersion: rowVersionFrom(data) };
}

export async function adminFinishLiveMatchAction(
  tournamentId: string,
  matchId: string,
  expectedRowVersion: number,
  homeScore: number,
  awayScore: number,
): Promise<AdminLiveActionResult> {
  if (
    !isUuid(tournamentId) ||
    !isUuid(matchId) ||
    !isRowVersion(expectedRowVersion) ||
    !isScore(homeScore) ||
    !isScore(awayScore)
  ) {
    return fail("invalid", "Ungültige Eingabe.");
  }
  await requireLiveControl();
  const scoringGate = await assertAdminScoringAllowed(tournamentId);
  if (scoringGate) {
    return fail("locked", scoringGate);
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("finish_live_match_result", {
    p_match_id: matchId,
    p_expected_row_version: expectedRowVersion,
    p_home_score: homeScore,
    p_away_score: awayScore,
    p_decided_by: "regular",
    p_home_penalties: null,
    p_away_penalties: null,
  });
  if (error) return mapRpcError(error);

  try {
    const knockout = await runPostFinishKnockoutControl({
      tournamentId,
      matchId,
      client: supabase,
    });
    if (knockout.error) {
      revalidateLiveSurfaces(tournamentId);
      return fail("error", knockout.error);
    }
  } catch {
    revalidateLiveSurfaces(tournamentId);
    return fail(
      "error",
      "Das Ergebnis ist gespeichert. Die K.-o.-Übernahme konnte nicht abgeschlossen werden. Bitte erneut versuchen.",
    );
  }

  revalidateLiveSurfaces(tournamentId);
  return { error: null, code: "ok", rowVersion: rowVersionFrom(data) };
}
