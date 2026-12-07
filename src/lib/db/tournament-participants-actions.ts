"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  requireApplicationsManage,
  requireTeamsManage,
  requireTournamentsView,
} from "@/lib/rbac/action-access";
import {
  canConfirmExternalTeams,
  countConfirmedParticipants,
} from "@/lib/mein-turnierplan-participants";
import { getTournamentParticipants } from "@/lib/db/tournament-participants-queries";
import {
  assertParticipantMembershipMutationAllowed,
  deleteTournamentOwnedGroupMembership,
} from "@/lib/db/tournament-participant-membership";
import { canProceedParticipantExitAfterMembershipCleanup } from "@/lib/tournament-participant-membership";
import type { TournamentParticipant } from "@/lib/tournament-participants";
import {
  buildApplyLogoUrlOnlyState,
  buildClearCustomLogoState,
  buildUnlinkHubClubState,
  selectTeamsForLogoApply,
} from "@/lib/tournament-participant-logos";
import {
  buildApplicationLogoObjectPath,
  buildExternalTeamLogoObjectPath,
  deleteManagedClubLogoIfOwned,
  getFormDataUploadFile,
  resolveClubLogoMimeType,
  uploadClubLogoFile,
} from "@/lib/storage/club-logos";
import { participantDisplayNameWriteBlockedMessage } from "@/lib/db/participant-display-name-compat";

async function loadTournamentMeta(tournamentId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tournaments")
    .select("id, slug, max_teams")
    .eq("id", tournamentId)
    .maybeSingle();

  if (error || !data) {
    return { tournament: null, error: "Das Turnier wurde nicht gefunden." };
  }

  return { tournament: data, error: null };
}

function revalidateTournamentPaths(slug: string, tournamentId: string) {
  revalidatePath("/admin");
  revalidatePath("/admin/turniere");
  revalidatePath(`/admin/turniere/${tournamentId}`);
  revalidatePath(`/admin/turniere/${tournamentId}/gruppen`);
  revalidatePath(`/admin/turniere/${tournamentId}/spielplan`);
  revalidatePath(`/admin/turniere/${tournamentId}/spielplan/pdf`);
  revalidatePath(`/admin/turniere/${tournamentId}/ko-runde`);
  revalidatePath(`/admin/turniere/${tournamentId}/ergebnisse`);
  revalidatePath(`/admin/turniere/${tournamentId}/steuerung`);
  revalidatePath(`/turniere/${slug}`);
  revalidatePath("/turniere");
  revalidatePath("/live");
  revalidatePath(`/live/${tournamentId}`);
}

async function assertCapacityForNewManualTeam(tournamentId: string, maxTeams: number | null) {
  const supabase = await createClient();
  const [applicationsResult, externalResult] = await Promise.all([
    supabase
      .from("applications")
      .select("id")
      .eq("tournament_id", tournamentId)
      .eq("status", "accepted"),
    supabase
      .from("tournament_external_teams")
      .select("application_id, participation_status, external_active")
      .eq("tournament_id", tournamentId),
  ]);

  const current = countConfirmedParticipants({
    acceptedApplicationIds: (applicationsResult.data ?? []).map((row) => String(row.id)),
    externalTeams: (externalResult.data ?? []).map((row) => ({
      participationStatus: String(row.participation_status ?? "detected"),
      externalActive: row.external_active !== false,
      applicationId: row.application_id ? String(row.application_id) : null,
    })),
  });

  const gate = canConfirmExternalTeams({
    maxTeams,
    currentConfirmedCount: current,
    acceptedApplicationIds: (applicationsResult.data ?? []).map((row) => String(row.id)),
    teamsToConfirm: [
      {
        participationStatus: "detected",
        externalActive: true,
        applicationId: null,
      },
    ],
  });

  if (!gate.ok) {
    return gate.error ?? "Kapazität überschritten.";
  }

  return null;
}

async function syncExternalTeamGroupMembership(
  tournamentId: string,
  externalTeamId: string,
  groupId: string | null,
) {
  const supabase = await createClient();

  await supabase
    .from("tournament_group_members")
    .delete()
    .eq("external_team_id", externalTeamId);

  if (!groupId) {
    return null;
  }

  const groupResult = await supabase
    .from("tournament_groups")
    .select("id")
    .eq("id", groupId)
    .eq("tournament_id", tournamentId)
    .maybeSingle();

  if (!groupResult.data) {
    return "Die gewählte Gruppe wurde nicht gefunden.";
  }

  const { error } = await supabase.from("tournament_group_members").insert({
    group_id: groupId,
    application_id: null,
    external_team_id: externalTeamId,
  });

  if (error) {
    return "Die Gruppenzuordnung konnte nicht gespeichert werden.";
  }

  return null;
}

