import { createClient } from "@/lib/supabase/server";
import { getTournamentParticipantsFromRoster } from "@/lib/db/tournament-participants-queries";
import { tournamentParticipantsToPublicRoster } from "@/lib/tournament-participants";
import { isMissingRelationError } from "@/lib/db/errors";
import type {
  TournamentFieldRow,
  TournamentGroupMemberRow,
  TournamentGroupRow,
  TournamentMatchRow,
} from "@/lib/supabase/database";
import type {
  DecidedBy,
  KnockoutRound,
  KnockoutSlot,
  MatchPhase,
  MatchStatus,
  PublicRosterEntry,
  TournamentFieldRecord,
  TournamentGroupRecord,
  TournamentMatchRecord,
} from "@/types/schedule";

export type AdminTournamentStage = {
  ready: boolean;
  groups: TournamentGroupRecord[];
  memberIdsByGroupId: Record<string, string[]>;
  /** Opaque participant id → typed application/external ref from group membership. */
  participantRefById: Record<string, { applicationId: string | null; externalTeamId: string | null }>;
  groupIdByApplicationId: Record<string, string>;
  fields: TournamentFieldRecord[];
  matches: TournamentMatchRecord[];
};

export type PublicTournamentStage = {
  ready: boolean;
  roster: PublicRosterEntry[];
  groups: TournamentGroupRecord[];
  fields: TournamentFieldRecord[];
  matches: TournamentMatchRecord[];
};

function asMatchStatus(value: string | null | undefined): MatchStatus {
  if (
    value === "scheduled" ||
    value === "live" ||
    value === "completed" ||
    value === "cancelled"
  ) {
    return value;
  }

  return "scheduled";
}

function asMatchPhase(value: string | null | undefined): MatchPhase {
  return value === "knockout" ? "knockout" : "group";
}

function asKnockoutRound(value: string | null | undefined): KnockoutRound | null {
  if (
    value === "round-of-16" ||
    value === "quarterfinal" ||
    value === "semifinal" ||
    value === "third-place" ||
    value === "final" ||
    value === "placement-5" ||
    value === "placement-7"
  ) {
    return value;
  }

  return null;
}

function asKnockoutSlot(value: string | null | undefined): KnockoutSlot | null {
  return value === "home" || value === "away" ? value : null;
}

function asDecidedBy(value: string | null | undefined): DecidedBy {
  return value === "penalties" ? "penalties" : "regular";
}

function mapGroup(row: TournamentGroupRow): TournamentGroupRecord {
  return {
    id: row.id,
    tournamentId: row.tournament_id,
    name: row.name,
    sortOrder: row.sort_order,
    externalSource: row.external_source ?? null,
    externalId: row.external_id ?? null,
    manualOverride: Boolean(row.manual_override),
  };
}

function mapField(row: TournamentFieldRow): TournamentFieldRecord {
  return {
    id: row.id,
    tournamentId: row.tournament_id,
    name: row.name,
    sortOrder: row.sort_order,
    externalSource: row.external_source ?? null,
    externalId: row.external_id ?? null,
    manualOverride: Boolean(row.manual_override),
  };
}

function mapMatch(row: TournamentMatchRow): TournamentMatchRecord {
  return {
    id: row.id,
    tournamentId: row.tournament_id,
    groupId: row.group_id,
    fieldId: row.field_id,
    homeApplicationId: row.home_application_id,
    awayApplicationId: row.away_application_id,
    homeExternalTeamId: row.home_external_team_id ?? null,
    awayExternalTeamId: row.away_external_team_id ?? null,
    scheduledAt: row.scheduled_at,
    durationMinutes: row.duration_minutes,
    homeScore: row.home_score,
    awayScore: row.away_score,
    status: asMatchStatus(row.status),
    phase: asMatchPhase(row.phase),
    sortOrder: row.sort_order,
    round: asKnockoutRound(row.round),
    homeSeed: row.home_seed ?? null,
    awaySeed: row.away_seed ?? null,
    nextMatchId: row.next_match_id ?? null,
    nextMatchSlot: asKnockoutSlot(row.next_match_slot),
    loserNextMatchId: row.loser_next_match_id ?? null,
    loserNextMatchSlot: asKnockoutSlot(row.loser_next_match_slot),
    decidedBy: asDecidedBy(row.decided_by),
    homePenalties: row.home_penalties ?? null,
    awayPenalties: row.away_penalties ?? null,
    externalSource: row.external_source ?? null,
    externalId: row.external_id ?? null,
    manualOverride: Boolean(row.manual_override),
    // Release 7.1B — interim live fields; legacy rows (pre-migration) fall back.
    liveHomeScore: row.live_home_score ?? null,
    liveAwayScore: row.live_away_score ?? null,
    liveHomePenalties: row.live_home_penalties ?? null,
    liveAwayPenalties: row.live_away_penalties ?? null,
    actualStartedAt: row.actual_started_at ?? null,
    actualEndedAt: row.actual_ended_at ?? null,
    pausedAt: row.paused_at ?? null,
    pauseTotalSeconds: row.pause_total_seconds ?? 0,
    predictedKickoffAt: row.predicted_kickoff_at ?? null,
    rowVersion: row.row_version ?? 1,
  };
}


