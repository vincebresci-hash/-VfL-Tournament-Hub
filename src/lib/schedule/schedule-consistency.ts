import type { TournamentParticipant } from "@/lib/tournament-participants";
import type { TournamentMatchRecord } from "@/types/schedule";

type CompetitionFormat = "round-robin" | "groups-knockout" | "champions-league" | null;

export type ScheduleConsistencySummary = {
  ok: boolean;
  participantCount: number;
  plannedTeamCount: number;
  missingParticipantIds: string[];
  participantMatchCount: Record<string, number>;
  duplicatePairings: Array<{ homeId: string; awayId: string; count: number }>;
  wrongLeagueMatchCountIds: string[];
  orphanMatchIds: string[];
  knockoutIssues: string[];
  expectedLeagueMatchCount: number | null;
  actualLeagueMatchCount: number;
  warnings: string[];
};

type ConsistencyParticipant = Pick<TournamentParticipant, "id"> &
  Partial<Pick<TournamentParticipant, "applicationId" | "externalTeamId">>;

/**
 * Match rows store bare application/external UUIDs, while TournamentParticipant.id
 * is prefixed (`application:…` / `external:…`). Map every known alias onto the
 * canonical participant id so admin warnings stay accurate.
 */
function buildParticipantKeyIndex(participants: readonly ConsistencyParticipant[]) {
  const keyToParticipantId = new Map<string, string>();
  for (const participant of participants) {
    keyToParticipantId.set(participant.id, participant.id);
    const bare = participant.id.replace(/^(application|external):/, "");
    if (bare && bare !== participant.id) {
      keyToParticipantId.set(bare, participant.id);
    }
    if (participant.applicationId) {
      keyToParticipantId.set(participant.applicationId, participant.id);
      keyToParticipantId.set(`application:${participant.applicationId}`, participant.id);
    }
    if (participant.externalTeamId) {
      keyToParticipantId.set(participant.externalTeamId, participant.id);
      keyToParticipantId.set(`external:${participant.externalTeamId}`, participant.id);
    }
  }
  return keyToParticipantId;
}

function resolveSideId(
  keyToParticipantId: Map<string, string>,
  applicationId: string | null | undefined,
  externalTeamId: string | null | undefined,
): string | null {
  if (applicationId) {
    return keyToParticipantId.get(applicationId) ?? applicationId;
  }
  if (externalTeamId) {
    return keyToParticipantId.get(externalTeamId) ?? externalTeamId;
  }
  return null;
}

export function assessScheduleConsistency(input: {
  participants: ConsistencyParticipant[];
  matches: TournamentMatchRecord[];
  competitionFormat: CompetitionFormat;
  leagueMatchesPerTeam: number | null;
}): ScheduleConsistencySummary {
  const participantIds = new Set(input.participants.map((entry) => entry.id));
  const keyToParticipantId = buildParticipantKeyIndex(input.participants);
  const plannedTeamIds = new Set<string>();
  const participantMatchCount: Record<string, number> = {};
  const pairCount = new Map<string, number>();
  const orphanMatchIds: string[] = [];
  const knockoutIssues: string[] = [];
  const leagueMatches = input.matches.filter(
    (match) => match.phase !== "knockout" && match.status !== "cancelled",
  );

  for (const match of leagueMatches) {
    const homeId = resolveSideId(
      keyToParticipantId,
      match.homeApplicationId,
      match.homeExternalTeamId,
    );
    const awayId = resolveSideId(
      keyToParticipantId,
      match.awayApplicationId,
      match.awayExternalTeamId,
    );
    const sides = [homeId, awayId];
    let orphan = false;
    for (const side of sides) {
      if (!side) continue;
      plannedTeamIds.add(side);
      participantMatchCount[side] = (participantMatchCount[side] ?? 0) + 1;
      if (!participantIds.has(side)) {
        orphan = true;
      }
    }
    if (homeId && awayId) {
      const key = [homeId, awayId].sort((a, b) => a.localeCompare(b)).join("::");
      pairCount.set(key, (pairCount.get(key) ?? 0) + 1);
    }
    if (orphan) {
      orphanMatchIds.push(match.id);
    }
  }
  const duplicatePairings = [...pairCount.entries()]
    .filter(([, count]) => count > 1)
    .map(([key, count]) => {
      const [homeId, awayId] = key.split("::");
      return { homeId, awayId, count };
    });

  const missingParticipantIds = [...participantIds].filter((id) => !plannedTeamIds.has(id));
  const wrongLeagueMatchCountIds: string[] = [];
  const expectedLeagueMatchCount =
    input.competitionFormat === "champions-league" &&
    input.leagueMatchesPerTeam != null &&
    input.leagueMatchesPerTeam > 0
      ? Math.ceil((participantIds.size * input.leagueMatchesPerTeam) / 2)
      : null;

  const warnings: string[] = [];
  if (missingParticipantIds.length > 0) {
    warnings.push(`${missingParticipantIds.length} bestätigte Teams haben kein Ligaspiel.`);
  }
  if (orphanMatchIds.length > 0) {
    warnings.push(`${orphanMatchIds.length} Ligaspiele verweisen auf nicht mehr aktive Teams.`);
  }
  if (duplicatePairings.length > 0) {
    warnings.push(`${duplicatePairings.length} doppelte Paarungen in der Ligaphase erkannt.`);
  }
  if (
    expectedLeagueMatchCount != null &&
    expectedLeagueMatchCount !== leagueMatches.length
  ) {
    warnings.push(
      `${leagueMatches.length} von ${expectedLeagueMatchCount} erwarteten Ligaspielen vorhanden.`,
    );
  }
  if (
    input.competitionFormat === "champions-league" &&
    input.leagueMatchesPerTeam != null &&
    input.leagueMatchesPerTeam > 0
  ) {
    for (const participantId of participantIds) {
      const count = participantMatchCount[participantId] ?? 0;
      if (count !== input.leagueMatchesPerTeam) {
        wrongLeagueMatchCountIds.push(participantId);
      }
    }
    if (wrongLeagueMatchCountIds.length > 0) {
      warnings.push(
        `${wrongLeagueMatchCountIds.length} Teams haben nicht die erwarteten ${input.leagueMatchesPerTeam} Ligaspiele.`,
      );
    }
  }
  const knockoutMatches = input.matches.filter((match) => match.phase === "knockout");
  for (const match of knockoutMatches) {
    const hasRef = Boolean(
      match.homeApplicationId ??
        match.homeExternalTeamId ??
        match.awayApplicationId ??
        match.awayExternalTeamId,
    );
    const hasSeed = Boolean(match.homeSeed || match.awaySeed);
    if (!hasRef && !hasSeed) {
      knockoutIssues.push(match.id);
    }
  }
  if (knockoutIssues.length > 0) {
    warnings.push(`${knockoutIssues.length} Endrundenspiele ohne Team- oder Seed-Referenz gefunden.`);
  }

  return {
    ok: warnings.length === 0,
    participantCount: participantIds.size,
    plannedTeamCount: plannedTeamIds.size,
    missingParticipantIds,
    participantMatchCount,
    duplicatePairings,
    wrongLeagueMatchCountIds,
    orphanMatchIds,
    knockoutIssues,
    expectedLeagueMatchCount,
    actualLeagueMatchCount: leagueMatches.length,
    warnings,
  };
}
