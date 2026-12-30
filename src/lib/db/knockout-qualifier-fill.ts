import "server-only";

import { createClient } from "@/lib/supabase/server";
import { getAdminTournamentStage, type AdminTournamentStage } from "@/lib/db/schedule-queries";
import { readStoredLeagueScheduleConfig } from "@/lib/db/league-config-read";
import { matchSideDbColumns, matchSideParticipantId } from "@/lib/schedule/admin";
import { fillKnockoutSeeds } from "@/lib/schedule/league-knockout-persistence";
import { planGroupsKnockoutQualifierFill } from "@/lib/schedule/groups-knockout-fill";
import { computeGroupStandings } from "@/lib/schedule/standings";
import { isChampionsLeaguePhaseComplete } from "@/lib/tournaments/champions-league-public";
import { toUserFacingDbError } from "@/lib/db/errors";
import type { ScheduleParticipantRef } from "@/lib/schedule/admin";
import { isModuleFWritesEnabled } from "@/lib/admin/ops-write-gates";
import {
  applyKnockoutControlWrites,
  type KnockoutControlWrite,
  type OpsRpcClient,
} from "@/lib/db/atomic-ops-writes";
import type { TournamentMatchRecord } from "@/types/schedule";

type FillClient = Awaited<ReturnType<typeof createClient>>;

export type QualifierFillAssignment = {
  id: string;
  slot: "home" | "away";
  participantId: string;
};

function resolveStageRef(
  participantRefById: Record<string, ScheduleParticipantRef>,
  participantId: string,
): ScheduleParticipantRef | null {
  if (participantRefById[participantId]) {
    return participantRefById[participantId]!;
  }
  const bare = participantId.replace(/^(application|external):/, "");
  return participantRefById[bare] ?? null;
}

function applyAssignmentsToMatches(
  matches: TournamentMatchRecord[],
  stage: AdminTournamentStage,
  assignments: QualifierFillAssignment[],
): { matches: TournamentMatchRecord[]; error: string | null } {
  const next = matches.map((match) => ({ ...match }));
  const byId = new Map(next.map((match) => [match.id, match]));
  for (const assignment of assignments) {
    const ref = resolveStageRef(stage.participantRefById, assignment.participantId);
    const match = byId.get(assignment.id);
    if (!ref || !match) {
      return { matches, error: "Eine qualifizierte Mannschaft konnte keinem Teilnehmer zugeordnet werden." };
    }
    if (assignment.slot === "home") {
      match.homeApplicationId = ref.applicationId;
      match.homeExternalTeamId = ref.externalTeamId;
    } else {
      match.awayApplicationId = ref.applicationId;
      match.awayExternalTeamId = ref.externalTeamId;
    }
  }
  return { matches: next, error: null };
}

function writesFromAssignments(
  stage: AdminTournamentStage,
  assignments: QualifierFillAssignment[],
): { writes: KnockoutControlWrite[]; error: string | null } {
  const simulated = applyAssignmentsToMatches(stage.matches, stage, assignments);
  if (simulated.error) {
    return { writes: [], error: simulated.error };
  }
  const ids = new Set(assignments.map((assignment) => assignment.id));
  const writes: KnockoutControlWrite[] = [];
  for (const match of simulated.matches) {
    if (!ids.has(match.id)) {
      continue;
    }
    const current = stage.matches.find((row) => row.id === match.id);
    if (!current) {
      continue;
    }
    writes.push({
      id: match.id,
      expected_row_version: current.rowVersion ?? 1,
      home_application_id: match.homeApplicationId,
      home_external_team_id: match.homeExternalTeamId ?? null,
      away_application_id: match.awayApplicationId,
      away_external_team_id: match.awayExternalTeamId ?? null,
    });
  }
  return { writes, error: null };
}

async function persistSequentialAssignments(
  supabase: FillClient,
  tournamentId: string,
  stage: AdminTournamentStage,
  assignments: QualifierFillAssignment[],
): Promise<{ filled: number; error: string | null }> {
  for (const assignment of assignments) {
    const ref = resolveStageRef(stage.participantRefById, assignment.participantId);
    if (!ref) {
      return { filled: 0, error: "Eine qualifizierte Mannschaft konnte keinem Teilnehmer zugeordnet werden." };
    }
    const { error } = await supabase
      .from("tournament_matches")
      .update({ ...matchSideDbColumns(assignment.slot, ref) })
      .eq("id", assignment.id)
      .eq("tournament_id", tournamentId);
    if (error) {
      return {
        filled: 0,
        error: toUserFacingDbError("Die qualifizierten Mannschaften konnten nicht eingesetzt werden.", error),
      };
    }
  }
  return { filled: assignments.length, error: null };
}

