import type { BambiniSponsorSnapshot } from "@/lib/live/bambini-sponsor";
import type { GoalTickerSnapshot } from "@/lib/live/goal-ticker";
import { getPublishedLiveTournamentById, listPublicTournaments } from "@/lib/db/tournament-queries";
import {
  getPublicTournamentStage,
  type PublicTournamentStage,
} from "@/lib/db/schedule-queries";
import { readStoredLeagueScheduleConfig } from "@/lib/db/league-config-read";
import {
  showsMeinTurnierplanLiveTab,
} from "@/lib/mein-turnierplan";
import { getDisplayCapacity } from "@/lib/public-tournament";
import { publicTeamLabel } from "@/lib/schedule/names";
import {
  buildGroupSummaries,
  resolveLiveTeam,
  rosterTeamMap,
} from "@/lib/live/live-standings";
import type {
  LiveGroupSummary,
  LiveStandingRow,
  LiveTeamRef,
} from "@/lib/live/live-standings";
import { buildLiveKnockoutViews } from "@/lib/live/build-live-knockout-views";
import { selectLiveMatchHighlights } from "@/lib/live/live-matches";
import {
  hasActiveLiveTournamentToday,
  selectLivePageTournaments,
  type LiveTournamentSelection,
} from "@/lib/live/select-live-tournament";
import type {
  KnockoutPlacementView,
  KnockoutRoundView,
} from "@/components/tournaments/TournamentKnockoutRounds";
import type { BracketRound } from "@/lib/schedule/knockout-bracket-view";
import type { CompetitionFormat } from "@/lib/schedule/competition-config";
import type { PublicTournament } from "@/types/tournament";
import type { TournamentMatchRecord } from "@/types/schedule";

// §E/§I: the live standings types + builders live in a pure, server-free module
// so they can be unit tested; re-exported here for existing importers.
export { buildGroupSummaries, resolveLiveTeam, rosterTeamMap };
export type { LiveGroupSummary, LiveStandingRow, LiveTeamRef };

export type LiveLeagueMeta = {
  competitionFormat: CompetitionFormat | null;
  knockoutCutoff: 4 | 8 | 16 | null;
  leagueMatchesPerTeam: number | null;
};

export type LivePageData = {
  matchCenter?: import("@/lib/live/smart-match-center").MatchCenterSnapshot | null;
  goalTicker?: GoalTickerSnapshot | null;
  bambiniSponsor?: BambiniSponsorSnapshot | null;
  selection: LiveTournamentSelection;
  primary: PublicTournament | null;
  todayAlso: PublicTournament[];
  upcoming: PublicTournament[];
  past: PublicTournament[];
  stage: PublicTournamentStage | null;
  teamMap: Map<string, LiveTeamRef>;
  highlightMatches: ReturnType<typeof selectLiveMatchHighlights>;
  recentResults: TournamentMatchRecord[];
  groups: LiveGroupSummary[];
  knockoutRounds: KnockoutRoundView[];
  knockoutBracketRounds: BracketRound[];
  knockoutPlacements: KnockoutPlacementView[];
  participants: LiveTeamRef[];
  capacity: ReturnType<typeof getDisplayCapacity>;
  /** Optional external presentation link only – /live itself is Hub-native. */
  showLiveSpielplanCta: boolean;
  league: LiveLeagueMeta;
};

function emptyLivePageData(
  selection: LiveTournamentSelection,
  todayAlso: PublicTournament[],
  upcoming: PublicTournament[],
  past: PublicTournament[],
): LivePageData {
  return {
    selection,
    primary: null,
    todayAlso,
    upcoming,
    past,
    stage: null,
    teamMap: new Map(),
    highlightMatches: [],
    recentResults: [],
    groups: [],
    knockoutRounds: [],
    knockoutBracketRounds: [],
    knockoutPlacements: [],
    participants: [],
    capacity: null,
    showLiveSpielplanCta: false,
    league: {
      competitionFormat: null,
      knockoutCutoff: null,
      leagueMatchesPerTeam: null,
    },
  };
}

async function loadLeagueMeta(tournamentId: string): Promise<LiveLeagueMeta> {
  const config = await readStoredLeagueScheduleConfig(tournamentId);
  if (config.status !== "ok") {
    return {
      competitionFormat: null,
      knockoutCutoff: null,
      leagueMatchesPerTeam: null,
    };
  }
  return {
    competitionFormat: config.competitionFormat,
    knockoutCutoff: config.knockoutCutoff,
    leagueMatchesPerTeam: config.leagueMatchesPerTeam,
  };
}

/**
 * Hub-native /live data loader.
 * Reads public Hub tournament + stage only. Does not call MTP sync or import MTP match data.
 */
