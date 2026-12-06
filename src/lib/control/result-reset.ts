/**
 * Release 7.1G — pure result-reset planning (no I/O).
 *
 * Single-match and full-tournament resets clear official + interim scores back
 * to unplayed (`scheduled`, scores null) — never 0:0. Pairings, times, fields,
 * seeds and bracket links stay unless KO participants must be cleared.
 */

import type { MatchStatus, TournamentMatchRecord } from "@/types/schedule";

export const RESULT_RESET_CLEAR_FIELDS = {
  home_score: null,
  away_score: null,
  home_penalties: null,
  away_penalties: null,
  decided_by: "regular" as const,
  live_home_score: null,
  live_away_score: null,
  live_home_penalties: null,
  live_away_penalties: null,
  actual_started_at: null,
  actual_ended_at: null,
  paused_at: null,
  pause_total_seconds: 0,
  status: "scheduled" as const,
  manual_override: true,
} as const;

export type ResultResetMatch = Pick<
  TournamentMatchRecord,
  | "id"
  | "phase"
  | "status"
  | "homeScore"
  | "awayScore"
  | "homePenalties"
  | "awayPenalties"
  | "liveHomeScore"
  | "liveAwayScore"
  | "actualStartedAt"
  | "actualEndedAt"
  | "pausedAt"
  | "nextMatchId"
  | "loserNextMatchId"
  | "homeSeed"
  | "awaySeed"
  | "homeApplicationId"
  | "awayApplicationId"
  | "homeExternalTeamId"
  | "awayExternalTeamId"
  | "fieldId"
  | "scheduledAt"
  | "round"
> & { rowVersion?: number };

export type DependentKnockoutConflict = {
  matchId: string;
  round: string | null;
  status: MatchStatus;
  reason: "live" | "completed" | "has_score";
};

export type SingleMatchResetPlan =
  | {
      ok: true;
      matchId: string;
      expectedRowVersion: number;
      cascadeMatchIds: string[];
      clearKnockoutParticipants: string[];
      requiresCascadeConfirm: false;
    }
  | {
      ok: false;
      code: "not_found" | "already_unplayed" | "dependent_started" | "invalid_version";
      message: string;
      blocked: DependentKnockoutConflict[];
      cascadeMatchIds: string[];
    }
  | {
      ok: true;
      matchId: string;
      expectedRowVersion: number;
      cascadeMatchIds: string[];
      clearKnockoutParticipants: string[];
      requiresCascadeConfirm: true;
      blocked: DependentKnockoutConflict[];
    };

export type FullTournamentResetPlan = {
  matchIds: string[];
  clearKnockoutParticipantIds: string[];
  preservePairingMatchIds: string[];
};

function matchHasPlayState(match: ResultResetMatch): boolean {
  return (
    match.status === "live" ||
    match.status === "completed" ||
    match.homeScore != null ||
    match.awayScore != null ||
    match.liveHomeScore != null ||
    match.liveAwayScore != null ||
    match.actualStartedAt != null ||
    match.pausedAt != null
  );
}

function isUnplayedScheduled(match: ResultResetMatch): boolean {
  return (
    match.status === "scheduled" &&
    match.homeScore == null &&
    match.awayScore == null &&
    match.liveHomeScore == null &&
    match.liveAwayScore == null &&
    match.actualStartedAt == null &&
    match.pausedAt == null
  );
}

/** Walk next/loser edges from a source match (BFS). */
export function findDependentKnockoutIds(
  sourceId: string,
  matches: readonly ResultResetMatch[],
): string[] {
  const byId = new Map(matches.map((match) => [match.id, match]));
  const ordered: string[] = [];
  const seen = new Set<string>();
  const queue = [sourceId];

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    const current = byId.get(currentId);
    if (!current) continue;
    for (const nextId of [current.nextMatchId, current.loserNextMatchId]) {
      if (!nextId || seen.has(nextId)) continue;
      const next = byId.get(nextId);
      if (!next || next.phase !== "knockout") continue;
      seen.add(nextId);
      ordered.push(nextId);
      queue.push(nextId);
    }
  }

  return ordered;
}

function conflictFor(match: ResultResetMatch): DependentKnockoutConflict | null {
  if (match.status === "live") {
    return { matchId: match.id, round: match.round, status: match.status, reason: "live" };
  }
  if (match.status === "completed") {
    return {
      matchId: match.id,
      round: match.round,
      status: match.status,
      reason: "completed",
    };
  }
  if (match.homeScore != null || match.awayScore != null) {
    return {
      matchId: match.id,
      round: match.round,
      status: match.status,
      reason: "has_score",
    };
  }
  return null;
}

