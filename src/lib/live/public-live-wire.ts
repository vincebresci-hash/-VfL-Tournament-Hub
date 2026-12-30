import { parseMatchCenter, isPilotTournament } from "@/lib/live/smart-match-center";
import { parseBambiniSponsorSnapshot } from "@/lib/live/bambini-sponsor";
import { goalTickerForMatch, parseGoalTickerSnapshot } from "@/lib/live/goal-ticker";
import type { LivePageData, LiveTeamRef } from "@/lib/db/live-queries";
import type { TournamentSponsors } from "@/types/partner";
import type { PublicLiveMessage } from "@/types/live-messages";
import type { TournamentMatchRecord } from "@/types/schedule";
import { tournamentScoringEnabled } from "@/lib/schedule/tournament-navigation";

export type PublicLiveWireSnapshot = {
  version: 1;
  generatedAt: string;
  data: Omit<LivePageData, "teamMap"> & { teamMapEntries: [string, LiveTeamRef][] };
  sponsors: TournamentSponsors;
  liveMessages: PublicLiveMessage[];
};
type Input = { data: LivePageData; generatedAt: string; sponsors?: TournamentSponsors; liveMessages?: PublicLiveMessage[] };

// A narrow public projection, not a serialization of database records or admin state.
// Never send optimistic write tokens, internal import metadata or no-scoring scores.
function publicMatch(m: TournamentMatchRecord, scoring: boolean): TournamentMatchRecord {
  return {
    id: m.id, tournamentId: m.tournamentId, groupId: m.groupId, fieldId: m.fieldId,
    homeApplicationId: m.homeApplicationId, awayApplicationId: m.awayApplicationId,
    homeExternalTeamId: m.homeExternalTeamId, awayExternalTeamId: m.awayExternalTeamId,
    scheduledAt: m.scheduledAt, durationMinutes: m.durationMinutes,
    homeScore: scoring ? m.homeScore : null, awayScore: scoring ? m.awayScore : null,
    status: m.status, phase: m.phase, sortOrder: m.sortOrder, round: m.round,
    homeSeed: m.homeSeed, awaySeed: m.awaySeed,
    nextMatchId: m.nextMatchId, nextMatchSlot: m.nextMatchSlot,
    loserNextMatchId: m.loserNextMatchId, loserNextMatchSlot: m.loserNextMatchSlot,
    decidedBy: scoring ? m.decidedBy : "regular",
    homePenalties: scoring ? m.homePenalties : null, awayPenalties: scoring ? m.awayPenalties : null,
    liveHomeScore: scoring ? m.liveHomeScore : null, liveAwayScore: scoring ? m.liveAwayScore : null,
    liveHomePenalties: scoring ? m.liveHomePenalties : null, liveAwayPenalties: scoring ? m.liveAwayPenalties : null,
    actualStartedAt: m.actualStartedAt, actualEndedAt: m.actualEndedAt,
    pausedAt: m.pausedAt, pauseTotalSeconds: m.pauseTotalSeconds, predictedKickoffAt: m.predictedKickoffAt,
  };
}

