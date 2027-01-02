import type { HallSnapshot } from "@/lib/control/hall-feed";
import { computeGroupStandings, standingsParticipantId } from "@/lib/schedule/standings";
import { championsLeagueQualificationState, championsLeagueQualificationStateLabel, championsLeagueRowQualification, isChampionsLeaguePhaseComplete } from "@/lib/tournaments/champions-league-public";
import type { LiveTeamRef } from "@/lib/live/live-standings";
import type { StandingRow } from "@/types/schedule";

export const HALL_TABLE_MS = 30_000;
export const HALL_FINAL_TABLE_MS = 5 * 60_000;

export type HallTableRow = StandingRow & { team: LiveTeamRef; qualification: "qualified" | "provisional" | "none" };
export type HallTableGroup = { name: string; rows: HallTableRow[]; qualificationLabel: string | null; leagueComplete: boolean };

/** No extra requests or state changes. A paused game is still live. The table
 * never covers any live game, penalty shootout, or the start of the KO phase. */
export function hallTableVisible(snapshot: HallSnapshot | null, now: number, enabled: boolean, stale: boolean, standings?: readonly HallTableGroup[]): boolean {
  if (!enabled || stale || !snapshot?.scoring || !snapshot.metadata.standings ||
      snapshot.matches.some(m => m.status === "live" || (m.phase === "knockout" && (m.status === "completed" || (m.status === "cancelled" && !!m.actualStartedAt))))) return false;
  const lastEnd = Math.max(-Infinity, ...snapshot.matches
    .filter(m => m.phase === "group" && m.status === "completed" && m.homeScore != null && m.awayScore != null)
    .map(m => Date.parse(m.actualEndedAt ?? "")).filter(Number.isFinite));
  const elapsed = now - lastEnd;
  if (!(elapsed >= 0 && elapsed < HALL_FINAL_TABLE_MS)) return false;
  const groups = standings ?? hallTableGroups(snapshot);
  const finalLeague = groups.length === 1 && groups[0].leagueComplete;
  return elapsed < (finalLeague ? HALL_FINAL_TABLE_MS : HALL_TABLE_MS);
}

/** Use the authoritative standings and qualification functions from the hub.
 * Fail closed on incomplete/ambiguous membership rather than display wrong ranks. */
export function hallTableGroups(snapshot: HallSnapshot | null): HallTableGroup[] {
  const config = snapshot?.metadata.standings;
  if (!snapshot?.scoring || !config || !Array.isArray(config.groups)) return [];
  const teams = new Map(snapshot.metadata.teamMapEntries);
  const completedLeague = snapshot.matches.filter(m => m.phase === "group");
  const result: HallTableGroup[] = [];
  for (const group of config.groups) {
    if (!group || !Array.isArray(group.memberIds) || !group.memberIds.length || typeof group.name !== "string") return [];
    const keyByTeam = new Map<string,string>();
    for (const id of group.memberIds) {
      const team = teams.get(id);
      if (!team || keyByTeam.has(team.id)) return [];
      keyByTeam.set(team.id,id);
    }
    const matches = completedLeague.filter(m => group.id === null || m.groupId === group.id).map(match => {
      const canonical = (applicationId: string | null, externalTeamId: string | null | undefined) => {
        const id = standingsParticipantId(applicationId, externalTeamId);
        return (id && keyByTeam.get(teams.get(id)?.id ?? "")) || null;
      };
      return { ...match, homeApplicationId: canonical(match.homeApplicationId,match.homeExternalTeamId),
        awayApplicationId: canonical(match.awayApplicationId,match.awayExternalTeamId), homeExternalTeamId:null, awayExternalTeamId:null };
    });
    if (matches.some(m => m.status === "completed" && (!m.homeApplicationId || !m.awayApplicationId))) return [];
    const rows = computeGroupStandings(group.memberIds,matches);
    const cutoff = config.groups.length === 1 && (config.knockoutCutoff === 4 || config.knockoutCutoff === 8 || config.knockoutCutoff === 16) && rows.length >= config.knockoutCutoff ? config.knockoutCutoff : null;
    const complete = cutoff !== null && isChampionsLeaguePhaseComplete({ standings:rows, matches, matchesPerTeam:config.matchesPerTeam });
    const state = championsLeagueQualificationState({complete,standings:rows});
    result.push({name:group.name, leagueComplete:complete, qualificationLabel:cutoff === null ? null : championsLeagueQualificationStateLabel({state,knockoutCutoff:cutoff}),
      rows:rows.map(row => ({...row,team:teams.get(row.applicationId)!,qualification:cutoff === null ? "none" : championsLeagueRowQualification({rank:row.rank,state,knockoutCutoff:cutoff})}))});
  }
  return result;
}
