import { publicTeamLabel } from "@/lib/schedule/names";
import { assignTeamDisplayNames } from "@/lib/schedule/team-numbering";

export type TournamentParticipantSource = "application" | "mein-turnierplan" | "manual";

export type TournamentParticipant = {
  id: string;
  displayName: string;
  clubName: string;
  teamName: string;
  /**
   * Explicit tournament-scoped display override when set.
   * Does not replace official club / original application names.
   */
  displayNameOverride: string | null;
  /** Original application / import team label for the rename dialog. */
  originalTeamName: string | null;
  source: TournamentParticipantSource;
  applicationId: string | null;
  externalTeamId: string | null;
  clubId: string | null;
  groupId: string | null;
  groupName: string | null;
  ageGroup: string | null;
  birthYear: number | null;
  /** Resolved display logo (Hub preferred). */
  logoUrl: string | null;
  /** Stored custom/imported logo before Hub preference (for edit forms). */
  customLogoUrl: string | null;
  confirmed: true;
};

export type ApplicationParticipantInput = {
  id: string;
  clubName: string;
  teamName: string;
  ageGroup: string | null;
  birthYear: number | null;
  groupId?: string | null;
  groupName?: string | null;
  clubId?: string | null;
  /** Hub club logo for the application's club_id */
  clubLogoUrl?: string | null;
  /** Tournament-specific application logo (manual override) */
  logoUrl?: string | null;
  /** When true, application logoUrl is preferred over clubLogoUrl */
  logoManualOverride?: boolean;
  /** Tournament-scoped display name override */
  displayName?: string | null;
  displayNameManualOverride?: boolean;
};

export type ExternalParticipantInput = {
  id: string;
  externalSource: string;
  name: string;
  clubName: string | null;
  teamName: string | null;
  applicationId: string | null;
  participationStatus: string;
  externalActive: boolean;
  ageGroup: string | null;
  birthYear: number | null;
  groupId?: string | null;
  groupName?: string | null;
  clubId?: string | null;
  /** Stored logo on the external/manual team row (MTP or custom) */
  logoUrl?: string | null;
  /** Hub club logo when club_id is set — preferred over stored logoUrl */
  hubClubLogoUrl?: string | null;
  displayName?: string | null;
  displayNameManualOverride?: boolean;
};

function participantDisplayName(clubName: string, teamName: string) {
  return publicTeamLabel(clubName, teamName);
}

function resolvedDisplayOverride(input: {
  displayName?: string | null;
  displayNameManualOverride?: boolean;
}): string | null {
  if (!input.displayNameManualOverride) return null;
  const value = input.displayName?.replace(/\s+/g, " ").trim() || null;
  return value;
}

/** Prefer Hub club logo over stored/imported logo (manual / MeinTurnierplan). */
export function resolveParticipantLogoUrl(input: {
  hubClubLogoUrl?: string | null;
  storedLogoUrl?: string | null;
}): string | null {
  const hub = input.hubClubLogoUrl?.trim() || null;
  if (hub) {
    return hub;
  }

  const stored = input.storedLogoUrl?.trim() || null;
  return stored;
}

/**
 * Application participants: manual override wins over Hub club logo.
 * Removing the override restores the club logo / placeholder.
 */
export function resolveApplicationParticipantLogoUrl(input: {
  logoManualOverride?: boolean;
  applicationLogoUrl?: string | null;
  clubLogoUrl?: string | null;
}): string | null {
  if (input.logoManualOverride) {
    const override = input.applicationLogoUrl?.trim() || null;
    if (override) {
      return override;
    }
  }

  return input.clubLogoUrl?.trim() || null;
}

