/**
 * CL Release 6.2 §I — adapt the shared, UI-independent knockout bracket model
 * (buildKnockoutBracketView) to the existing presentational round views used by
 * the public tournament page and the live view. One adapter, one calculation.
 */

import { formatBerlinClock } from "@/lib/schedule/datetime";
import type {
  KnockoutBracketView,
  ResolvedTeam,
} from "@/lib/schedule/knockout-bracket-view";
import type {
  KnockoutPlacementView,
  KnockoutRoundView,
} from "@/components/tournaments/TournamentKnockoutRounds";

export function bracketViewToRoundViews(
  view: KnockoutBracketView,
  resolveTeam: (participantId: string) => ResolvedTeam | null,
): { rounds: KnockoutRoundView[]; placements: KnockoutPlacementView[] } {
  const rounds: KnockoutRoundView[] = view.rounds.map((round) => ({
    id: round.round,
    title: round.label,
    matches: round.matches.map((match) => {
      const completed =
        match.status === "completed" && match.homeScore != null && match.awayScore != null;
      const resultText = completed
        ? `${match.homeScore}:${match.awayScore}${
            match.decidedBy === "penalties" && match.homePenalties != null && match.awayPenalties != null
              ? ` n.E. ${match.homePenalties}:${match.awayPenalties}`
              : ""
          }`
        : match.status === "live" && match.liveHomeScore != null && match.liveAwayScore != null
          ? `${match.liveHomeScore}:${match.liveAwayScore}` : "Ergebnis folgt";
      const winner = match.winnerParticipantId
        ? resolveTeam(match.winnerParticipantId)
        : null;
      return {
        id: match.id,
        meta: `${match.fieldName ?? "Feld"} · ${formatBerlinClock(match.kickoff)}`,
        home: {
          label: match.home.label,
          logoUrl: match.home.logoUrl,
          clubName: match.home.clubName,
        },
        away: {
          label: match.away.label,
          logoUrl: match.away.logoUrl,
          clubName: match.away.clubName,
        },
        resultText,
        winnerLabel: match.winnerParticipantId
          ? `Gewinner ${winner?.label ?? "steht noch nicht fest"}`
          : null,
        homeScore: match.status === "live" ? match.liveHomeScore ?? null : match.homeScore,
        awayScore: match.status === "live" ? match.liveAwayScore ?? null : match.awayScore,
        penaltyScoreText: match.penaltyScoreText,
        status: match.status,
        decidedBy: match.decidedBy,
        homePenalties: match.homePenalties,
        awayPenalties: match.awayPenalties,
      };
    }),
  }));

  const placements: KnockoutPlacementView[] = view.placements.map((row) => {
    const team = resolveTeam(row.participantId);
    return {
      id: `${row.place}-${row.participantId}`,
      place: row.place,
      label: team?.label ?? "steht noch nicht fest",
      logoUrl: team?.logoUrl ?? null,
      clubName: team?.clubName ?? null,
    };
  });

  return { rounds, placements };
}
