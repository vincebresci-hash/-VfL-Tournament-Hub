import type { AdminTournamentStage } from "@/lib/db/schedule-queries";
import type { StoredLeagueScheduleConfig } from "@/lib/db/league-config-read";
import { computeGroupStandings, standingsParticipantId } from "@/lib/schedule/standings";
import {
  championsLeagueFinalQualifierIds,
  isChampionsLeaguePhaseComplete,
} from "@/lib/tournaments/champions-league-public";
import type { KnockoutRound } from "@/types/schedule";

export type ControlKnockoutPreparation = {
  cutoff: 4 | 8 | 16;
  roundLabel: string;
  leagueComplete: boolean;
  leagueCompleted: number;
  leagueExpected: number;
  qualifiedCount: number;
  assignedCount: number;
  status: "league_pending" | "missing_plan" | "review" | "ready" | "assigned" | "locked";
  message: string;
};

const FIRST_ROUND: Record<4 | 8 | 16, { round: KnockoutRound; label: string }> = {
  4: { round: "semifinal", label: "Halbfinale" },
  8: { round: "quarterfinal", label: "Viertelfinale" },
  16: { round: "round-of-16", label: "Achtelfinale" },
};

/** Read model only. The existing qualification and standings helpers remain authoritative. */
export function buildControlKnockoutPreparation(input: {
  stage: Pick<AdminTournamentStage, "ready" | "groups" | "memberIdsByGroupId" | "matches">;
  config: StoredLeagueScheduleConfig;
  locked: boolean;
}): ControlKnockoutPreparation | null {
  const { stage, config, locked } = input;
  if (!stage.ready || config.status !== "ok" || config.competitionFormat !== "champions-league" ||
      config.knockoutCutoff == null || config.leagueMatchesPerTeam == null) return null;

  const cutoff = config.knockoutCutoff;
  const first = FIRST_ROUND[cutoff];
  const group = stage.groups.length === 1 ? stage.groups[0] : undefined;
  const memberIds = group ? stage.memberIdsByGroupId[group.id] ?? [] : [];
  const leagueMatches = group ? stage.matches.filter(
    (match) => match.phase !== "knockout" && match.groupId === group.id,
  ) : [];
  const standings = computeGroupStandings(memberIds, leagueMatches);
  const leagueComplete = isChampionsLeaguePhaseComplete({
    standings,
    matches: leagueMatches,
    matchesPerTeam: config.leagueMatchesPerTeam,
  });
  const qualifiers = championsLeagueFinalQualifierIds({ complete: leagueComplete, standings, knockoutCutoff: cutoff });
  const ko = stage.matches.filter((match) => match.phase === "knockout");
  const firstMatches = ko.filter((match) => match.round === first.round);
  const slots = firstMatches.flatMap((match) => [
    { seed: match.homeSeed ?? null, id: standingsParticipantId(match.homeApplicationId, match.homeExternalTeamId) },
    { seed: match.awaySeed ?? null, id: standingsParticipantId(match.awayApplicationId, match.awayExternalTeamId) },
  ]);
  const occupied = slots.filter((slot) => slot.id != null);
  const assignedCount = occupied.length;
  const leagueCompleted = leagueMatches.filter((match) =>
    match.status === "completed" && match.homeScore != null && match.awayScore != null,
  ).length;
  const leagueExpected = (standings.length * config.leagueMatchesPerTeam) / 2;
  const base = {
    cutoff, roundLabel: first.label, leagueComplete, leagueCompleted,
    leagueExpected: Number.isInteger(leagueExpected) ? leagueExpected : leagueMatches.length,
    qualifiedCount: qualifiers.length, assignedCount,
  };
  const result = (status: ControlKnockoutPreparation["status"], message: string): ControlKnockoutPreparation =>
    ({ ...base, status, message });

  if (locked) return result("locked", "Das Turnier ist abgeschlossen oder archiviert.");
  if (!leagueComplete) return result("league_pending", assignedCount > 0
    ? "Die Ligaphase läuft noch. Bereits manuell belegte Plätze vor der Qualifikation prüfen."
    : "Die endgültigen Qualifizierten stehen erst nach Abschluss aller Ligaspiele fest.");
  if (qualifiers.length !== cutoff) return result("review", "Die endgültigen Qualifizierten konnten nicht eindeutig ermittelt werden.");
  if (firstMatches.length === 0) return result("missing_plan", "Die Endrunde ist noch nicht vorgeplant. Bitte im K.-o.-Cockpit planen.");

  const storedIds = new Set(occupied.map((slot) => slot.id));
  const allAssigned = occupied.length === cutoff && storedIds.size === cutoff &&
    qualifiers.every((id) => storedIds.has(id));
  if (firstMatches.length === cutoff / 2 && allAssigned) {
    return result("assigned", "Alle qualifizierten Mannschaften sind eingesetzt. Paarungen bei Bedarf prüfen.");
  }

  if (ko.some((match) => match.status !== "scheduled" || match.homeScore != null || match.awayScore != null)) {
    return result("review", "Die Endrunde enthält bereits begonnene, beendete oder abgesagte Spiele. Bitte im K.-o.-Cockpit prüfen.");
  }
  const seeds = new Set(slots.map((slot) => slot.seed));
  const validSeeds = slots.length === cutoff && seeds.size === cutoff && qualifiers.every((_, index) => seeds.has(index + 1));
  if (!validSeeds) return result("review", "Die gespeicherten Qualifikationsplätze sind nicht vollständig. Bitte die Endrunde prüfen.");
  if (occupied.some((slot) => slot.seed == null || qualifiers[slot.seed - 1] !== slot.id)) {
    return result("review", "Manuelle Zuordnungen weichen von der Setzliste ab. Bitte vor der Übernahme prüfen; sie werden nicht überschrieben.");
  }
  return result("ready", "Die Ligaphase ist abgeschlossen. Noch freie Qualifikationsplätze können übernommen werden.");
}
