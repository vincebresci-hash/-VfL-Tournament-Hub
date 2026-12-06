import {
  buildKnockoutBracketView,
  chronologicalBracketRounds,
  type BracketRound,
} from "@/lib/schedule/knockout-bracket-view";
import { bracketViewToRoundViews } from "@/lib/live/knockout-round-views";
import type {
  KnockoutPlacementView,
  KnockoutRoundView,
} from "@/components/tournaments/TournamentKnockoutRounds";
import type { LiveTeamRef } from "@/lib/live/live-standings";
import type { TournamentMatchRecord } from "@/types/schedule";

/**
 * Build presentational KO views from Hub matches for /live, via the shared
 * knockout bracket core (§I) — the same calculation the public page and the PDF
 * use. Empty slots now show seed/feeder placeholders (Platz n / Sieger VF n) and
 * every round, including the round of 16, is rendered.
 *
 * Release 7.1J: also exposes graphical `bracketRounds` (no new KO generation).
 * List rounds use chronological order with Platz 3 before Finale.
 */
export function buildLiveKnockoutViews(input: {
  matches: TournamentMatchRecord[];
  teamMap: Map<string, LiveTeamRef>;
  fieldNameById: Map<string, string>;
}): {
  rounds: KnockoutRoundView[];
  bracketRounds: BracketRound[];
  placements: KnockoutPlacementView[];
} {
  const view = buildKnockoutBracketView({
    matches: input.matches,
    resolveTeam: (id) => {
      const team = input.teamMap.get(id);
      return team
        ? { label: team.label, logoUrl: team.logoUrl, clubName: team.clubName }
        : null;
    },
    fieldName: (fieldId) => input.fieldNameById.get(fieldId) ?? null,
  });
  const listView = {
    ...view,
    rounds: chronologicalBracketRounds(view.rounds),
  };
  const adapted = bracketViewToRoundViews(listView, (id) => {
    const team = input.teamMap.get(id);
    return team
      ? { label: team.label, logoUrl: team.logoUrl, clubName: team.clubName }
      : null;
  });
  return {
    rounds: adapted.rounds,
    bracketRounds: view.rounds,
    placements: adapted.placements,
  };
}
