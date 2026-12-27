import { buildLiveQualificationModel, inferClassicCutoffFromKnockoutSize } from "@/lib/live/live-qualification";
import { isChampionsLeaguePhaseComplete } from "@/lib/tournaments/champions-league-public";
import { knockoutHasResults } from "@/lib/schedule/knockout";
import type { LiveGroupSummary } from "@/lib/live/live-standings";
import type { TournamentMatchRecord } from "@/types/schedule";

type Match = Pick<TournamentMatchRecord, "phase" | "round" | "status" | "groupId" | "homeScore" | "awayScore">;

/** Display-only projection, using the same official standings and qualification model as LivePageView. */
export function buildHelperTableQualification(input: {
  scoring: boolean;
  cl: boolean;
  knockoutCutoff: number | null;
  matchesPerTeam: number | null;
  hasStoredGroups: boolean;
  groups: readonly Pick<LiveGroupSummary, "id" | "standings">[];
  matches: readonly Match[];
}) {
  const { scoring, cl, groups, matches } = input;
  const standingsPlayed = groups.flatMap((group) => group.standings);
  const leagueMatches = matches.filter((match) => match.phase !== "knockout");
  const hasKnockout = matches.some((match) => match.phase === "knockout");
  const firstRoundKoCount = matches.filter((match) =>
    match.phase === "knockout" && (match.round === "round-of-16" || match.round === "quarterfinal" || match.round === "semifinal"),
  ).length;
  const mode = !scoring ? "none" : cl ? "champions-league" :
    input.hasStoredGroups && groups.length > 0 && hasKnockout ? "classic-groups" : "none";
  const cutoff = cl ? input.knockoutCutoff ?? 0 : inferClassicCutoffFromKnockoutSize(firstRoundKoCount);
  const phaseComplete = cl
    ? isChampionsLeaguePhaseComplete({ matches: leagueMatches, standings: standingsPlayed, matchesPerTeam: input.matchesPerTeam })
    : groups.length > 0 && groups.every((group) => {
        const groupMatches = leagueMatches.filter((match) => match.groupId === group.id);
        return groupMatches.length > 0 && group.standings.length > 0 &&
          group.standings.every((row) => row.played > 0) &&
          groupMatches.every((match) => match.status === "completed" && match.homeScore != null && match.awayScore != null);
      });
  return buildLiveQualificationModel({
    mode, cutoff, standingsPlayed, phaseComplete,
    knockoutFixed: knockoutHasResults(matches),
  });
}
