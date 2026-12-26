"use server";

import { revalidatePath } from "next/cache";
import { requireScheduleManage } from "@/lib/rbac/action-access";
import { requireEditableTournament } from "@/lib/db/require-editable-tournament";
import { createClient } from "@/lib/supabase/server";
import { getAdminTournamentStage } from "@/lib/db/schedule-queries";
import { toUserFacingDbError } from "@/lib/db/errors";
import { berlinWallTimeToIso, normalizeClock } from "@/lib/schedule/datetime";
import { readStoredCompetitionFormat } from "@/lib/db/competition-format-read";
import {
  findFreeWindows,
  previewMoveMatch,
  previewPartialOptimize,
  previewSwapFields,
  previewTeamSubstitution,
  type EmergencyMatchPatch,
  type EmergencyPreview,
} from "@/lib/schedule/emergency";
import { matchSideParticipantId } from "@/lib/schedule/admin";
import {
  EMERGENCY_WRITES_DISABLED_MESSAGE,
  isEmergencyScheduleWritesEnabled,
} from "@/lib/admin/ops-write-gates";
import {
  applyEmergencySchedulePatches,
  type EmergencyMembershipWrite,
  type EmergencyPatchWrite,
  type OpsRpcClient,
} from "@/lib/db/atomic-ops-writes";

export type EmergencyActionResult = {
  preview: EmergencyPreview | null;
  windows?: Array<{ fieldId: string; startIso: string; endIso: string }>;
  error: string | null;
  notice: string | null;
};

async function loadTournamentTiming(tournamentId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tournaments")
    .select("id, slug, date, start_time, match_duration_minutes, break_minutes, minimum_rest_minutes")
    .eq("id", tournamentId)
    .maybeSingle();
  if (error || !data) {
    return { tournament: null, error: toUserFacingDbError("Das Turnier wurde nicht gefunden.", error) };
  }
  return { tournament: data, error: null };
}

function revalidate(tournamentId: string, slug: string) {
  revalidatePath(`/admin/turniere/${tournamentId}/spielplan`);
  revalidatePath(`/admin/turniere/${tournamentId}/steuerung`);
  revalidatePath(`/turniere/${slug}`);
  revalidatePath("/live");
}

async function persistPatches(
  tournamentId: string,
  patches: EmergencyMatchPatch[],
  membership: EmergencyMembershipWrite | null = null,
): Promise<string | null> {
  if (!isEmergencyScheduleWritesEnabled()) {
    return EMERGENCY_WRITES_DISABLED_MESSAGE;
  }
  const supabase = await createClient();
  const stage = await getAdminTournamentStage(tournamentId);
  const writes: EmergencyPatchWrite[] = [];
  for (const patch of patches) {
    const current = stage.matches.find((match) => match.id === patch.matchId);
    if (!current) {
      return "Ein betroffenes Spiel wurde nicht gefunden. Es wurde nichts gespeichert.";
    }
    if (
      current.status === "live" ||
      current.status === "completed" ||
      current.status === "cancelled" ||
      current.pausedAt ||
      current.manualOverride
    ) {
      return "Ein betroffenes Spiel ist eingefroren. Es wurde nichts gespeichert.";
    }
    const write: EmergencyPatchWrite = {
      match_id: current.id,
      expected_row_version: current.rowVersion ?? 1,
    };
    if (patch.fieldId !== undefined) write.field_id = patch.fieldId;
    if (patch.scheduledAt !== undefined) write.scheduled_at = patch.scheduledAt;
    if (patch.homeApplicationId !== undefined) write.home_application_id = patch.homeApplicationId;
    if (patch.awayApplicationId !== undefined) write.away_application_id = patch.awayApplicationId;
    if (patch.homeExternalTeamId !== undefined) write.home_external_team_id = patch.homeExternalTeamId;
    if (patch.awayExternalTeamId !== undefined) write.away_external_team_id = patch.awayExternalTeamId;
    writes.push(write);
  }
  if (writes.length === 0) {
    return "Es wurde nichts gespeichert.";
  }
  return applyEmergencySchedulePatches(
    supabase as unknown as OpsRpcClient,
    tournamentId,
    writes,
    membership,
  );
}