export async function getTournamentParticipantsAction(
  tournamentId: string,
): Promise<{ error: string | null; participants: TournamentParticipant[] }> {
  const access = await requireTournamentsView();
  if (access.error) {
    return { error: access.error, participants: [] };
  }

  const participants = await getTournamentParticipants(tournamentId);
  return { error: null, participants };
}

export async function addManualTournamentParticipantAction(input: {
  tournamentId: string;
  clubName: string;
  teamName: string;
  ageGroup?: string | null;
  birthYear?: number | null;
  groupId?: string | null;
  clubId?: string | null;
  logoUrl?: string | null;
}): Promise<{ error: string | null; notice: string | null }> {
  const access = await requireTeamsManage();
  if (access.error) {
    return { error: access.error, notice: null };
  }

  const loaded = await loadTournamentMeta(input.tournamentId);
  if (!loaded.tournament) {
    return { error: loaded.error, notice: null };
  }

  let clubName = input.clubName.trim();
  const teamName = input.teamName.trim();
  if (!clubName || !teamName) {
    return { error: "Vereinsname und Teamname sind erforderlich.", notice: null };
  }

  const capacityError = await assertCapacityForNewManualTeam(
    input.tournamentId,
    loaded.tournament.max_teams,
  );
  if (capacityError) {
    return { error: capacityError, notice: null };
  }

  const supabase = await createClient();
  const clubId = input.clubId?.trim() || null;
  const logoUrl = input.logoUrl?.trim() || null;

  if (clubId) {
    const { data: club } = await supabase
      .from("clubs")
      .select("id, name, logo_url")
      .eq("id", clubId)
      .maybeSingle();

    if (!club) {
      return { error: "Der gewählte Hub-Verein wurde nicht gefunden.", notice: null };
    }

    // Release 7.0.2: club_id wins — never persist a mismatched free-text club_name.
    clubName = String(club.name).trim() || clubName;
  }

  if (logoUrl && !(logoUrl.startsWith("https://") || logoUrl.startsWith("http://") || logoUrl.startsWith("/"))) {
    return { error: "Die Logo-URL ist ungültig.", notice: null };
  }

  const externalId = randomUUID();
  const displayName = `${clubName} · ${teamName}`;

  const { data, error } = await supabase
    .from("tournament_external_teams")
    .insert({
      tournament_id: input.tournamentId,
      external_source: "manual",
      external_id: externalId,
      name: displayName,
      club_name: clubName,
      team_name: teamName,
      age_group: input.ageGroup?.trim() || null,
      birth_year: input.birthYear ?? null,
      club_id: clubId,
      logo_url: logoUrl,
      logo_manual_override: Boolean(logoUrl || clubId),
      participation_status: "confirmed",
      external_active: true,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { error: "Das manuelle Team konnte nicht angelegt werden.", notice: null };
  }

  const groupError = await syncExternalTeamGroupMembership(
    input.tournamentId,
    String(data.id),
    input.groupId ?? null,
  );
  if (groupError) {
    return { error: groupError, notice: null };
  }

  revalidateTournamentPaths(loaded.tournament.slug, loaded.tournament.id);
  return { error: null, notice: `Teilnehmer „${displayName}“ wurde hinzugefügt.` };
}

export async function updateManualTournamentParticipantAction(input: {
  tournamentId: string;
  externalTeamId: string;
  clubName: string;
  teamName: string;
  ageGroup?: string | null;
  birthYear?: number | null;
  groupId?: string | null;
  clubId?: string | null;
  logoUrl?: string | null;
}): Promise<{ error: string | null; notice: string | null }> {
  const access = await requireTeamsManage();
  if (access.error) {
    return { error: access.error, notice: null };
  }

  const loaded = await loadTournamentMeta(input.tournamentId);
  if (!loaded.tournament) {
    return { error: loaded.error, notice: null };
  }

  const clubName = input.clubName.trim();
  const teamName = input.teamName.trim();
  if (!clubName || !teamName) {
    return { error: "Vereinsname und Teamname sind erforderlich.", notice: null };
  }

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("tournament_external_teams")
    .select("id, external_source")
    .eq("id", input.externalTeamId)
    .eq("tournament_id", input.tournamentId)
    .maybeSingle();

  if (!existing || existing.external_source !== "manual") {
    return { error: "Nur manuelle Teilnehmer können hier bearbeitet werden.", notice: null };
  }

  const clubId = input.clubId?.trim() || null;
  const logoUrl = input.logoUrl?.trim() || null;
  let resolvedClubName = clubName;

  if (clubId) {
    const { data: club } = await supabase
      .from("clubs")
      .select("id, name")
      .eq("id", clubId)
      .maybeSingle();
    if (!club) {
      return { error: "Der gewählte Hub-Verein wurde nicht gefunden.", notice: null };
    }
    resolvedClubName = String(club.name).trim() || clubName;
  }

  if (logoUrl && !(logoUrl.startsWith("https://") || logoUrl.startsWith("http://") || logoUrl.startsWith("/"))) {
    return { error: "Die Logo-URL ist ungültig.", notice: null };
  }

  const { error } = await supabase
    .from("tournament_external_teams")
    .update({
      club_name: resolvedClubName,
      team_name: teamName,
      name: `${resolvedClubName} · ${teamName}`,
      age_group: input.ageGroup?.trim() || null,
      birth_year: input.birthYear ?? null,
      club_id: clubId,
      logo_url: logoUrl,
      logo_manual_override: Boolean(logoUrl || clubId),
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.externalTeamId);

  if (error) {
    return { error: "Der Teilnehmer konnte nicht aktualisiert werden.", notice: null };
  }

  const groupError = await syncExternalTeamGroupMembership(
    input.tournamentId,
    input.externalTeamId,
    input.groupId ?? null,
  );
  if (groupError) {
    return { error: groupError, notice: null };
  }

  revalidateTournamentPaths(loaded.tournament.slug, loaded.tournament.id);
  return { error: null, notice: "Manueller Teilnehmer wurde aktualisiert." };
}

export async function deactivateManualTournamentParticipantAction(input: {
  tournamentId: string;
  externalTeamId: string;
}): Promise<{ error: string | null; notice: string | null }> {
  const access = await requireTeamsManage();
  if (access.error) {
    return { error: access.error, notice: null };
  }

  const loaded = await loadTournamentMeta(input.tournamentId);
  if (!loaded.tournament) {
    return { error: loaded.error, notice: null };
  }

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("tournament_external_teams")
    .select("id, external_source")
    .eq("id", input.externalTeamId)
    .eq("tournament_id", input.tournamentId)
    .maybeSingle();

  if (!existing || existing.external_source !== "manual") {
    return { error: "Nur manuelle Teilnehmer können hier deaktiviert werden.", notice: null };
  }

  // Leaving confirmed set: match gate + membership-first cleanup.
  const mutationGate = await assertParticipantMembershipMutationAllowed(input.tournamentId);
  if (!mutationGate.tournament) {
    return { error: mutationGate.error, notice: null };
  }

  const membership = await deleteTournamentOwnedGroupMembership({
    tournamentId: input.tournamentId,
    externalTeamId: input.externalTeamId,
  });
  if (!canProceedParticipantExitAfterMembershipCleanup(membership)) {
    return {
      error:
        membership.error ??
        "Die Gruppenzuordnung konnte nicht entfernt werden. Der Teilnehmerstatus wurde nicht geändert.",
      notice: null,
    };
  }

  const { error } = await supabase
    .from("tournament_external_teams")
    .update({
      external_active: false,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.externalTeamId);

  if (error) {
    return { error: "Der Teilnehmer konnte nicht deaktiviert werden.", notice: null };
  }

  revalidateTournamentPaths(loaded.tournament.slug, loaded.tournament.id);
  return { error: null, notice: "Manueller Teilnehmer wurde deaktiviert." };
}

async function loadExternalTeamForLogoEdit(tournamentId: string, externalTeamId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tournament_external_teams")
    .select(
      "id, tournament_id, external_source, name, club_name, team_name, club_id, logo_url, logo_manual_override, participation_status, external_active",
    )
    .eq("id", externalTeamId)
    .eq("tournament_id", tournamentId)
    .maybeSingle();

  if (error || !data) {
    return { team: null, error: "Das Team wurde nicht gefunden." };
  }

  return { team: data, error: null };
}

export async function updateExternalTeamLogoAction(input: {
  tournamentId: string;
  externalTeamId: string;
  mode: "hub-club" | "unlink-hub" | "upload" | "url" | "remove";
  clubId?: string | null;
  logoUrl?: string | null;
  logoFile?: File | null;
}): Promise<{ error: string | null; notice: string | null }> {
  const access = await requireTeamsManage();
  if (access.error) {
    return { error: access.error, notice: null };
  }

  const loaded = await loadTournamentMeta(input.tournamentId);
  if (!loaded.tournament) {
    return { error: loaded.error, notice: null };
  }

  const existing = await loadExternalTeamForLogoEdit(input.tournamentId, input.externalTeamId);
  if (!existing.team) {
    return { error: existing.error, notice: null };
  }

  const supabase = await createClient();
  const currentClubId = existing.team.club_id ? String(existing.team.club_id) : null;
  const currentLogoUrl = existing.team.logo_url ? String(existing.team.logo_url) : null;
  const previousLogoUrl = currentLogoUrl;

  let patch: {
    club_id?: string | null;
    logo_url?: string | null;
    logo_manual_override: true;
    updated_at: string;
  } = {
    logo_manual_override: true,
    updated_at: new Date().toISOString(),
  };
  let notice = "Logo wurde gespeichert.";

  if (input.mode === "remove") {
    const state = buildClearCustomLogoState(currentClubId);
    patch = {
      ...patch,
      logo_url: state.logoUrl,
    };
    notice =
      currentClubId
        ? "Eigenes Logo entfernt. Falls der Hub-Verein ein Logo hat, wird dieses weiterhin angezeigt."
        : "Logo wurde entfernt.";
  } else if (input.mode === "unlink-hub") {
    const state = buildUnlinkHubClubState(currentLogoUrl);
    patch = {
      ...patch,
      club_id: state.clubId,
    };
    notice = "Hub-Verein-Verknüpfung entfernt.";
  } else if (input.mode === "hub-club") {
    const clubId = input.clubId?.trim() || null;
    if (!clubId) {
      return { error: "Bitte einen Hub-Verein auswählen.", notice: null };
    }

    const { data: club } = await supabase
      .from("clubs")
      .select("id, logo_url")
      .eq("id", clubId)
      .maybeSingle();

    if (!club) {
      return { error: "Der gewählte Hub-Verein wurde nicht gefunden.", notice: null };
    }

    patch = {
      ...patch,
      club_id: clubId,
    };
    notice = "Hub-Verein verknüpft.";
  } else if (input.mode === "upload") {
    const logoFile = input.logoFile;
    if (!logoFile || typeof logoFile !== "object" || typeof logoFile.arrayBuffer !== "function" || logoFile.size <= 0) {
      return { error: "Bitte eine Bilddatei auswählen.", notice: null };
    }

    const mimeType = resolveClubLogoMimeType(logoFile);
    if (!mimeType) {
      return { error: "Erlaubt sind PNG, JPEG oder WebP.", notice: null };
    }

    // Confirm the cookie-bound client still has a user JWT (Storage RLS uses it).
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();
    if (!authUser) {
      return {
        error: "Keine gültige Admin-Session für den Upload. Bitte erneut anmelden.",
        notice: null,
      };
    }

    const objectPath = buildExternalTeamLogoObjectPath({
      tournamentId: input.tournamentId,
      externalTeamId: input.externalTeamId,
      mimeType,
    });

    const uploaded = await uploadClubLogoFile({
      supabase,
      file: logoFile,
      objectPath,
      mimeType,
    });

    if (uploaded.error || !uploaded.publicUrl) {
      return { error: uploaded.error ?? "Upload fehlgeschlagen.", notice: null };
    }

    // Store logo_url only — never invent/require a Hub club.
    patch = {
      ...patch,
      logo_url: uploaded.publicUrl,
    };
    notice = "Logo gespeichert";
  } else {
    const logoUrl = input.logoUrl?.trim() || null;
    if (!logoUrl) {
      return { error: "Bitte eine Logo-URL angeben.", notice: null };
    }
    if (!(logoUrl.startsWith("https://") || logoUrl.startsWith("http://") || logoUrl.startsWith("/"))) {
      return { error: "Die Logo-URL ist ungültig.", notice: null };
    }

    patch = {
      ...patch,
      logo_url: logoUrl,
    };
    notice = "Logo-URL wurde gespeichert.";
  }

  const { error } = await supabase
    .from("tournament_external_teams")
    .update(patch)
    .eq("id", input.externalTeamId)
    .eq("tournament_id", input.tournamentId);

  if (error) {
    // If storage upload already succeeded, remove the orphaned object.
    if (input.mode === "upload" && patch.logo_url) {
      await deleteManagedClubLogoIfOwned({ supabase, logoUrl: patch.logo_url });
    }
    console.error("[club-logos] db update failed", {
      externalTeamId: input.externalTeamId,
      tournamentId: input.tournamentId,
      message: error.message,
      code: error.code,
    });
    return {
      error: `Logo konnte nicht gespeichert werden: ${error.message.slice(0, 180)}`,
      notice: null,
    };
  }

  if (
    Object.prototype.hasOwnProperty.call(patch, "logo_url") &&
    previousLogoUrl &&
    previousLogoUrl !== patch.logo_url
  ) {
    await deleteManagedClubLogoIfOwned({ supabase, logoUrl: previousLogoUrl });
  }

  revalidateTournamentPaths(loaded.tournament.slug, loaded.tournament.id);
  return { error: null, notice };
}

/**
 * Reliable file upload via FormData (native form action / multipart).
 * Does not require or set club_id.
 */
export async function uploadExternalTeamLogoFormAction(
  formData: FormData,
): Promise<{ error: string | null; notice: string | null }> {
  const tournamentId = String(formData.get("tournamentId") ?? "").trim();
  const externalTeamId = String(formData.get("externalTeamId") ?? "").trim();
  const { file: logoFile, meta } = getFormDataUploadFile(formData, "logoFile");

  if (process.env.NODE_ENV !== "production") {
    console.info("[club-logos] form upload received", {
      tournamentId: tournamentId || null,
      externalTeamId: externalTeamId || null,
      fileReceived: meta.received,
      filename: meta.filename,
      mime: meta.mime,
      size: meta.size,
    });
  }

  if (!tournamentId || !externalTeamId) {
    return { error: "Turnier oder Team fehlt.", notice: null };
  }

  if (!logoFile) {
    return {
      error: meta.received
        ? "Die hochgeladene Datei ist leer oder ungültig."
        : "Bitte eine Bilddatei auswählen.",
      notice: null,
    };
  }

  return updateExternalTeamLogoAction({
    tournamentId,
    externalTeamId,
    mode: "upload",
    logoFile,
  });
}

export async function applyExternalTeamLogoToSelectedTeamsAction(input: {
  tournamentId: string;
  sourceExternalTeamId: string;
  selectedExternalTeamIds: string[];
}): Promise<{ error: string | null; notice: string | null }> {
  const access = await requireTeamsManage();
  if (access.error) {
    return { error: access.error, notice: null };
  }

  const loaded = await loadTournamentMeta(input.tournamentId);
  if (!loaded.tournament) {
    return { error: loaded.error, notice: null };
  }

  const supabase = await createClient();
  const { data: teams, error: teamsError } = await supabase
    .from("tournament_external_teams")
    .select("id, club_id, logo_url, logo_manual_override")
    .eq("tournament_id", input.tournamentId);

  if (teamsError || !teams) {
    return { error: "Die Teams konnten nicht geladen werden.", notice: null };
  }

  const source = teams.find((team) => String(team.id) === input.sourceExternalTeamId);
  if (!source) {
    return { error: "Das Quell-Team wurde nicht gefunden.", notice: null };
  }

  const selection = selectTeamsForLogoApply({
    sourceTeamId: input.sourceExternalTeamId,
    selectedTeamIds: input.selectedExternalTeamIds,
    availableTeamIds: teams.map((team) => String(team.id)),
  });

  if (selection.error) {
    return { error: selection.error, notice: null };
  }

  const logoOnly = buildApplyLogoUrlOnlyState(
    source.logo_url ? String(source.logo_url) : null,
  );
  if (logoOnly.error || !logoOnly.logoUrl) {
    return {
      error: logoOnly.error ?? "Das Quell-Team hat kein eigenes Logo zum Übernehmen.",
      notice: null,
    };
  }

  const { error } = await supabase
    .from("tournament_external_teams")
    .update({
      logo_url: logoOnly.logoUrl,
      logo_manual_override: true,
      updated_at: new Date().toISOString(),
    })
    .eq("tournament_id", input.tournamentId)
    .in("id", selection.targetIds);

  if (error) {
    return { error: "Das Logo konnte nicht auf die ausgewählten Teams übernommen werden.", notice: null };
  }

  revalidateTournamentPaths(loaded.tournament.slug, loaded.tournament.id);
  return {
    error: null,
    notice: `Logo auf ${selection.targetIds.length} Team(s) übernommen.`,
  };
}

async function requireParticipantLogoAccess() {
  const teamsAccess = await requireTeamsManage();
  if (teamsAccess.error) {
    return teamsAccess;
  }

  // Applications RLS requires applications.manage for row updates.
  const applicationsAccess = await requireApplicationsManage();
  if (applicationsAccess.error) {
    return applicationsAccess;
  }

  return teamsAccess;
}

export async function updateApplicationParticipantClubAction(input: {
  tournamentId: string;
  applicationId: string;
  clubId: string | null;
}): Promise<{ error: string | null; notice: string | null }> {
  const access = await requireParticipantLogoAccess();
  if (access.error) {
    return { error: access.error, notice: null };
  }

  const loaded = await loadTournamentMeta(input.tournamentId);
  if (!loaded.tournament) {
    return { error: loaded.error, notice: null };
  }

  const supabase = await createClient();
  const clubId = input.clubId?.trim() || null;
  if (clubId) {
    const club = await supabase.from("clubs").select("id").eq("id", clubId).maybeSingle();
    if (club.error || !club.data) {
      return { error: "Der gewählte Hub-Verein wurde nicht gefunden.", notice: null };
    }
  }

  const application = await supabase
    .from("applications")
    .select("id, status")
    .eq("id", input.applicationId)
    .eq("tournament_id", input.tournamentId)
    .maybeSingle();
  if (application.error || !application.data) {
    return { error: "Die Bewerbung wurde nicht gefunden.", notice: null };
  }
  if (String(application.data.status) !== "accepted") {
    return {
      error: "Eine Vereinszuordnung kann hier nur für angenommene Bewerbungen gesetzt werden.",
      notice: null,
    };
  }

  const updated = await supabase
    .from("applications")
    .update({ club_id: clubId, updated_at: new Date().toISOString() })
    .eq("id", input.applicationId)
    .eq("tournament_id", input.tournamentId)
    .eq("status", "accepted")
    .select("id")
    .maybeSingle();
  if (updated.error) {
    return { error: "Die Vereinszuordnung konnte nicht gespeichert werden.", notice: null };
  }
  if (!updated.data) {
    return {
      error:
        "Die Bewerbung ist nicht mehr angenommen. Die Vereinszuordnung wurde nicht verändert.",
      notice: null,
    };
  }

  revalidateTournamentPaths(loaded.tournament.slug, loaded.tournament.id);
  return {
    error: null,
    notice: clubId ? "Vereinszuordnung gespeichert." : "Vereinszuordnung entfernt.",
  };
}

export async function updateApplicationParticipantLogoAction(input: {
  tournamentId: string;
  applicationId: string;
  mode: "upload" | "url" | "remove";
  logoUrl?: string | null;
  logoFile?: File | null;
}): Promise<{ error: string | null; notice: string | null }> {
  const access = await requireParticipantLogoAccess();
  if (access.error) {
    return { error: access.error, notice: null };
  }

  const loaded = await loadTournamentMeta(input.tournamentId);
  if (!loaded.tournament) {
    return { error: loaded.error, notice: null };
  }

  const supabase = await createClient();
  const { data: application, error: loadError } = await supabase
    .from("applications")
    .select("id, tournament_id, status, logo_url, logo_manual_override")
    .eq("id", input.applicationId)
    .eq("tournament_id", input.tournamentId)
    .maybeSingle();

  if (loadError || !application) {
    return { error: "Die Bewerbung wurde nicht gefunden.", notice: null };
  }

  if (String(application.status) !== "accepted") {
    return {
      error: "Logos können nur für angenommene Bewerbungen gesetzt werden.",
      notice: null,
    };
  }

  const previousLogoUrl = application.logo_url ? String(application.logo_url) : null;
  let nextLogoUrl: string | null = previousLogoUrl;
  let notice = "Logo wurde gespeichert.";

  if (input.mode === "remove") {
    nextLogoUrl = null;
    notice =
      "Eigenes Bewerbungs-Logo entfernt. Falls der verknüpfte Verein ein Logo hat, wird dieses wieder angezeigt.";
  } else if (input.mode === "upload") {
    const logoFile = input.logoFile;
    if (
      !logoFile ||
      typeof logoFile !== "object" ||
      typeof logoFile.arrayBuffer !== "function" ||
      logoFile.size <= 0
    ) {
      return { error: "Bitte eine Bilddatei auswählen.", notice: null };
    }

    const mimeType = resolveClubLogoMimeType(logoFile);
    if (!mimeType) {
      return { error: "Erlaubt sind PNG, JPEG oder WebP.", notice: null };
    }

    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();
    if (!authUser) {
      return {
        error: "Keine gültige Admin-Session für den Upload. Bitte erneut anmelden.",
        notice: null,
      };
    }

    const objectPath = buildApplicationLogoObjectPath({
      tournamentId: input.tournamentId,
      applicationId: input.applicationId,
      mimeType,
    });

    const uploaded = await uploadClubLogoFile({
      supabase,
      file: logoFile,
      objectPath,
      mimeType,
    });

    if (uploaded.error || !uploaded.publicUrl) {
      return { error: uploaded.error ?? "Upload fehlgeschlagen.", notice: null };
    }

    nextLogoUrl = uploaded.publicUrl;
    notice = "Logo gespeichert";
  } else {
    const logoUrl = input.logoUrl?.trim() || null;
    if (!logoUrl) {
      return { error: "Bitte eine Logo-URL angeben.", notice: null };
    }
    if (
      !(
        logoUrl.startsWith("https://") ||
        logoUrl.startsWith("http://") ||
        logoUrl.startsWith("/")
      )
    ) {
      return { error: "Die Logo-URL ist ungültig.", notice: null };
    }

    nextLogoUrl = logoUrl;
    notice = "Logo-URL wurde gespeichert.";
  }

  const { error } = await supabase
    .from("applications")
    .update({
      logo_url: nextLogoUrl,
      logo_manual_override: nextLogoUrl != null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.applicationId)
    .eq("tournament_id", input.tournamentId);

  if (error) {
    if (input.mode === "upload" && nextLogoUrl) {
      await deleteManagedClubLogoIfOwned({ supabase, logoUrl: nextLogoUrl });
    }
    console.error("[club-logos] application logo update failed", {
      applicationId: input.applicationId,
      tournamentId: input.tournamentId,
      message: error.message,
      code: error.code,
    });
    return {
      error: `Logo konnte nicht gespeichert werden: ${error.message.slice(0, 180)}`,
      notice: null,
    };
  }

  if (previousLogoUrl && previousLogoUrl !== nextLogoUrl) {
    await deleteManagedClubLogoIfOwned({ supabase, logoUrl: previousLogoUrl });
  }

  revalidateTournamentPaths(loaded.tournament.slug, loaded.tournament.id);
  return { error: null, notice };
}

export async function uploadApplicationParticipantLogoFormAction(
  formData: FormData,
): Promise<{ error: string | null; notice: string | null }> {
  const tournamentId = String(formData.get("tournamentId") ?? "").trim();
  const applicationId = String(formData.get("applicationId") ?? "").trim();
  const { file: logoFile, meta } = getFormDataUploadFile(formData, "logoFile");

  if (!tournamentId || !applicationId) {
    return { error: "Turnier oder Bewerbung fehlt.", notice: null };
  }

  if (!logoFile) {
    return {
      error: meta.received
        ? "Die hochgeladene Datei ist leer oder ungültig."
        : "Bitte eine Bilddatei auswählen.",
      notice: null,
    };
  }

  return updateApplicationParticipantLogoAction({
    tournamentId,
    applicationId,
    mode: "upload",
    logoFile,
  });
}

export type UpdateParticipantDisplayNameResult = {
  error: string | null;
  notice: string | null;
  duplicateWarning: string | null;
  displayName: string | null;
};

/**
 * Tournament-scoped display name only. Does not mutate official club names,
 * application source names, logos, IDs, groups, or match pairings.
 */
export async function updateTournamentParticipantDisplayNameAction(input: {
  tournamentId: string;
  applicationId?: string | null;
  externalTeamId?: string | null;
  displayName: string | null;
  reset?: boolean;
}): Promise<UpdateParticipantDisplayNameResult> {
  const { validateTournamentDisplayName, displayNamesEqual } = await import(
    "@/lib/schedule/tournament-display-name"
  );

  const empty: UpdateParticipantDisplayNameResult = {
    error: null,
    notice: null,
    duplicateWarning: null,
    displayName: null,
  };

  const loaded = await loadTournamentMeta(input.tournamentId);
  if (!loaded.tournament) {
    return { ...empty, error: loaded.error };
  }

  const applicationId = input.applicationId?.trim() || null;
  const externalTeamId = input.externalTeamId?.trim() || null;
  if (Boolean(applicationId) === Boolean(externalTeamId)) {
    return {
      ...empty,
      error: "Genau eine Bewerbung oder ein externes Team muss angegeben werden.",
    };
  }

  const supabase = await createClient();
  const { data: tournamentGate } = await supabase
    .from("tournaments")
    .select("id, archived_at, status, lifecycle_state")
    .eq("id", input.tournamentId)
    .maybeSingle();

  if (!tournamentGate) {
    return { ...empty, error: "Das Turnier wurde nicht gefunden." };
  }
  if (tournamentGate.archived_at) {
    return { ...empty, error: "Archivierte Turniere können nicht bearbeitet werden." };
  }
  if (
    tournamentGate.status === "completed" ||
    tournamentGate.lifecycle_state === "completed"
  ) {
    return { ...empty, error: "Abgeschlossene Turniere können nicht bearbeitet werden." };
  }

  let nextName: string | null = null;
  let manualOverride = false;
  if (!input.reset) {
    const validated = validateTournamentDisplayName(input.displayName ?? "");
    if (!validated.ok) {
      return { ...empty, error: validated.message };
    }
    nextName = validated.value;
    manualOverride = true;
  }

  if (applicationId) {
    const access = await requireApplicationsManage();
    if (access.error) {
      return { ...empty, error: access.error };
    }
    const teamsAccess = await requireTeamsManage();
    if (teamsAccess.error) {
      return { ...empty, error: teamsAccess.error };
    }

    const { data: row, error: readError } = await supabase
      .from("applications")
      .select("id, tournament_id, status")
      .eq("id", applicationId)
      .maybeSingle();
    if (readError || !row || String(row.tournament_id) !== input.tournamentId) {
      return { ...empty, error: "Die Bewerbung wurde nicht gefunden." };
    }
    if (row.status !== "accepted") {
      return { ...empty, error: "Nur angenommene Bewerbungen können umbenannt werden." };
    }

    const { error } = await supabase
      .from("applications")
      .update({
        display_name: nextName,
        display_name_manual_override: manualOverride,
      })
      .eq("id", applicationId)
      .eq("tournament_id", input.tournamentId);
    if (error) {
      return {
        ...empty,
        error: participantDisplayNameWriteBlockedMessage(error),
      };
    }
  } else {
    const access = await requireTeamsManage();
    if (access.error) {
      return { ...empty, error: access.error };
    }

    const { data: row, error: readError } = await supabase
      .from("tournament_external_teams")
      .select("id, tournament_id, participation_status, external_active")
      .eq("id", externalTeamId!)
      .maybeSingle();
    if (readError || !row || String(row.tournament_id) !== input.tournamentId) {
      return { ...empty, error: "Die Mannschaft wurde nicht gefunden." };
    }
    if (row.participation_status !== "confirmed" || row.external_active === false) {
      return { ...empty, error: "Nur bestätigte Teilnehmer können umbenannt werden." };
    }

    const { error } = await supabase
      .from("tournament_external_teams")
      .update({
        display_name: nextName,
        display_name_manual_override: manualOverride,
      })
      .eq("id", externalTeamId!)
      .eq("tournament_id", input.tournamentId);
    if (error) {
      return {
        ...empty,
        error: participantDisplayNameWriteBlockedMessage(error),
      };
    }
  }

  const participants = await getTournamentParticipants(input.tournamentId);
  const selfKey = applicationId ?? externalTeamId;
  const self = participants.find(
    (entry) => entry.applicationId === selfKey || entry.externalTeamId === selfKey,
  );
  const resolvedLabel = self?.displayName ?? nextName;
  let duplicateWarning: string | null = null;
  if (resolvedLabel) {
    const collisions = participants.filter((entry) => {
      const key = entry.applicationId ?? entry.externalTeamId;
      if (key === selfKey) return false;
      return displayNamesEqual(entry.displayName, resolvedLabel);
    });
    if (collisions.length > 0) {
      duplicateWarning = `Achtung: „${resolvedLabel}“ wird im Turnier bereits verwendet (${collisions
        .slice(0, 3)
        .map((entry) => entry.displayName)
        .join(", ")}).`;
    }
  }

  console.info("[participant-display-name]", {
    tournamentId: input.tournamentId,
    applicationId,
    externalTeamId,
    reset: Boolean(input.reset),
    displayName: nextName,
  });

  revalidateTournamentPaths(loaded.tournament.slug, loaded.tournament.id);
  return {
    error: null,
    notice: input.reset
      ? "Der ursprüngliche Mannschaftsname wurde wiederhergestellt."
      : `Mannschaftsname „${resolvedLabel}“ wurde gespeichert.`,
    duplicateWarning,
    displayName: resolvedLabel,
  };
}

