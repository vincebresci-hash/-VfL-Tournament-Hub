import { createClient } from "@/lib/supabase/server";
import {
  APPLICATION_PARTICIPANT_BASE_COLUMNS,
  APPLICATION_PARTICIPANT_DISPLAY_COLUMNS,
  EXTERNAL_PARTICIPANT_BASE_COLUMNS,
  EXTERNAL_PARTICIPANT_DISPLAY_COLUMNS,
  displayOverrideFromRow,
  selectWithOptionalDisplayNameColumns,
} from "@/lib/db/participant-display-name-compat";
import {
  mergeTournamentParticipants,
  type TournamentParticipant,
} from "@/lib/tournament-participants";
import type { TournamentPublicRosterRow } from "@/lib/supabase/database";

async function loadClubLogoMap(clubIds: string[]) {
  const unique = [...new Set(clubIds.filter(Boolean))];
  if (unique.length === 0) {
    return new Map<string, string | null>();
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("club_logo_urls", {
    p_club_ids: unique,
  });

  if (!error && data) {
    return new Map(
      (data as Array<{ id: string; logo_url: string | null }>).map((row) => [
        String(row.id),
        row.logo_url ? String(row.logo_url) : null,
      ]),
    );
  }

  // Fallback for environments where the helper RPC is not yet applied (admin can read clubs).
  const clubsResult = await supabase.from("clubs").select("id, logo_url").in("id", unique);
  return new Map(
    (clubsResult.data ?? []).map((row) => [
      String(row.id),
      row.logo_url ? String(row.logo_url) : null,
    ]),
  );
}

async function loadClubIdentityMap(clubIds: string[]) {
  const unique = [...new Set(clubIds.filter(Boolean))];
  if (unique.length === 0) {
    return new Map<string, { name: string; logoUrl: string | null }>();
  }

  const supabase = await createClient();
  // Public paths cannot read clubs via RLS (clubs_select_own_or_admin). Prefer the
  // narrowly scoped SECURITY DEFINER RPC (same pattern as club_logo_urls) so
  // canonical clubs.name drives same-club numbering on public tournament pages.
  const { data, error } = await supabase.rpc("club_public_identity", {
    p_club_ids: unique,
  });

  if (!error && data) {
    return new Map(
      (
        data as Array<{ id: string; name: string | null; logo_url: string | null }>
      ).map((row) => [
        String(row.id),
        {
          name: String(row.name ?? ""),
          logoUrl: row.logo_url ? String(row.logo_url) : null,
        },
      ]),
    );
  }

  // Fallback for environments where the helper RPC is not yet applied (admin can
  // still read own / permitted clubs via RLS).
  const clubsResult = await supabase.from("clubs").select("id, name, logo_url").in("id", unique);
  return new Map(
    (clubsResult.data ?? []).map((row) => [
      String(row.id),
      {
        name: String(row.name ?? ""),
        logoUrl: row.logo_url ? String(row.logo_url) : null,
      },
    ]),
  );
}

export async function getTournamentParticipants(
  tournamentId: string,
): Promise<TournamentParticipant[]> {
  const supabase = await createClient();

  const [applicationsCompat, externalCompat, groupsResult] = await Promise.all([
    selectWithOptionalDisplayNameColumns({
      label: "Bewerbungs-Teilnehmer",
      withDisplayName: () =>
        supabase
          .from("applications")
          .select(APPLICATION_PARTICIPANT_DISPLAY_COLUMNS)
          .eq("tournament_id", tournamentId)
          .eq("status", "accepted"),
      withoutDisplayName: () =>
        supabase
          .from("applications")
          .select(APPLICATION_PARTICIPANT_BASE_COLUMNS)
          .eq("tournament_id", tournamentId)
          .eq("status", "accepted"),
    }),
    selectWithOptionalDisplayNameColumns({
      label: "Externe Teilnehmer",
      withDisplayName: () =>
        supabase
          .from("tournament_external_teams")
          .select(EXTERNAL_PARTICIPANT_DISPLAY_COLUMNS)
          .eq("tournament_id", tournamentId),
      withoutDisplayName: () =>
        supabase
          .from("tournament_external_teams")
          .select(EXTERNAL_PARTICIPANT_BASE_COLUMNS)
          .eq("tournament_id", tournamentId),
    }),
    supabase
      .from("tournament_groups")
      .select("id, name, sort_order")
      .eq("tournament_id", tournamentId),
  ]);

  if (groupsResult.error) {
    throw new Error(
      `Turniergruppen konnten nicht geladen werden: ${groupsResult.error.message}`,
    );
  }

  const groups = groupsResult.data ?? [];
  const groupIds = groups.map((group) => String(group.id));
  const groupNameById = new Map(groups.map((group) => [String(group.id), String(group.name)]));

  const membersResult =
    groupIds.length === 0
      ? { data: [] as Array<{ group_id: string; application_id: string | null; external_team_id: string | null }>, error: null }
      : await supabase
          .from("tournament_group_members")
          .select("group_id, application_id, external_team_id")
          .in("group_id", groupIds);

  if (membersResult.error) {
    throw new Error(
      `Gruppenzuordnungen konnten nicht geladen werden: ${membersResult.error.message}`,
    );
  }

  const groupByApplicationId = new Map<string, { groupId: string; groupName: string }>();
  const groupByExternalTeamId = new Map<string, { groupId: string; groupName: string }>();

  for (const member of membersResult.data ?? []) {
    const groupId = String(member.group_id);
    const groupName = groupNameById.get(groupId) ?? "";
    if (member.application_id) {
      groupByApplicationId.set(String(member.application_id), { groupId, groupName });
    }
    if (member.external_team_id) {
      groupByExternalTeamId.set(String(member.external_team_id), { groupId, groupName });
    }
  }

  const clubIds = [
    ...applicationsCompat.rows.map((row) =>
      row.club_id ? String(row.club_id) : "",
    ),
    ...externalCompat.rows.map((row) => (row.club_id ? String(row.club_id) : "")),
  ].filter(Boolean);

  const [clubLogos, clubIdentity] = await Promise.all([
    loadClubLogoMap(clubIds),
    loadClubIdentityMap(clubIds),
  ]);

  return mergeTournamentParticipants({
    applications: applicationsCompat.rows.map((row) => {
      const group = groupByApplicationId.get(String(row.id));
      const clubId = row.club_id ? String(row.club_id) : null;
      const override = displayOverrideFromRow(row);
      return {
        id: String(row.id),
        // CL Release 6.1 §A/§B: a guest without a stored club keeps its real team
        // name instead of a generic "Verein" default, so the club is recognised
        // by name and distinct guests are not collapsed into one "Verein" club.
        clubName: String(
          (clubId ? clubIdentity.get(clubId)?.name : null) ??
            row.club_name ??
            row.team_name ??
            "Verein",
        ),
        teamName: String(row.team_name ?? "Mannschaft"),
        ageGroup: row.age_group ? String(row.age_group) : null,
        birthYear: row.birth_year ?? null,
        groupId: group?.groupId ?? null,
        groupName: group?.groupName ?? null,
        clubLogoUrl: clubId ? (clubLogos.get(clubId) ?? null) : null,
        clubId,
        logoUrl: row.logo_url ? String(row.logo_url) : null,
        logoManualOverride: Boolean(row.logo_manual_override),
        displayName: override.displayName,
        displayNameManualOverride: override.displayNameManualOverride,
      };
    }),
    externalTeams: externalCompat.rows.map((row) => {
      const group = groupByExternalTeamId.get(String(row.id));
      const clubId = row.club_id ? String(row.club_id) : null;
      const override = displayOverrideFromRow(row);
      return {
        id: String(row.id),
        externalSource: String(row.external_source ?? "mein-turnierplan"),
        name: String(row.name),
        clubName: clubId
          ? (clubIdentity.get(clubId)?.name ?? (row.club_name ? String(row.club_name) : null))
          : row.club_name
            ? String(row.club_name)
            : null,
        teamName: row.team_name ? String(row.team_name) : null,
        applicationId: row.application_id ? String(row.application_id) : null,
        participationStatus: String(row.participation_status ?? "detected"),
        externalActive: row.external_active !== false,
        ageGroup: row.age_group ? String(row.age_group) : null,
        birthYear: row.birth_year ?? null,
        groupId: group?.groupId ?? null,
        groupName: group?.groupName ?? null,
        clubId,
        logoUrl: row.logo_url ? String(row.logo_url) : null,
        hubClubLogoUrl: clubId ? (clubLogos.get(clubId) ?? null) : null,
        displayName: override.displayName,
        displayNameManualOverride: override.displayNameManualOverride,
      };
    }),
  });
}

export async function getTournamentParticipantsFromRoster(
  slug: string,
  tournamentId: string,
): Promise<TournamentParticipant[]> {
  const supabase = await createClient();
  const rosterResult = await supabase.rpc("tournament_public_roster", { p_slug: slug });
  if (rosterResult.error) {
    throw new Error(
      `Öffentliche Teilnehmerliste konnte nicht geladen werden: ${rosterResult.error.message}`,
    );
  }
  const roster = (rosterResult.data ?? []) as TournamentPublicRosterRow[];

  const [externalCompat, groupsResult] = await Promise.all([
    selectWithOptionalDisplayNameColumns({
      label: "Externe Teilnehmer",
      withDisplayName: () =>
        supabase
          .from("tournament_external_teams")
          .select(EXTERNAL_PARTICIPANT_DISPLAY_COLUMNS)
          .eq("tournament_id", tournamentId),
      withoutDisplayName: () =>
        supabase
          .from("tournament_external_teams")
          .select(EXTERNAL_PARTICIPANT_BASE_COLUMNS)
          .eq("tournament_id", tournamentId),
    }),
    supabase
      .from("tournament_groups")
      .select("id, name")
      .eq("tournament_id", tournamentId),
  ]);

  if (groupsResult.error) {
    throw new Error(
      `Turniergruppen konnten nicht geladen werden: ${groupsResult.error.message}`,
    );
  }

  const groupIds = (groupsResult.data ?? []).map((group) => String(group.id));
  const membersResult =
    groupIds.length === 0
      ? { data: [] as Array<{ group_id: string; application_id: string | null; external_team_id: string | null }>, error: null }
      : await supabase
          .from("tournament_group_members")
          .select("group_id, application_id, external_team_id")
          .in("group_id", groupIds);

  if (membersResult.error) {
    throw new Error(
      `Gruppenzuordnungen konnten nicht geladen werden: ${membersResult.error.message}`,
    );
  }

  const groupByExternalTeamId = new Map<string, { groupId: string; groupName: string }>();
  for (const member of membersResult.data ?? []) {
    if (!member.external_team_id) {
      continue;
    }
    const group = (groupsResult.data ?? []).find((entry) => entry.id === member.group_id);
    if (group) {
      groupByExternalTeamId.set(String(member.external_team_id), {
        groupId: String(group.id),
        groupName: String(group.name),
      });
    }
  }

  const externalClubIds = externalCompat.rows
    .map((row) => (row.club_id ? String(row.club_id) : ""))
    .filter(Boolean);
  const applicationClubIds = roster
    .map((row) => (row.club_id ? String(row.club_id) : ""))
    .filter(Boolean);
  const allClubIds = [...externalClubIds, ...applicationClubIds];
  const [clubLogos, clubIdentity] = await Promise.all([
    loadClubLogoMap(externalClubIds),
    loadClubIdentityMap(allClubIds),
  ]);

  return mergeTournamentParticipants({
    applications: roster.map((row) => {
      const override = displayOverrideFromRow(row);
      return {
        id: String(row.application_id),
        // CL Release 6.1 §A/§B: fall back to the team name, not a generic "Verein".
        clubName: String(
          (row.club_id ? clubIdentity.get(String(row.club_id))?.name : null) ??
            row.club_name ??
            row.team_name ??
            "Verein",
        ),
        teamName: String(row.team_name ?? "Mannschaft"),
        ageGroup: row.age_group ? String(row.age_group) : null,
        birthYear: row.birth_year ?? null,
        groupId: row.group_id ? String(row.group_id) : null,
        groupName: row.group_name ? String(row.group_name) : null,
        clubId: row.club_id ? String(row.club_id) : null,
        clubLogoUrl: row.logo_url ? String(row.logo_url) : null,
        displayName: override.displayName,
        displayNameManualOverride: override.displayNameManualOverride,
      };
    }),
    externalTeams: externalCompat.rows.map((row) => {
      const group = groupByExternalTeamId.get(String(row.id));
      const clubId = row.club_id ? String(row.club_id) : null;
      const override = displayOverrideFromRow(row);
      return {
        id: String(row.id),
        externalSource: String(row.external_source ?? "mein-turnierplan"),
        name: String(row.name),
        clubName: clubId
          ? (clubIdentity.get(clubId)?.name ?? (row.club_name ? String(row.club_name) : null))
          : row.club_name
            ? String(row.club_name)
            : null,
        teamName: row.team_name ? String(row.team_name) : null,
        applicationId: row.application_id ? String(row.application_id) : null,
        participationStatus: String(row.participation_status ?? "detected"),
        externalActive: row.external_active !== false,
        ageGroup: row.age_group ? String(row.age_group) : null,
        birthYear: row.birth_year ?? null,
        groupId: group?.groupId ?? null,
        groupName: group?.groupName ?? null,
        clubId,
        logoUrl: row.logo_url ? String(row.logo_url) : null,
        hubClubLogoUrl: clubId ? (clubLogos.get(clubId) ?? null) : null,
        displayName: override.displayName,
        displayNameManualOverride: override.displayNameManualOverride,
      };
    }),
  });
}