export async function previewEmergencyMoveAction(
  tournamentId: string,
  matchId: string,
  fieldId: string,
  scheduledAtLocal: string,
): Promise<EmergencyActionResult> {
  const access = await requireScheduleManage();
  if (access.error) return { preview: null, error: access.error, notice: null };
  const loaded = await loadTournamentTiming(tournamentId);
  if (!loaded.tournament) return { preview: null, error: loaded.error, notice: null };
  const stage = await getAdminTournamentStage(tournamentId);
  const scheduledAt = scheduledAtLocal.includes("T")
    ? berlinWallTimeToIso(scheduledAtLocal.slice(0, 10), scheduledAtLocal.slice(11, 16))
    : scheduledAtLocal;
  const preview = previewMoveMatch({
    matches: stage.matches,
    fields: stage.fields,
    matchId,
    fieldId,
    scheduledAt,
    nowIso: new Date().toISOString(),
    minimumRestMinutes: loaded.tournament.minimum_rest_minutes ?? 15,
  });
  return { preview, error: preview.ok ? null : preview.reasons[0] ?? "Vorschau nicht zulässig.", notice: null };
}

export async function applyEmergencyMoveAction(
  tournamentId: string,
  matchId: string,
  fieldId: string,
  scheduledAtLocal: string,
  confirm: boolean,
): Promise<EmergencyActionResult> {
  if (confirm !== true) {
    return { preview: null, error: "Bitte die Vorschau ausdrücklich bestätigen.", notice: null };
  }
  if (!isEmergencyScheduleWritesEnabled()) {
    return { preview: null, error: EMERGENCY_WRITES_DISABLED_MESSAGE, notice: null };
  }
  const previewed = await previewEmergencyMoveAction(tournamentId, matchId, fieldId, scheduledAtLocal);
  if (!previewed.preview?.ok) {
    return previewed;
  }
  const editable = await requireEditableTournament(tournamentId);
  if (editable.error) return { preview: previewed.preview, error: editable.error, notice: null };
  const persistError = await persistPatches(tournamentId, previewed.preview.patches);
  if (persistError) return { preview: previewed.preview, error: persistError, notice: null };
  const loaded = await loadTournamentTiming(tournamentId);
  if (loaded.tournament) revalidate(tournamentId, loaded.tournament.slug);
  return { preview: previewed.preview, error: null, notice: "Spiel wurde verschoben." };
}

export async function previewEmergencySwapAction(
  tournamentId: string,
  matchIdA: string,
  matchIdB: string,
): Promise<EmergencyActionResult> {
  const access = await requireScheduleManage();
  if (access.error) return { preview: null, error: access.error, notice: null };
  const loaded = await loadTournamentTiming(tournamentId);
  if (!loaded.tournament) return { preview: null, error: loaded.error, notice: null };
  const stage = await getAdminTournamentStage(tournamentId);
  const preview = previewSwapFields({
    matches: stage.matches,
    fields: stage.fields,
    matchIdA,
    matchIdB,
    nowIso: new Date().toISOString(),
    minimumRestMinutes: loaded.tournament.minimum_rest_minutes ?? 15,
  });
  return { preview, error: preview.ok ? null : preview.reasons[0] ?? "Tausch nicht zulässig.", notice: null };
}

export async function applyEmergencySwapAction(
  tournamentId: string,
  matchIdA: string,
  matchIdB: string,
  confirm: boolean,
): Promise<EmergencyActionResult> {
  if (confirm !== true) {
    return { preview: null, error: "Bitte die Vorschau ausdrücklich bestätigen.", notice: null };
  }
  if (!isEmergencyScheduleWritesEnabled()) {
    return { preview: null, error: EMERGENCY_WRITES_DISABLED_MESSAGE, notice: null };
  }
  const previewed = await previewEmergencySwapAction(tournamentId, matchIdA, matchIdB);
  if (!previewed.preview?.ok) return previewed;
  const editable = await requireEditableTournament(tournamentId);
  if (editable.error) return { preview: previewed.preview, error: editable.error, notice: null };
  const persistError = await persistPatches(tournamentId, previewed.preview.patches);
  if (persistError) return { preview: previewed.preview, error: persistError, notice: null };
  const loaded = await loadTournamentTiming(tournamentId);
  if (loaded.tournament) revalidate(tournamentId, loaded.tournament.slug);
  return { preview: previewed.preview, error: null, notice: "Felder wurden getauscht." };
}