export async function planChampionsLeagueKnockoutQualifierFill(
  tournamentId: string,
  client?: FillClient,
): Promise<{ assignments: QualifierFillAssignment[]; error: string | null; stage: AdminTournamentStage | null }> {
  const supabase = client ?? (await createClient());
  const leagueConfig = await readStoredLeagueScheduleConfig(tournamentId, supabase);
  if (leagueConfig.status === "error" || leagueConfig.status === "not_found") {
    return { assignments: [], error: leagueConfig.status === "error" ? leagueConfig.message : "Das Turnier wurde nicht gefunden.", stage: null };
  }
  if (
    leagueConfig.status !== "ok" ||
    leagueConfig.competitionFormat !== "champions-league" ||
    leagueConfig.leagueMatchesPerTeam == null
  ) {
    return { assignments: [], error: null, stage: null };
  }

  const stage = await getAdminTournamentStage(tournamentId, supabase);
  if (stage.groups.length !== 1) {
    return { assignments: [], error: null, stage };
  }
  const leagueGroup = stage.groups[0]!;
  const memberIds = stage.memberIdsByGroupId[leagueGroup.id] ?? [];
  const leagueMatches = stage.matches.filter(
    (match) => match.phase !== "knockout" && match.groupId === leagueGroup.id,
  );
  const standingRows = computeGroupStandings(memberIds, leagueMatches);

  const complete = isChampionsLeaguePhaseComplete({
    standings: standingRows.map((row) => ({ played: row.played })),
    matches: leagueMatches.map((match) => ({
      status: match.status,
      homeScore: match.homeScore,
      awayScore: match.awayScore,
    })),
    matchesPerTeam: leagueConfig.leagueMatchesPerTeam,
  });
  if (!complete) {
    return { assignments: [], error: null, stage };
  }

  const knockoutMatches = stage.matches.filter((match) => match.phase === "knockout");
  if (knockoutMatches.length === 0) {
    return { assignments: [], error: null, stage };
  }

  const fill = fillKnockoutSeeds({
    standings: standingRows.map((row) => ({ rank: row.rank, participantId: row.applicationId })),
    matches: knockoutMatches.map((match) => ({
      id: match.id,
      homeSeed: match.homeSeed ?? null,
      awaySeed: match.awaySeed ?? null,
      homeParticipantId: matchSideParticipantId(match, "home"),
      awayParticipantId: matchSideParticipantId(match, "away"),
      hasResult:
        match.status === "completed" || match.homeScore != null || match.awayScore != null,
    })),
  });
  if (fill.error) {
    return { assignments: [], error: fill.error, stage };
  }
  return { assignments: fill.assignments, error: null, stage };
}

export async function planGroupsKnockoutQualifierAssignments(
  tournamentId: string,
  client?: FillClient,
): Promise<{ assignments: QualifierFillAssignment[]; error: string | null; stage: AdminTournamentStage | null }> {
  const supabase = client ?? (await createClient());
  const leagueConfig = await readStoredLeagueScheduleConfig(tournamentId, supabase);
  if (leagueConfig.status === "error" || leagueConfig.status === "not_found") {
    return { assignments: [], error: leagueConfig.status === "error" ? leagueConfig.message : "Das Turnier wurde nicht gefunden.", stage: null };
  }
  if (leagueConfig.status === "ok" && leagueConfig.competitionFormat === "champions-league") {
    return { assignments: [], error: null, stage: null };
  }
  if (leagueConfig.status === "ok" && leagueConfig.competitionFormat === "bambini") {
    return { assignments: [], error: null, stage: null };
  }

  const stage = await getAdminTournamentStage(tournamentId, supabase);
  if (!stage.ready || stage.groups.length < 2) {
    return { assignments: [], error: null, stage };
  }
  const knockoutMatches = stage.matches.filter((match) => match.phase === "knockout");
  const plan = planGroupsKnockoutQualifierFill({
    groups: stage.groups,
    memberIdsByGroupId: stage.memberIdsByGroupId,
    matches: stage.matches,
    knockoutMatches,
  });
  if (plan.error) {
    return { assignments: [], error: plan.error, stage };
  }
  return { assignments: plan.assignments, error: null, stage };
}

/**
 * CL Release 6.1 §E — insert the qualified teams into the already-planned
 * knockout placeholders once the league table is final.
 *
 * When Module F atomic writes are enabled, persistence goes through the
 * SECURITY DEFINER RPC. Otherwise the existing sequential 7.1 path remains.
 */
export async function fillChampionsLeagueKnockoutQualifiers(
  tournamentId: string,
  client?: FillClient,
): Promise<{ filled: number; error: string | null }> {
  const supabase = client ?? (await createClient());
  const planned = await planChampionsLeagueKnockoutQualifierFill(tournamentId, supabase);
  if (planned.error) {
    return { filled: 0, error: planned.error };
  }
  if (planned.assignments.length === 0 || !planned.stage) {
    return { filled: 0, error: null };
  }

  if (!isModuleFWritesEnabled()) {
    return persistSequentialAssignments(supabase, tournamentId, planned.stage, planned.assignments);
  }

  const prepared = writesFromAssignments(planned.stage, planned.assignments);
  if (prepared.error) {
    return { filled: 0, error: prepared.error };
  }
  const persistError = await applyKnockoutControlWrites(
    supabase as unknown as OpsRpcClient,
    tournamentId,
    prepared.writes,
  );
  if (persistError) {
    return { filled: 0, error: persistError };
  }
  return { filled: planned.assignments.length, error: null };
}

export async function fillGroupsKnockoutQualifiers(
  tournamentId: string,
  client?: FillClient,
): Promise<{ filled: number; error: string | null }> {
  if (!isModuleFWritesEnabled()) {
    return { filled: 0, error: null };
  }
  const supabase = client ?? (await createClient());
  const planned = await planGroupsKnockoutQualifierAssignments(tournamentId, supabase);
  if (planned.error) {
    return { filled: 0, error: planned.error };
  }
  if (planned.assignments.length === 0 || !planned.stage) {
    return { filled: 0, error: null };
  }
  const prepared = writesFromAssignments(planned.stage, planned.assignments);
  if (prepared.error) {
    return { filled: 0, error: prepared.error };
  }
  const persistError = await applyKnockoutControlWrites(
    supabase as unknown as OpsRpcClient,
    tournamentId,
    prepared.writes,
  );
  if (persistError) {
    return { filled: 0, error: persistError };
  }
  return { filled: planned.assignments.length, error: null };
}

export { applyAssignmentsToMatches, writesFromAssignments };
