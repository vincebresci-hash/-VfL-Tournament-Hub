/**
 * Module F — compute winner/loser advancement writes.
 * Only participant columns of downstream matches change. Played matches stay.
 */

import { matchSideDbColumns, matchSideParticipantId } from "@/lib/schedule/admin";
import { propagateKnockoutTeams } from "@/lib/schedule/knockout";
import type { TournamentMatchRecord } from "@/types/schedule";

export type KnockoutAdvanceWrite = {
  id: string;
  home_application_id: string | null;
  home_external_team_id: string | null;
  away_application_id: string | null;
  away_external_team_id: string | null;
};

export function planKnockoutAdvancement(
  matches: readonly TournamentMatchRecord[],
): KnockoutAdvanceWrite[] {
  const knockout = matches.filter((match) => match.phase === "knockout");
  const next = propagateKnockoutTeams(knockout.map((match) => ({ ...match })));
  const previous = new Map(knockout.map((match) => [match.id, match]));
  const writes: KnockoutAdvanceWrite[] = [];

  for (const match of next) {
    const before = previous.get(match.id);
    if (!before) {
      continue;
    }
    if (before.status === "completed" || before.status === "live" || before.pausedAt) {
      continue;
    }
    const homeChanged = matchSideParticipantId(before, "home") !== matchSideParticipantId(match, "home");
    const awayChanged = matchSideParticipantId(before, "away") !== matchSideParticipantId(match, "away");
    if (!homeChanged && !awayChanged) {
      continue;
    }
    const home = matchSideDbColumns("home", {
      applicationId: match.homeApplicationId,
      externalTeamId: match.homeExternalTeamId ?? null,
    });
    const away = matchSideDbColumns("away", {
      applicationId: match.awayApplicationId,
      externalTeamId: match.awayExternalTeamId ?? null,
    });
    writes.push({
      id: match.id,
      home_application_id: home.home_application_id ?? null,
      home_external_team_id: home.home_external_team_id ?? null,
      away_application_id: away.away_application_id ?? null,
      away_external_team_id: away.away_external_team_id ?? null,
    });
  }
  return writes;
}
