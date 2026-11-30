import "server-only";

import { createClient } from "@/lib/supabase/server";
import { getAdminTournamentStage } from "@/lib/db/schedule-queries";
import { readStoredLeagueScheduleConfig } from "@/lib/db/league-config-read";
import { matchSideDbColumns, matchSideParticipantId } from "@/lib/schedule/admin";
import { fillKnockoutSeeds } from "@/lib/schedule/league-knockout-persistence";
import { computeGroupStandings } from "@/lib/schedule/standings";
import { isChampionsLeaguePhaseComplete } from "@/lib/tournaments/champions-league-public";
import { toUserFacingDbError } from "@/lib/db/errors";

/**
 * CL Release 6.1 §E — insert the qualified teams into the already-planned
 * knockout placeholders once the league table is final.
 *
 * NOT a server action (plain server module): the caller must authorize first.
 * Idempotent and preservation-safe — only empty seeded slots are filled, a
 * knockout match with a result is never touched, and nothing but the
 * participant columns is written (kick-off time, field and links are kept).
 * A no-op (filled: 0) when the tournament is not a Champions League, has no
 * seeded placeholders, or the league phase is not yet complete.
 */
export async function fillChampionsLeagueKnockoutQualifiers(
  tournamentId: string,
): Promise<{ filled: number; error: string | null }> {
  const leagueConfig = await readStoredLeagueScheduleConfig(tournamentId);
  if (
    leagueConfig.status !== "ok" ||
    leagueConfig.competitionFormat !== "champions-league" ||
    leagueConfig.leagueMatchesPerTeam == null
  ) {
    return { filled: 0, error: null };
  }

  const stage = await getAdminTournamentStage(tournamentId);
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

  const supabase = await createClient();
  for (const assignment of fill.assignments) {
    const ref = stage.participantRefById[assignment.participantId];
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
