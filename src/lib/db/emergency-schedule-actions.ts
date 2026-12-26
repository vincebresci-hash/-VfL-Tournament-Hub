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
): Promise<string | null> {
  const supabase = await createClient();
  const stage = await getAdminTournamentStage(tournamentId);
  const snapshots = patches.map((patch) => {
    const current = stage.matches.find((match) => match.id === patch.matchId);
    return { patch, current };
  });
  if (snapshots.some((row) => !row.current)) {
    return "Ein betroffenes Spiel wurde nicht gefunden. Es wurde nichts gespeichert.";
  }

  const written: string[] = [];
  for (const row of snapshots) {
    const current = row.current!;
    const update: {
      field_id?: string | null;
      scheduled_at?: string | null;
      home_application_id?: string | null;
      away_application_id?: string | null;
      home_external_team_id?: string | null;
      away_external_team_id?: string | null;
    } = {};
    if (row.patch.fieldId !== undefined) update.field_id = row.patch.fieldId;
    if (row.patch.scheduledAt !== undefined) update.scheduled_at = row.patch.scheduledAt;
    if (row.patch.homeApplicationId !== undefined) update.home_application_id = row.patch.homeApplicationId;
    if (row.patch.awayApplicationId !== undefined) update.away_application_id = row.patch.awayApplicationId;
    if (row.patch.homeExternalTeamId !== undefined) update.home_external_team_id = row.patch.homeExternalTeamId;
    if (row.patch.awayExternalTeamId !== undefined) update.away_external_team_id = row.patch.awayExternalTeamId;
    const { error } = await supabase
      .from("tournament_matches")
      .update(update)
      .eq("id", current.id)
      .eq("tournament_id", tournamentId);
    if (error) {
      for (const doneId of written) {
        const original = stage.matches.find((match) => match.id === doneId);
        if (!original) continue;
        await supabase
          .from("tournament_matches")
          .update({
            field_id: original.fieldId,
            scheduled_at: original.scheduledAt,
            home_application_id: original.homeApplicationId,
            away_application_id: original.awayApplicationId,
            home_external_team_id: original.homeExternalTeamId ?? null,
            away_external_team_id: original.awayExternalTeamId ?? null,
          })
          .eq("id", original.id)
          .eq("tournament_id", tournamentId);
      }
      return toUserFacingDbError("Die Änderung konnte nicht vollständig gespeichert werden. Der vorherige Stand wurde wiederhergestellt.", error);
    }
    written.push(current.id);
  }
  return null;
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
  const previewed = await previewEmergencySubstituteAction(tournamentId, fromParticipantId, toParticipantId);
  if (!previewed.preview?.ok) return previewed;
  const editable = await requireEditableTournament(tournamentId);
  if (editable.error) return { preview: previewed.preview, error: editable.error, notice: null };

  const persistError = await persistPatches(tournamentId, previewed.preview.patches);
  if (persistError) return { preview: previewed.preview, error: persistError, notice: null };

  const stage = await getAdminTournamentStage(tournamentId);
  const fromBare = fromParticipantId.replace(/^(application|external):/, "");
  const toRef = stage.participantRefById[toParticipantId] ?? stage.participantRefById[toParticipantId.replace(/^(application|external):/, "")];
  if (toRef) {
    const supabase = await createClient();
    const groupId = stage.groupIdByApplicationId[fromBare] ?? stage.groupIdByApplicationId[fromParticipantId];
    if (groupId) {
      const { data: members } = await supabase
        .from("tournament_group_members")
        .select("id, application_id, external_team_id")
        .eq("group_id", groupId);
      const current = (members ?? []).find(
        (member) => member.application_id === fromBare || member.external_team_id === fromBare,
      );
      if (current) {
        await supabase
          .from("tournament_group_members")
          .update({
            application_id: toRef.applicationId,
            external_team_id: toRef.externalTeamId,
          })
          .eq("id", current.id);
      }
    }
  }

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