/**
 * Plan a single-match reset. Unstarted KO dependents are listed for participant
 * refresh/clear. Started/finished dependents require explicit cascade confirm.
 */
export function planSingleMatchResultReset(input: {
  matchId: string;
  matches: readonly ResultResetMatch[];
  cascadeConfirmed?: boolean;
}): SingleMatchResetPlan {
  const match = input.matches.find((row) => row.id === input.matchId);
  if (!match) {
    return {
      ok: false,
      code: "not_found",
      message: "Das Spiel wurde nicht gefunden.",
      blocked: [],
      cascadeMatchIds: [],
    };
  }

  const version = match.rowVersion ?? 1;
  if (!Number.isInteger(version) || version < 1) {
    return {
      ok: false,
      code: "invalid_version",
      message: "Ungültige Spielversion.",
      blocked: [],
      cascadeMatchIds: [],
    };
  }

  if (!matchHasPlayState(match)) {
    return {
      ok: false,
      code: "already_unplayed",
      message: "Dieses Spiel ist bereits ungespielt.",
      blocked: [],
      cascadeMatchIds: [],
    };
  }

  const dependentIds = findDependentKnockoutIds(match.id, input.matches);
  const dependents = dependentIds
    .map((id) => input.matches.find((row) => row.id === id))
    .filter((row): row is ResultResetMatch => row != null);

  const blocked = dependents
    .map(conflictFor)
    .filter((row): row is DependentKnockoutConflict => row != null);

  const cascadeMatchIds = dependents.filter(matchHasPlayState).map((row) => row.id);
  const clearKnockoutParticipants = dependents
    .filter((row) => row.phase === "knockout")
    .map((row) => row.id);

  if (blocked.length > 0 && input.cascadeConfirmed !== true) {
    return {
      ok: false,
      code: "dependent_started",
      message:
        "Abhängige K.-o.-Spiele sind bereits gestartet oder beendet. Bestätige den Cascade-Reset, um auch diese Ergebnisse zurückzusetzen.",
      blocked,
      cascadeMatchIds,
    };
  }

  if (blocked.length > 0 && input.cascadeConfirmed === true) {
    return {
      ok: true,
      matchId: match.id,
      expectedRowVersion: version,
      cascadeMatchIds,
      clearKnockoutParticipants,
      requiresCascadeConfirm: true,
      blocked,
    };
  }

  return {
    ok: true,
    matchId: match.id,
    expectedRowVersion: version,
    cascadeMatchIds,
    clearKnockoutParticipants,
    requiresCascadeConfirm: false,
  };
}

/**
 * Full tournament result reset for re-sim: clear every play state, keep group
 * pairings, clear KO participants (structure/seeds/times/fields remain).
 */
export function planFullTournamentResultReset(
  matches: readonly ResultResetMatch[],
): FullTournamentResetPlan {
  const matchIds = matches.filter(matchHasPlayState).map((match) => match.id);
  const clearKnockoutParticipantIds = matches
    .filter((match) => match.phase === "knockout")
    .map((match) => match.id);
  const preservePairingMatchIds = matches
    .filter((match) => match.phase !== "knockout")
    .map((match) => match.id);

  return { matchIds, clearKnockoutParticipantIds, preservePairingMatchIds };
}

/** Snapshot used to compare a reset tournament to an unplayed baseline. */
export function unplayedResultFingerprint(matches: readonly ResultResetMatch[]): string {
  const rows = [...matches]
    .map((match) => ({
      id: match.id,
      phase: match.phase,
      status: isUnplayedScheduled(match) ? "scheduled" : match.status,
      homeScore: match.homeScore,
      awayScore: match.awayScore,
      live: match.liveHomeScore ?? match.liveAwayScore ?? null,
      home: match.homeApplicationId ?? match.homeExternalTeamId ?? null,
      away: match.awayApplicationId ?? match.awayExternalTeamId ?? null,
      fieldId: match.fieldId,
      scheduledAt: match.scheduledAt,
      homeSeed: match.homeSeed ?? null,
      awaySeed: match.awaySeed ?? null,
    }))
    .sort((a, b) => a.id.localeCompare(b.id));
  return JSON.stringify(rows);
}

export function isMatchUnplayedForReset(match: ResultResetMatch): boolean {
  return isUnplayedScheduled(match);
}
