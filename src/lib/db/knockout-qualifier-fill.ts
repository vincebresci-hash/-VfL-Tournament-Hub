import "server-only";

import { createClient } from "@/lib/supabase/server";
import { getAdminTournamentStage } from "@/lib/db/schedule-queries";
import { readStoredLeagueScheduleConfig } from "@/lib/db/league-config-read";
import { matchSideDbColumns, matchSideParticipantId } from "@/lib/schedule/admin";
import { fillKnockoutSeeds } from "@/lib/schedule/league-knockout-persistence";
import { planGroupsKnockoutQualifierFill } from "@/lib/schedule/groups-knockout-fill";
import { computeGroupStandings } from "@/lib/schedule/standings";
import { isChampionsLeaguePhaseComplete } from "@/lib/tournaments/champions-league-public";
import { toUserFacingDbError } from "@/lib/db/errors";
import type { ScheduleParticipantRef } from "@/lib/schedule/admin";

type FillClient = Awaited<ReturnType<typeof createClient>>;

/**
 * CL Release 6.1 §E — insert the qualified teams into the already-planned
 * knockout placeholders once the league table is final.
 *
 * NOT a server action (plain server module): the caller must authorize first.
 * Idempotent and preservation-safe — only empty seeded slots are filled, a
 * knockout match with a result is never touched, and nothing but the
 * participant columns is written (kick-off time, field and links are kept).
 */
export async function fillChampionsLeagueKnockoutQualifiers(
  tournamentId: string,
  client?: FillClient,
): Promise<{ filled: number; error: string | null }> {
  const supabase = client ?? (await createClient());
  const leagueConfig = await readStoredLeagueScheduleConfig(tournamentId, supabase);
  if (
    leagueConfig.status !== "ok" ||
    leagueConfig.competitionFormat !== "champions-league" ||
    leagueConfig.leagueMatchesPerTeam == null
  ) {
    return { filled: 0, error: null };
  }

  const stage = await getAdminTournamentStage(tournamentId, supabase);
  if (stage.groups.length !== 1) {
    return { filled: 0, error: null };
  }
  const leagueGroup = stage.groups[0]!;
  const memberIds = stage.memberIdsByGroupId[leagueGroup.id] ?? [];
  const leagueMatches = stage.matches.filter(
    (match) => match.phase !== "knockout" && match.groupId === leagueGroup.id,
  );
  const standingRows = computeGroupStandings(memberIds, leagueMatches);

  const complete = isChampionsLeaguePhaseComplete({
    standings: standingRows.map((row) => ({ played: row.played })),
    matches: leagueMatches.map((match) => ({
      status: match.status,
      homeScore: match.homeScore,
      awayScore: match.awayScore,
    })),
    matchesPerTeam: leagueConfig.leagueMatchesPerTeam,
  });
  if (!complete) {
    return { filled: 0, error: null };
  }

  const knockoutMatches = stage.matches.filter((match) => match.phase === "knockout");
  if (knockoutMatches.length === 0) {
    return { filled: 0, error: null };
  }

  const fill = fillKnockoutSeeds({
    standings: standingRows.map((row) => ({ rank: row.rank, participantId: row.applicationId })),
    matches: knockoutMatches.map((match) => ({
      id: match.id,
      homeSeed: match.homeSeed ?? null,
      awaySeed: match.awaySeed ?? null,
      homeParticipantId: matchSideParticipantId(match, "home"),
      awayParticipantId: matchSideParticipantId(match, "away"),
      hasResult:
        match.status === "completed" || match.homeScore != null || match.awayScore != null,
    })),
  });
  if (fill.error) {
    return { filled: 0, error: fill.error };
  }
  if (fill.assignments.length === 0) {
    return { filled: 0, error: null };
  }

  for (const assignment of fill.assignments) {
    const ref = resolveStageRef(stage.participantRefById, assignment.participantId);
    if (!ref) {
      return { filled: 0, error: "Eine qualifizierte Mannschaft konnte keinem Teilnehmer zugeordnet werden." };
    }
    const { error } = await supabase
      .from("tournament_matches")
      .update({ ...matchSideDbColumns(assignment.slot, ref) })
      .eq("id", assignment.id)
      .eq("tournament_id", tournamentId);
    if (error) {
      return {
        filled: 0,
        error: toUserFacingDbError("Die qualifizierten Mannschaften konnten nicht eingesetzt werden.", error),
      };
    }
  }
  return { filled: fill.assignments.length, error: null };
}

export async function fillGroupsKnockoutQualifiers(
  tournamentId: string,
  client?: FillClient,
): Promise<{ filled: number; error: string | null }> {
  const supabase = client ?? (await createClient());
  const leagueConfig = await readStoredLeagueScheduleConfig(tournamentId, supabase);
  if (leagueConfig.status === "ok" && leagueConfig.competitionFormat === "champions-league") {
    return { filled: 0, error: null };
  }
  if (leagueConfig.status === "ok" && leagueConfig.competitionFormat === "bambini") {
    return { filled: 0, error: null };
  }

  const stage = await getAdminTournamentStage(tournamentId, supabase);
  if (!stage.ready || stage.groups.length < 2) {
    return { filled: 0, error: null };
  }
  const knockoutMatches = stage.matches.filter((match) => match.phase === "knockout");
  const plan = planGroupsKnockoutQualifierFill({
    groups: stage.groups,
    memberIdsByGroupId: stage.memberIdsByGroupId,
    matches: stage.matches,
    knockoutMatches,
  });
  if (plan.error) {
    return { filled: 0, error: plan.error };
  }
  if (plan.assignments.length === 0) {
    return { filled: 0, error: null };
  }

  for (const assignment of plan.assignments) {
    const ref = resolveStageRef(stage.participantRefById, assignment.participantId);
    if (!ref) {
      return { filled: 0, error: "Eine qualifizierte Mannschaft konnte keinem Teilnehmer zugeordnet werden." };
    }
    const { error } = await supabase
      .from("tournament_matches")
      .update({ ...matchSideDbColumns(assignment.slot, ref) })
      .eq("id", assignment.id)
      .eq("tournament_id", tournamentId);
    if (error) {
      return {
        filled: 0,
        error: toUserFacingDbError("Die qualifizierten Mannschaften konnten nicht eingesetzt werden.", error),
      };
    }
  }
  return { filled: plan.assignments.length, error: null };
}

function resolveStageRef(
  participantRefById: Record<string, ScheduleParticipantRef>,
  participantId: string,
): ScheduleParticipantRef | null {
  if (participantRefById[participantId]) {
    return participantRefById[participantId]!;
  }
  const bare = participantId.replace(/^(application|external):/, "");
  return participantRefById[bare] ?? null;
}