export function toPublicLiveWire({ data, generatedAt, sponsors, liveMessages }: Input): PublicLiveWireSnapshot {
  const scoring = data.primary != null && tournamentScoringEnabled({
    competitionFormat: data.league.competitionFormat,
    ageGroup: data.primary.ageGroup, playFormat: data.primary.playFormat,
  });
  const stage = data.stage ? {
    ready: data.stage.ready,
    groups: data.stage.groups.map(({ id, tournamentId, name, sortOrder }) => ({ id, tournamentId, name, sortOrder })),
    fields: data.stage.fields.map(({ id, tournamentId, name, sortOrder }) => ({ id, tournamentId, name, sortOrder })),
    roster: data.stage.roster,
    matches: data.stage.matches.map(m => publicMatch(m, scoring)),
  } : null;
  const ticker = scoring ? parseGoalTickerSnapshot(data.goalTicker) : null;
  const goalTicker = ticker ? {...ticker, matches: Object.fromEntries((stage?.matches??[]).flatMap(m=>{
    if (m.status!=="live" && m.status!=="completed") return [];
    const events=goalTickerForMatch(ticker,m.fieldId,m.id,m.status==="live"?m.liveHomeScore??0:m.homeScore,m.status==="live"?m.liveAwayScore??0:m.awayScore);
    return events.length?[[m.id,ticker.settings.history?events:events.slice(-1)] as const]:[];
  }))} : null;
  const matchCenter = scoring && data.primary && isPilotTournament(data.primary.id,Date.parse(generatedAt)) ? parseMatchCenter(data.matchCenter) : null;
  const activeCenter = matchCenter?.enabled && stage?.matches.some(m=>m.id===matchCenter.matchId && m.fieldId===matchCenter.fieldId && m.status==="live" && !!m.actualStartedAt && !!matchCenter.startedAt && Date.parse(m.actualStartedAt)===Date.parse(matchCenter.startedAt)) ? matchCenter : null;
  return { version: 1, generatedAt, sponsors: sponsors ?? { mainSponsor: null, partners: [] }, liveMessages: liveMessages ?? [],
    data: {
      selection: data.selection, primary: data.primary, todayAlso: data.todayAlso, upcoming: data.upcoming, past: data.past,
      goalTicker,
      ...(activeCenter ? {matchCenter:activeCenter} : {}),
      bambiniSponsor: !scoring && data.primary ? parseBambiniSponsorSnapshot(data.bambiniSponsor,(stage?.fields??[]).map(f=>f.id)) : null,
      stage, teamMapEntries: Array.from(data.teamMap.entries()), highlightMatches: [], recentResults: [],
      groups: scoring ? data.groups : [], knockoutRounds: scoring ? data.knockoutRounds : [],
      knockoutBracketRounds: scoring ? data.knockoutBracketRounds : [], knockoutPlacements: scoring ? data.knockoutPlacements : [],
      participants: data.participants, capacity: data.capacity,
      showLiveSpielplanCta: data.showLiveSpielplanCta, league: data.league,
    },
  };
}

export function hydratePublicLiveWire(wire: PublicLiveWireSnapshot): LivePageData {
  const { teamMapEntries, ...rest } = wire.data;
  return { ...rest, teamMap: new Map(teamMapEntries) };
}

/** Minimal validation protects the last successful view from gateway/error HTML or partial payloads. */
export function isPublicLiveWire(value: unknown): value is PublicLiveWireSnapshot {
  if (!value || typeof value !== "object") return false;
  const wire = value as PublicLiveWireSnapshot;
  return wire.version === 1 && typeof wire.generatedAt === "string" && Number.isFinite(Date.parse(wire.generatedAt)) &&
    !!wire.data && !!wire.data.league && Array.isArray(wire.data.teamMapEntries) &&
    wire.data.teamMapEntries.every(entry => Array.isArray(entry) && entry.length === 2 && typeof entry[0] === "string" && !!entry[1]) &&
    (wire.data.primary === null || (typeof wire.data.primary?.id === "string" && wire.data.stage?.ready === true)) &&
    Array.isArray(wire.data.groups) && Array.isArray(wire.data.participants) &&
    Array.isArray(wire.data.knockoutRounds) && Array.isArray(wire.data.knockoutBracketRounds) &&
    Array.isArray(wire.data.knockoutPlacements) && Array.isArray(wire.data.todayAlso) &&
    Array.isArray(wire.data.upcoming) && Array.isArray(wire.data.past) &&
    (wire.data.stage === null || (wire.data.stage?.ready && Array.isArray(wire.data.stage.matches) &&
      Array.isArray(wire.data.stage.roster) && Array.isArray(wire.data.stage.groups) && Array.isArray(wire.data.stage.fields))) &&
    !!wire.sponsors && Array.isArray(wire.sponsors.partners) && Array.isArray(wire.liveMessages);
}