export async function previewEmergencySubstituteAction(
  tournamentId: string,
  fromParticipantId: string,
  toParticipantId: string,
): Promise<EmergencyActionResult> {
  const access = await requireScheduleManage();
  if (access.error) return { preview: null, error: access.error, notice: null };
  const loaded = await loadTournamentTiming(tournamentId);
  if (!loaded.tournament) return { preview: null, error: loaded.error, notice: null };
  const stage = await getAdminTournamentStage(tournamentId);
  const toRef = stage.participantRefById[toParticipantId] ?? stage.participantRefById[toParticipantId.replace(/^(application|external):/, "")];
  if (!toRef) {
    return { preview: null, error: "Die Ersatzmannschaft ist kein bestätigter Teilnehmer.", notice: null };
  }
  const preview = previewTeamSubstitution({
    matches: stage.matches,
    fields: stage.fields,
    fromParticipantId,
    toApplicationId: toRef.applicationId,
    toExternalTeamId: toRef.externalTeamId,
    nowIso: new Date().toISOString(),
    minimumRestMinutes: loaded.tournament.minimum_rest_minutes ?? 15,
  });
  return { preview, error: preview.ok ? null : preview.reasons[0] ?? "Ersatz nicht zulässig.", notice: null };
}

export async function applyEmergencySubstituteAction(
  tournamentId: string,
  fromParticipantId: string,
  toParticipantId: string,
  confirm: boolean,
): Promise<EmergencyActionResult> {
  if (confirm !== true) {
    return { preview: null, error: "Bitte die Vorschau ausdrücklich bestätigen.", notice: null };
  }
  if (!isEmergencyScheduleWritesEnabled()) {
    return { preview: null, error: EMERGENCY_WRITES_DISABLED_MESSAGE, notice: null };
  }
  const previewed = await previewEmergencySubstituteAction(tournamentId, fromParticipantId, toParticipantId);
  if (!previewed.preview?.ok) return previewed;
  const editable = await requireEditableTournament(tournamentId);
  if (editable.error) return { preview: previewed.preview, error: editable.error, notice: null };

  const stage = await getAdminTournamentStage(tournamentId);
  const fromBare = fromParticipantId.replace(/^(application|external):/, "");
  const toRef = stage.participantRefById[toParticipantId] ?? stage.participantRefById[toParticipantId.replace(/^(application|external):/, "")];
  let membership: EmergencyMembershipWrite | null = null;
  if (toRef) {
    const supabase = await createClient();
    const groupId = stage.groupIdByApplicationId[fromBare] ?? stage.groupIdByApplicationId[fromParticipantId];
    if (groupId) {
      const { data: members, error: memberError } = await supabase
        .from("tournament_group_members")
        .select("id, application_id, external_team_id")
        .eq("group_id", groupId);
      if (memberError) {
        return {
          preview: previewed.preview,
          error: toUserFacingDbError("Die Gruppenzugehörigkeit konnte nicht gelesen werden. Es wurde nichts gespeichert.", memberError),
          notice: null,
        };
      }
      const current = (members ?? []).find(
        (member) => member.application_id === fromBare || member.external_team_id === fromBare,
      );
      if (!current) {
        return {
          preview: previewed.preview,
          error: "Die Gruppenzugehörigkeit der zu ersetzenden Mannschaft wurde nicht gefunden. Es wurde nichts gespeichert.",
          notice: null,
        };
      }
      membership = {
        member_id: current.id,
        application_id: toRef.applicationId,
        external_team_id: toRef.externalTeamId,
      };
    }
  }

  const persistError = await persistPatches(tournamentId, previewed.preview.patches, membership);
  if (persistError) return { preview: previewed.preview, error: persistError, notice: null };

  const loaded = await loadTournamentTiming(tournamentId);
  if (loaded.tournament) revalidate(tournamentId, loaded.tournament.slug);
  return {
    preview: previewed.preview,
    error: null,
    notice: "Mannschaft ersetzt. Zeiten, Felder und Gegner bleiben. Zahlungen und Ergebnisse wurden nicht übertragen.",
  };
}