function emptyStage(ready: boolean): AdminTournamentStage {
  return {
    ready,
    groups: [],
    memberIdsByGroupId: {},
    participantRefById: {},
    groupIdByApplicationId: {},
    fields: [],
    matches: [],
  };
}

export async function getAdminTournamentStage(
  tournamentId: string,
  client?: Awaited<ReturnType<typeof createClient>>,
): Promise<AdminTournamentStage> {
  const supabase = client ?? (await createClient());
  const [groupsResult, fieldsResult, matchesResult] = await Promise.all([
    supabase
      .from("tournament_groups")
      .select("*")
      .eq("tournament_id", tournamentId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("tournament_fields")
      .select("*")
      .eq("tournament_id", tournamentId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("tournament_matches")
      .select("*")
      .eq("tournament_id", tournamentId)
      .order("sort_order", { ascending: true }),
  ]);

  if (
    groupsResult.error &&
    isMissingRelationError(groupsResult.error)
  ) {
    return emptyStage(false);
  }

  if (groupsResult.error || fieldsResult.error || matchesResult.error) {
    return emptyStage(false);
  }

  const groups = ((groupsResult.data ?? []) as TournamentGroupRow[]).map(mapGroup);
  const groupIds = groups.map((group) => group.id);
  const membersResult =
    groupIds.length === 0
      ? { data: [] as TournamentGroupMemberRow[], error: null }
      : await supabase
          .from("tournament_group_members")
          .select("*")
          .in("group_id", groupIds);

  if (membersResult.error && !isMissingRelationError(membersResult.error)) {
    return emptyStage(false);
  }

  const members = (membersResult.data ?? []) as TournamentGroupMemberRow[];
  const memberIdsByGroupId: Record<string, string[]> = {};
  const participantRefById: Record<
    string,
    { applicationId: string | null; externalTeamId: string | null }
  > = {};
  const groupIdByApplicationId: Record<string, string> = {};

  for (const group of groups) {
    memberIdsByGroupId[group.id] = [];
  }

  for (const member of members) {
    const applicationId = member.application_id ?? null;
    const externalTeamId = member.external_team_id ?? null;
    const participantId = applicationId ?? externalTeamId;
    if (!participantId) {
      continue;
    }

    memberIdsByGroupId[member.group_id] = [
      ...(memberIdsByGroupId[member.group_id] ?? []),
      participantId,
    ];
    participantRefById[participantId] = {
      applicationId: applicationId ? applicationId : null,
      externalTeamId: applicationId ? null : externalTeamId,
    };
    groupIdByApplicationId[participantId] = member.group_id;
  }

  return {
    ready: true,
    groups,
    memberIdsByGroupId,
    participantRefById,
    groupIdByApplicationId,
    fields: ((fieldsResult.data ?? []) as TournamentFieldRow[]).map(mapField),
    matches: ((matchesResult.data ?? []) as TournamentMatchRow[]).map(mapMatch),
  };
}

export async function getPublicTournamentStage(
  slug: string,
  tournamentId: string,
): Promise<PublicTournamentStage> {
  const supabase = await createClient();
  const [groupsResult, fieldsResult, matchesResult, participants] = await Promise.all([
    supabase
      .from("tournament_groups")
      .select("*")
      .eq("tournament_id", tournamentId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("tournament_fields")
      .select("*")
      .eq("tournament_id", tournamentId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("tournament_matches")
      .select("*")
      .eq("tournament_id", tournamentId)
      .order("sort_order", { ascending: true }),
    getTournamentParticipantsFromRoster(slug, tournamentId),
  ]);

  const missing =
    (groupsResult.error && isMissingRelationError(groupsResult.error));

  if (missing) {
    return {
      ready: false,
      roster: [],
      groups: [],
      fields: [],
      matches: [],
    };
  }

  const groups = ((groupsResult.data ?? []) as TournamentGroupRow[]).map(mapGroup);
  const groupSortById = new Map(groups.map((group) => [group.id, group.sortOrder]));

  return {
    ready: !groupsResult.error && !fieldsResult.error && !matchesResult.error,
    roster: tournamentParticipantsToPublicRoster(participants).map((entry) => ({
      ...entry,
      groupSortOrder:
        entry.groupId != null ? (groupSortById.get(entry.groupId) ?? null) : null,
    })),
    groups,
    fields: ((fieldsResult.data ?? []) as TournamentFieldRow[]).map(mapField),
    matches: ((matchesResult.data ?? []) as TournamentMatchRow[]).map(mapMatch),
  };
}