export function mergeTournamentParticipants(input: {
  applications: ApplicationParticipantInput[];
  externalTeams: ExternalParticipantInput[];
}): TournamentParticipant[] {
  const acceptedApplicationIds = new Set(input.applications.map((application) => application.id));
  const participants: TournamentParticipant[] = input.applications.map((application) => {
    const overrideLogo = application.logoUrl?.trim() || null;
    const logoManualOverride = Boolean(application.logoManualOverride) && Boolean(overrideLogo);
    const displayNameOverride = resolvedDisplayOverride(application);

    return {
      id: `application:${application.id}`,
      displayName: participantDisplayName(application.clubName, application.teamName),
      clubName: application.clubName,
      teamName: application.teamName,
      displayNameOverride,
      originalTeamName: application.teamName?.trim() || null,
      source: "application" as const,
      applicationId: application.id,
      externalTeamId: null,
      clubId: application.clubId ?? null,
      groupId: application.groupId ?? null,
      groupName: application.groupName ?? null,
      ageGroup: application.ageGroup,
      birthYear: application.birthYear,
      logoUrl: resolveApplicationParticipantLogoUrl({
        logoManualOverride,
        applicationLogoUrl: overrideLogo,
        clubLogoUrl: application.clubLogoUrl,
      }),
      customLogoUrl: logoManualOverride ? overrideLogo : null,
      confirmed: true as const,
    };
  });

  for (const team of input.externalTeams) {
    if (team.participationStatus !== "confirmed" || !team.externalActive) {
      continue;
    }

    if (team.applicationId && acceptedApplicationIds.has(team.applicationId)) {
      continue;
    }

    const clubName = team.clubName?.trim() || team.name.trim();
    const teamName = team.teamName?.trim() || team.name.trim();
    const source: TournamentParticipantSource =
      team.externalSource === "manual" ? "manual" : "mein-turnierplan";
    const storedLogo = team.logoUrl?.trim() || null;
    const displayNameOverride = resolvedDisplayOverride(team);

    participants.push({
      id: `external:${team.id}`,
      displayName: participantDisplayName(clubName, teamName),
      clubName,
      teamName,
      displayNameOverride,
      originalTeamName: team.teamName?.trim() || team.name.trim() || null,
      source,
      applicationId: team.applicationId,
      externalTeamId: team.id,
      clubId: team.clubId ?? null,
      groupId: team.groupId ?? null,
      groupName: team.groupName ?? null,
      ageGroup: team.ageGroup,
      birthYear: team.birthYear,
      logoUrl: resolveParticipantLogoUrl({
        hubClubLogoUrl: team.hubClubLogoUrl,
        storedLogoUrl: storedLogo,
      }),
      customLogoUrl: storedLogo,
      confirmed: true,
    });
  }

  // CL Release 6.1 §B: number same-club teams tournament-scoped so every public
  // and admin surface shows "VfL Kirchheim 1" / "VfL Kirchheim 2" consistently.
  // Distinct and single-team clubs keep their normal label; ids are unchanged.
  // Manual tournament display overrides are never renumbered.
  const numbered = assignTeamDisplayNames(
    participants.map((participant) => ({
      participantId: participant.applicationId ?? participant.externalTeamId ?? participant.id,
      clubId: participant.clubId,
      clubName: participant.clubName,
      teamName: participant.teamName,
      override: participant.displayNameOverride,
    })),
  );
  for (const participant of participants) {
    const key = participant.applicationId ?? participant.externalTeamId ?? participant.id;
    const label = numbered[key];
    if (label) {
      participant.displayName = label;
    }
  }

  return participants.sort((left, right) =>
    left.displayName.localeCompare(right.displayName, "de"),
  );
}

export function tournamentParticipantsToPublicRoster(
  participants: TournamentParticipant[],
): Array<{
  applicationId: string;
  displayName: string;
  clubName: string;
  teamName: string;
  ageGroup: string | null;
  birthYear: number | null;
  groupId: string | null;
  groupName: string | null;
  groupSortOrder: number | null;
  source: "application" | "mein-turnierplan" | "manual";
  externalTeamId: string | null;
  logoUrl: string | null;
}> {
  return participants.map((participant) => ({
    applicationId: participant.applicationId ?? participant.externalTeamId ?? participant.id,
    displayName: participant.displayName,
    clubName: participant.clubName,
    teamName: participant.teamName,
    ageGroup: participant.ageGroup,
    birthYear: participant.birthYear,
    groupId: participant.groupId,
    groupName: participant.groupName,
    groupSortOrder: null,
    source: participant.source,
    externalTeamId: participant.externalTeamId,
    logoUrl: participant.logoUrl,
  }));
}

export function participantSourceLabel(source: TournamentParticipantSource) {
  switch (source) {
    case "application":
      return "Bewerbung";
    case "mein-turnierplan":
      return "MeinTurnierplan";
    case "manual":
      return "Manuell";
  }
}

export function participantSourceBadge(source: TournamentParticipantSource) {
  switch (source) {
    case "application":
      return "BEWERBUNG";
    case "mein-turnierplan":
      return "MEINTURNIERPLAN";
    case "manual":
      return "MANUELL";
  }
}