export async function listEmergencyWindowsAction(tournamentId: string): Promise<EmergencyActionResult> {
  const access = await requireScheduleManage();
  if (access.error) return { preview: null, error: access.error, notice: null };
  const loaded = await loadTournamentTiming(tournamentId);
  if (!loaded.tournament) return { preview: null, error: loaded.error, notice: null };
  const stage = await getAdminTournamentStage(tournamentId);
  const start = berlinWallTimeToIso(loaded.tournament.date, normalizeClock(loaded.tournament.start_time, "09:00"));
  const endMs = Date.parse(start) + 12 * 60 * 60_000;
  const windows = findFreeWindows({
    matches: stage.matches,
    fields: stage.fields,
    durationMinutes: loaded.tournament.match_duration_minutes ?? 12,
    dayStartIso: start,
    dayEndIso: new Date(endMs).toISOString(),
  });
  return { preview: null, windows, error: null, notice: `${windows.length} freie Fenster gefunden.` };
}

export async function previewEmergencyPartialOptimizeAction(
  tournamentId: string,
  selectedMatchIds: string[],
): Promise<EmergencyActionResult> {
  const access = await requireScheduleManage();
  if (access.error) return { preview: null, error: access.error, notice: null };
  const loaded = await loadTournamentTiming(tournamentId);
  if (!loaded.tournament) return { preview: null, error: loaded.error, notice: null };
  const stage = await getAdminTournamentStage(tournamentId);
  const formatRead = await readStoredCompetitionFormat(tournamentId);
  const raw = formatRead.status === "ok" ? formatRead.competitionFormat : null;
  const format =
    raw === "round-robin" || raw === "groups-knockout" || raw === "champions-league" || raw === "bambini"
      ? raw
      : null;
  const preview = previewPartialOptimize({
    format,
    matches: stage.matches,
    fields: stage.fields,
    selectedMatchIds,
    startIso: berlinWallTimeToIso(loaded.tournament.date, normalizeClock(loaded.tournament.start_time, "09:00")),
    durationMinutes: loaded.tournament.match_duration_minutes ?? 12,
    breakMinutes: loaded.tournament.break_minutes ?? 3,
    minimumRestMinutes: loaded.tournament.minimum_rest_minutes ?? 15,
    nowIso: new Date().toISOString(),
  });
  return { preview, error: preview.ok ? null : preview.reasons[0] ?? "Teiloptimierung nicht zulässig.", notice: null };
}

export async function applyEmergencyPartialOptimizeAction(
  tournamentId: string,
  selectedMatchIds: string[],
  confirm: boolean,
): Promise<EmergencyActionResult> {
  if (confirm !== true) {
    return { preview: null, error: "Bitte die Vorschau ausdrücklich bestätigen.", notice: null };
  }
  if (!isEmergencyScheduleWritesEnabled()) {
    return { preview: null, error: EMERGENCY_WRITES_DISABLED_MESSAGE, notice: null };
  }
  const previewed = await previewEmergencyPartialOptimizeAction(tournamentId, selectedMatchIds);
  if (!previewed.preview?.ok) return previewed;
  const editable = await requireEditableTournament(tournamentId);
  if (editable.error) return { preview: previewed.preview, error: editable.error, notice: null };
  const persistError = await persistPatches(tournamentId, previewed.preview.patches);
  if (persistError) return { preview: previewed.preview, error: persistError, notice: null };
  const loaded = await loadTournamentTiming(tournamentId);
  if (loaded.tournament) revalidate(tournamentId, loaded.tournament.slug);
  return { preview: previewed.preview, error: null, notice: "Ausgewählte offene Spiele wurden angepasst." };
}

void matchSideParticipantId;