export async function getLivePageData(now = new Date()): Promise<LivePageData> {
  const tournaments = await listPublicTournaments();
  const selection = selectLivePageTournaments(tournaments, { now });
  const tournamentsById = new Map(tournaments.map((tournament) => [tournament.id, tournament]));

  const primary = selection.primary
    ? (tournamentsById.get(selection.primary.id) ?? null)
    : null;
  const todayAlso = selection.todayAlso
    .map((entry) => tournamentsById.get(entry.id))
    .filter((entry): entry is PublicTournament => Boolean(entry));
  const upcoming = selection.upcoming
    .map((entry) => tournamentsById.get(entry.id))
    .filter((entry): entry is PublicTournament => Boolean(entry));
  const past = selection.past
    .map((entry) => tournamentsById.get(entry.id))
    .filter((entry): entry is PublicTournament => Boolean(entry));

  if (!primary) {
    return emptyLivePageData(selection, todayAlso, upcoming, past);
  }

  const [stage, league] = await Promise.all([
    getPublicTournamentStage(primary.slug, primary.id),
    loadLeagueMeta(primary.id),
  ]);

  const teamMap = rosterTeamMap(stage.roster);
  const fieldNameById = new Map(stage.fields.map((field) => [field.id, field.name]));
  const knockout = buildLiveKnockoutViews({
    matches: stage.matches,
    teamMap,
    fieldNameById,
  });
  const participants = stage.roster
    .map((entry) => ({
      id: entry.externalTeamId ?? entry.applicationId,
      label: entry.displayName ?? publicTeamLabel(entry.clubName, entry.teamName),
      clubName: entry.clubName,
      teamName: entry.teamName,
      logoUrl: entry.logoUrl ?? null,
    }))
    .sort((a, b) => a.label.localeCompare(b.label, "de"));

  return {
    selection,
    primary,
    todayAlso,
    upcoming,
    past,
    stage,
    teamMap,
    highlightMatches: selectLiveMatchHighlights(stage.matches, 5),
    recentResults: stage.matches
      .filter((match) => match.status === "completed")
      .sort((a, b) => (b.scheduledAt ?? "").localeCompare(a.scheduledAt ?? ""))
      .slice(0, 5),
    groups: buildGroupSummaries(stage, teamMap),
    knockoutRounds: knockout.rounds,
    knockoutBracketRounds: knockout.bracketRounds,
    knockoutPlacements: knockout.placements,
    participants,
    capacity: getDisplayCapacity(primary),
    showLiveSpielplanCta: showsMeinTurnierplanLiveTab(primary),
    league,
  };
}

/** Durable Release-7.0 live page. Unlike /live, selection is not date-based. */
export async function getLivePageDataForTournamentId(
  tournamentId: string,
): Promise<LivePageData | null> {
  const primary = await getPublishedLiveTournamentById(tournamentId);
  if (!primary) return null;

  const [stage, league] = await Promise.all([
    getPublicTournamentStage(primary.slug, primary.id),
    loadLeagueMeta(primary.id),
  ]);
  const teamMap = rosterTeamMap(stage.roster);
  const fieldNameById = new Map(stage.fields.map((field) => [field.id, field.name]));
  const knockout = buildLiveKnockoutViews({ matches: stage.matches, teamMap, fieldNameById });
  const participants = stage.roster
    .map((entry) => ({
      id: entry.externalTeamId ?? entry.applicationId,
      label: entry.displayName ?? publicTeamLabel(entry.clubName, entry.teamName),
      clubName: entry.clubName,
      teamName: entry.teamName,
      logoUrl: entry.logoUrl ?? null,
    }))
    .sort((a, b) => a.label.localeCompare(b.label, "de"));
  const selection = {
    todayBerlin: primary.date.slice(0, 10),
    primary,
    todayAlso: [],
    upcoming: [],
    past: [],
    hasLiveToday: true,
  };

  return {
    selection,
    primary,
    todayAlso: [],
    upcoming: [],
    past: [],
    stage,
    teamMap,
    highlightMatches: selectLiveMatchHighlights(stage.matches, 5),
    recentResults: stage.matches
      .filter((match) => match.status === "completed")
      .sort((a, b) => (b.scheduledAt ?? "").localeCompare(a.scheduledAt ?? ""))
      .slice(0, 5),
    groups: buildGroupSummaries(stage, teamMap),
    knockoutRounds: knockout.rounds,
    knockoutBracketRounds: knockout.bracketRounds,
    knockoutPlacements: knockout.placements,
    participants,
    capacity: getDisplayCapacity(primary),
    showLiveSpielplanCta: showsMeinTurnierplanLiveTab(primary),
    league,
  };
}

export async function getHasActiveLiveTournamentToday(now = new Date()) {
  const tournaments = await listPublicTournaments();
  return hasActiveLiveTournamentToday(tournaments, now);
}

