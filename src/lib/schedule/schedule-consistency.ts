import type { TournamentParticipant } from "@/lib/tournament-participants";
import type { KnockoutSlot, TournamentMatchRecord } from "@/types/schedule";

type CompetitionFormat =
  | "round-robin"
  | "groups-knockout"
  | "champions-league"
  | "bambini"
  | null;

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

function isValidSeed(seed: number | null | undefined): boolean {
  return typeof seed === "number" && Number.isInteger(seed) && seed > 0;
}

function sideApplicationId(
  match: TournamentMatchRecord,
  slot: KnockoutSlot,
): string | null | undefined {
  return slot === "home" ? match.homeApplicationId : match.awayApplicationId;
}

function sideExternalTeamId(
  match: TournamentMatchRecord,
  slot: KnockoutSlot,
): string | null | undefined {
  return slot === "home" ? match.homeExternalTeamId : match.awayExternalTeamId;
}

function sideSeed(match: TournamentMatchRecord, slot: KnockoutSlot): number | null | undefined {
  return slot === "home" ? match.homeSeed : match.awaySeed;
}

/**
 * Mirror of knockout-bracket-view feeder discovery: a side is fed when a prior
 * KO match points at this match id with the matching winner/loser slot.
 */
function collectIncomingFeeders(
  knockoutMatches: readonly TournamentMatchRecord[],
  targetMatchId: string,
  slot: KnockoutSlot,
): Array<{ sourceId: string; kind: "winner" | "loser" }> {
  const feeders: Array<{ sourceId: string; kind: "winner" | "loser" }> = [];
  for (const candidate of knockoutMatches) {
    if (candidate.nextMatchId === targetMatchId && candidate.nextMatchSlot === slot) {
      feeders.push({ sourceId: candidate.id, kind: "winner" });
    }
    if (
      candidate.loserNextMatchId === targetMatchId &&
      candidate.loserNextMatchSlot === slot
    ) {
      feeders.push({ sourceId: candidate.id, kind: "loser" });
    }
  }
  return feeders;
}

type FeederEdge = {
  targetId: string;
  slot: KnockoutSlot | null;
  kind: "winner" | "loser";
};

function outgoingFeederEdges(match: TournamentMatchRecord): FeederEdge[] {
  const edges: FeederEdge[] = [];
  if (match.nextMatchId) {
    edges.push({
      targetId: match.nextMatchId,
      slot: match.nextMatchSlot,
      kind: "winner",
    });
  }
  if (match.loserNextMatchId) {
    edges.push({
      targetId: match.loserNextMatchId,
      slot: match.loserNextMatchSlot,
      kind: "loser",
    });
  }
  return edges;
}

/** True when following winner/loser links from `startId` revisits a stack frame. */
function hasFeederCycleFrom(
  startId: string,
  byId: ReadonlyMap<string, TournamentMatchRecord>,
): boolean {
  const stack = new Set<string>();
  const visit = (id: string): boolean => {
    if (stack.has(id)) {
      return true;
    }
    const match = byId.get(id);
    if (!match) {
      return false;
    }
    stack.add(id);
    for (const edge of outgoingFeederEdges(match)) {
      if (visit(edge.targetId)) {
        return true;
      }
    }
    stack.delete(id);
    return false;
  };
  return visit(startId);
}

/**
 * Per-side KO slot validation. A side is consistent when it has a valid team,
 * a valid seed, or exactly one valid incoming winner/loser feeder — matching
 * the placeholder resolution order used by the shared bracket view.
 */
function assessKnockoutMatchIssues(input: {
  knockoutMatches: readonly TournamentMatchRecord[];
  participantIds: ReadonlySet<string>;
  keyToParticipantId: Map<string, string>;
}): string[] {
  const issueIds = new Set<string>();
  const byId = new Map(input.knockoutMatches.map((match) => [match.id, match]));
  const slots: KnockoutSlot[] = ["home", "away"];

  for (const match of input.knockoutMatches) {
    // Outgoing feeder integrity (invalid target / missing slot / cycles).
    for (const edge of outgoingFeederEdges(match)) {
      if (!byId.has(edge.targetId)) {
        issueIds.add(match.id);
        continue;
      }
      if (edge.slot !== "home" && edge.slot !== "away") {
        issueIds.add(match.id);
        continue;
      }
    }
    if (hasFeederCycleFrom(match.id, byId)) {
      issueIds.add(match.id);
    }

    for (const slot of slots) {
      const applicationId = sideApplicationId(match, slot);
      const externalTeamId = sideExternalTeamId(match, slot);
      const hasTeamRef = Boolean(applicationId || externalTeamId);
      const seed = sideSeed(match, slot);
      const hasSeedValue = seed != null;
      const feeders = collectIncomingFeeders(input.knockoutMatches, match.id, slot);

      if (feeders.length > 1) {
        // Contradictory: multiple predecessors claim the same slot.
        issueIds.add(match.id);
      }

      if (hasTeamRef) {
        const resolved = resolveSideId(
          input.keyToParticipantId,
          applicationId,
          externalTeamId,
        );
        if (!resolved || !input.participantIds.has(resolved)) {
          issueIds.add(match.id);
        }
        // Valid team fills the slot; seed/feeder may also be present after fill.
        continue;
      }

      if (hasSeedValue) {
        if (!isValidSeed(seed)) {
          issueIds.add(match.id);
        }
        continue;
      }

      if (feeders.length === 1) {
        // Exactly one winner/loser feeder is a valid unplayed later-round slot.
        continue;
      }

      // Missing team, seed, and feeder for this side.
      issueIds.add(match.id);
    }
  }

  return [...issueIds];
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
  // Incomplete roster read must never look like a real empty field with orphan matches.
  const incompleteParticipantRead =
    input.participants.length === 0 && leagueMatches.length > 0;
  if (incompleteParticipantRead) {
    warnings.push(
      "Teilnehmerdaten unvollständig geladen – Konsistenzprüfung für aktive Teams ausgesetzt.",
    );
  } else {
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
  }

  const knockoutMatches = input.matches.filter((match) => match.phase === "knockout");
  const knockoutIssues = incompleteParticipantRead
    ? []
    : assessKnockoutMatchIssues({
        knockoutMatches,
        participantIds,
        keyToParticipantId,
      });
  if (knockoutIssues.length > 0) {
    warnings.push(
      `${knockoutIssues.length} Endrundenspiele mit fehlender, ungültiger oder widersprüchlicher Team-/Seed-/Feeder-Referenz gefunden.`,
    );
  }

  return {
    ok: warnings.length === 0,
    participantCount: participantIds.size,
    plannedTeamCount: plannedTeamIds.size,
    missingParticipantIds: incompleteParticipantRead ? [] : missingParticipantIds,
    participantMatchCount,
    duplicatePairings: incompleteParticipantRead ? [] : duplicatePairings,
    wrongLeagueMatchCountIds: incompleteParticipantRead ? [] : wrongLeagueMatchCountIds,
    orphanMatchIds: incompleteParticipantRead ? [] : orphanMatchIds,
    knockoutIssues,
    expectedLeagueMatchCount: incompleteParticipantRead ? null : expectedLeagueMatchCount,
    actualLeagueMatchCount: leagueMatches.length,
    warnings,
  };
}
