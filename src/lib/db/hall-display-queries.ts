import "server-only";
import { createClient, withAnonymousPublicRead } from "@/lib/supabase/server";
import { getTournamentParticipants, getTournamentParticipantsFromRoster } from "@/lib/db/tournament-participants-queries";
import { tournamentParticipantsToPublicRoster } from "@/lib/tournament-participants";
import { listTournamentSponsorsForSurface } from "@/lib/partners/queries";
import { rosterTeamMap } from "@/lib/live/live-standings";
import { parseGoalTickerSnapshot } from "@/lib/live/goal-ticker";
import { tournamentScoringEnabled } from "@/lib/schedule/tournament-navigation";
import type { HallUpdate, HallMetadata, HallStandingConfig } from "@/lib/control/hall-feed";
import type { TournamentMatchRecord } from "@/types/schedule";

export const HALL_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Admin caller must enforce tournaments.view. Guest caller must enforce the
 * signed, tournament-scoped read capability and use the anonymous RLS wrapper.
 * No spectator cache, no public HTTP request, no writes, no service role. */
export async function readHallUpdate(tournamentId: string, full: boolean, publishedOnly = false): Promise<HallUpdate | null> {
  if (!HALL_ID.test(tournamentId)) return null;
  const client = await createClient();
  const generatedAt = new Date().toISOString();
  const signal = AbortSignal.timeout(5_000);
  const tournamentQuery = client.from("tournaments").select("id,name,slug,age_group,play_format,competition_format,knockout_cutoff,league_matches_per_team").eq("id",tournamentId).is("archived_at",null);
  const visibleTournament = publishedOnly ? tournamentQuery.not("live_published_at","is",null) : tournamentQuery;
  const [tournament, result] = await Promise.all([
    visibleTournament.abortSignal(signal).maybeSingle(),
    client.from("tournament_matches").select("id,tournament_id,group_id,field_id,home_application_id,away_application_id,home_external_team_id,away_external_team_id,scheduled_at,duration_minutes,home_score,away_score,status,phase,sort_order,round,decided_by,home_penalties,away_penalties,live_home_score,live_away_score,live_home_penalties,live_away_penalties,actual_started_at,actual_ended_at,paused_at,pause_total_seconds").eq("tournament_id",tournamentId).order("sort_order").abortSignal(signal),
  ]);
  if (tournament.error || result.error) throw new Error("Hall feed unavailable");
  if (!tournament.data) return null;
  const row = tournament.data;
  const format = row.competition_format;
  if (format != null && format !== "round-robin" && format !== "groups-knockout" && format !== "champions-league" && format !== "bambini") throw new Error("Invalid hall competition format");
  const scoring = tournamentScoringEnabled({ competitionFormat: format, ageGroup: row.age_group, playFormat: row.play_format });
  const matches: TournamentMatchRecord[] = (result.data ?? []).map(m => ({
    id:m.id,tournamentId:m.tournament_id,groupId:m.group_id,fieldId:m.field_id,
    homeApplicationId:m.home_application_id,awayApplicationId:m.away_application_id,
    homeExternalTeamId:m.home_external_team_id ?? null,awayExternalTeamId:m.away_external_team_id ?? null,
    scheduledAt:m.scheduled_at,durationMinutes:m.duration_minutes,sortOrder:m.sort_order,
    status:m.status === "live" || m.status === "completed" || m.status === "cancelled" ? m.status : "scheduled",
    phase:m.phase === "knockout" ? "knockout" : "group",
    round: null,nextMatchId:null,nextMatchSlot:null,loserNextMatchId:null,loserNextMatchSlot:null,
    decidedBy:scoring && m.decided_by === "penalties" ? "penalties" : "regular",
    homeScore:scoring ? m.home_score : null,awayScore:scoring ? m.away_score : null,
    homePenalties:scoring ? m.home_penalties ?? null : null,awayPenalties:scoring ? m.away_penalties ?? null : null,
    liveHomeScore:scoring ? m.live_home_score ?? null : null,liveAwayScore:scoring ? m.live_away_score ?? null : null,
    liveHomePenalties:scoring ? m.live_home_penalties ?? null : null,liveAwayPenalties:scoring ? m.live_away_penalties ?? null : null,
    actualStartedAt:m.actual_started_at ?? null,actualEndedAt:m.actual_ended_at ?? null,
    pausedAt:m.paused_at ?? null,pauseTotalSeconds:m.pause_total_seconds ?? 0,
  }));
  // Goal effects are optional. A slow/unavailable ticker never blocks the
  // match feed for longer than this bounded read. No synthetic goal events.
  const ticker = async () => {
    if (!scoring || !matches.some(m=>m.status==="live")) return null;
    try {
      const readTicker = async () => {
        const tickerClient = publishedOnly ? await createClient() : client;
        const {data,error} = await tickerClient.rpc("get_public_goal_ticker_snapshot",{p_tournament_id:tournamentId}).abortSignal(AbortSignal.timeout(1_200));
        return error ? null : parseGoalTickerSnapshot(data);
      };
      // A transport error sets the anonymous scope's failure flag even if the
      // RPC returns a handled error. Keep it separate from required scores.
      return publishedOnly ? await withAnonymousPublicRead(readTicker, 1_200) : await readTicker();
    } catch { return null; }
  };
  const loadMetadata = async (): Promise<HallMetadata | undefined> => {
    if (!full) return undefined;
    const [fields, participants, sponsors] = await Promise.all([
      client.from("tournament_fields").select("id,tournament_id,name,sort_order").eq("tournament_id",tournamentId).order("sort_order").abortSignal(AbortSignal.timeout(5_000)),
      publishedOnly ? getTournamentParticipantsFromRoster(row.slug,tournamentId) : getTournamentParticipants(tournamentId),
      publishedOnly
        ? withAnonymousPublicRead(() => listTournamentSponsorsForSurface(tournamentId,"live"), 2_000).catch(() => ({ mainSponsor: null, partners: [] }))
        : listTournamentSponsorsForSurface(tournamentId,"live"),
    ]);
    if (fields.error || (matches.some(m=>m.fieldId) && !fields.data?.length) ||
        (matches.some(m=>m.homeApplicationId || m.homeExternalTeamId || m.awayApplicationId || m.awayExternalTeamId) && !participants.length)) {
      throw new Error("Hall metadata unavailable");
    }
    const roster = tournamentParticipantsToPublicRoster(participants);
    const singleTable = format === "champions-league" || format === "round-robin" || roster.every(entry => !entry.groupId);
    const grouped = new Map<string | null, { id: string | null; name: string; memberIds: string[] }>();
    for (const entry of roster) {
      const id = singleTable ? null : entry.groupId;
      if (!singleTable && !id) continue;
      const group = grouped.get(id) ?? { id, name: singleTable ? (format === "champions-league" ? "Ligaphase" : "Gesamttabelle") : entry.groupName ?? "Gruppe", memberIds: [] };
      group.memberIds.push(entry.applicationId);
      grouped.set(id, group);
    }
    const cutoff = row.knockout_cutoff;
    const standings: HallStandingConfig | undefined = scoring && roster.length > 0 && [...grouped.values()].reduce((sum,g) => sum + g.memberIds.length,0) === roster.length
      ? { groups: [...grouped.values()].sort((a,b) => a.name.localeCompare(b.name,"de")),
          knockoutCutoff: format === "champions-league" && (cutoff === 4 || cutoff === 8 || cutoff === 16) ? cutoff : null,
          matchesPerTeam: format === "champions-league" ? (row.league_matches_per_team ?? null) : null }
      : undefined;
    return { fields:(fields.data ?? []).map(f=>({id:f.id,tournamentId:f.tournament_id,name:f.name,sortOrder:f.sort_order})),
      teamMapEntries:[...rosterTeamMap(roster)],sponsors,standings };
  };
  const [goalTicker,metadata] = await Promise.all([ticker(),loadMetadata()]);
  return {version:1,tournamentId:row.id,tournamentName:row.name,scoring,generatedAt,matches,goalTicker,metadata};
}


/** Only callable after guest capability verification. Uses existing anonymous
 * client and public roster, never a privileged database client. No shared cache. */
export async function readGuestHallUpdate(id: string, full: boolean) {
  return withAnonymousPublicRead(() => readHallUpdate(id,full,true));
}

