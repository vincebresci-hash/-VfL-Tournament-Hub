/**
 * CL Release 6.2 §E/§I — pure standings summaries shared by the live view (and
 * reusable by any surface). No database, no server imports, so it is unit
 * testable. The authoritative table maths stay in computeGroupStandings; this
 * module only groups members and shapes rows.
 *
 * Jeder gegen jeden has no groups: it produces one Gesamttabelle over all teams,
 * with the same columns and tie-breakers as every grouped table.
 */

import { computeGroupStandings } from "@/lib/schedule/standings";
import { publicTeamLabel } from "@/lib/schedule/names";
import type { PublicTournamentStage } from "@/lib/db/schedule-queries";
import type { PublicRosterEntry, TournamentMatchRecord } from "@/types/schedule";

export type LiveTeamRef = {
  id: string;
  label: string;
  clubName: string;
  teamName: string;
  logoUrl: string | null;
};

export type LiveStandingRow = {
  rank: number;
  team: LiveTeamRef;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
  goalDiff: number;
};

export type LiveGroupSummary = {
  id: string;
  name: string;
  teams: LiveTeamRef[];
  standings: LiveStandingRow[];
};

export function rosterTeamMap(roster: PublicRosterEntry[]) {
  const map = new Map<string, LiveTeamRef>();
  for (const entry of roster) {
    const id = entry.externalTeamId ?? entry.applicationId;
    const ref: LiveTeamRef = {
      id,
      label: entry.displayName ?? publicTeamLabel(entry.clubName, entry.teamName),
      clubName: entry.clubName,
      teamName: entry.teamName,
      logoUrl: entry.logoUrl ?? null,
    };
    map.set(id, ref);
    map.set(entry.applicationId, ref);
    if (entry.externalTeamId) {
      map.set(entry.externalTeamId, ref);
    }
  }
  return map;
}

export function resolveLiveTeam(
  map: Map<string, LiveTeamRef>,
  applicationId: string | null | undefined,
  externalTeamId: string | null | undefined,
): LiveTeamRef {
  const id = applicationId ?? externalTeamId ?? null;
  if (id && map.has(id)) {
    return map.get(id)!;
  }

  return {
    id: id ?? "unknown",
    label: "steht noch nicht fest",
    clubName: "Team",
    teamName: "",
    logoUrl: null,
  };
}

export function buildGroupSummaries(
  stage: PublicTournamentStage,
  teams: Map<string, LiveTeamRef>,
): LiveGroupSummary[] {
  const summarize = (
    id: string,
    name: string,
    members: PublicRosterEntry[],
    matches: TournamentMatchRecord[],
  ): LiveGroupSummary => {
    const memberIds = members.map((entry) => entry.externalTeamId ?? entry.applicationId);
    // Full Hub standings – no truncation; same computeGroupStandings as tournament detail.
    const standings = computeGroupStandings(memberIds, matches);
    return {
      id,
      name,
      teams: members.map((entry) => ({
        id: entry.externalTeamId ?? entry.applicationId,
        label: entry.displayName ?? publicTeamLabel(entry.clubName, entry.teamName),
        clubName: entry.clubName,
        teamName: entry.teamName,
        logoUrl: entry.logoUrl ?? null,
      })),
      standings: standings.map((row) => ({
        rank: row.rank,
        team: resolveLiveTeam(teams, row.applicationId, null),
        played: row.played,
        won: row.won,
        drawn: row.drawn,
        lost: row.lost,
        goalsFor: row.goalsFor,
        goalsAgainst: row.goalsAgainst,
        points: row.points,
        goalDiff: row.goalDiff,
      })),
    };
  };

  // §E: Jeder gegen jeden has no groups — show one Gesamttabelle over all teams.
  if (stage.groups.length === 0) {
    const members = [...stage.roster].sort((a, b) =>
      a.clubName.localeCompare(b.clubName, "de"),
    );
    const leagueMatches = stage.matches.filter((match) => match.phase !== "knockout");
    if (members.length === 0) {
      return [];
    }
    return [summarize("gesamttabelle", "Gesamttabelle", members, leagueMatches)];
  }

  return stage.groups.map((group) => {
    const members = stage.roster
      .filter((entry) => entry.groupId === group.id)
      .sort((a, b) => a.clubName.localeCompare(b.clubName, "de"));
    const groupMatches = stage.matches.filter(
      (match) => match.phase === "group" && match.groupId === group.id,
    );
    return summarize(group.id, group.name, members, groupMatches);
  });
}
