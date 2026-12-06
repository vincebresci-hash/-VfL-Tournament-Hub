/**
 * Release 7.1A — Smart Tournament Control HQ read model.
 * Presentation/orchestration only: metrics + per-field match boards.
 * No scoring mutations, no schedule shifts, no assistant apply.
 */

import { formatBerlinClock } from "@/lib/schedule/datetime";
import type { TournamentMode } from "@/lib/schedule/tournament-navigation";
import type {
  MatchStatus,
  TournamentFieldRecord,
  TournamentMatchRecord,
} from "@/types/schedule";

export type ControlHqMetrics = {
  total: number;
  scheduled: number;
  live: number;
  completed: number;
  cancelled: number;
  unassignedField: number;
  fieldsConfigured: number;
};

export type ControlHqMatchRow = {
  id: string;
  status: MatchStatus;
  phase: TournamentMatchRecord["phase"];
  homeLabel: string;
  awayLabel: string;
  scheduledClock: string | null;
  durationMinutes: number;
  officialScore: string | null;
  sortOrder: number;
  /** Live pause marker for Control HQ status chips (UI only). */
  pausedAt: string | null;
  /** True when predicted/actual kickoff is ≥1 min after planned kickoff. */
  delayed: boolean;
};

/** Presentation status for match chips — derived, not a DB status. */
export type ControlHqDisplayStatus =
  | "running"
  | "planned"
  | "paused"
  | "finished"
  | "delayed"
  | "cancelled";

export function controlHqDisplayStatus(
  match: Pick<ControlHqMatchRow, "status" | "pausedAt" | "delayed">,
): ControlHqDisplayStatus {
  if (match.status === "cancelled") return "cancelled";
  if (match.status === "completed") return "finished";
  if (match.status === "live") {
    return match.pausedAt ? "paused" : "running";
  }
  if (match.delayed) return "delayed";
  return "planned";
}

function isDelayedMatch(match: TournamentMatchRecord): boolean {
  if (match.status === "cancelled" || match.status === "completed") {
    return false;
  }
  const plannedMs = match.scheduledAt ? Date.parse(match.scheduledAt) : NaN;
  if (!Number.isFinite(plannedMs)) return false;

  const predictedMs = match.predictedKickoffAt
    ? Date.parse(match.predictedKickoffAt)
    : NaN;
  if (Number.isFinite(predictedMs) && predictedMs - plannedMs >= 60_000) {
    return true;
  }

  if (match.status === "live" && match.actualStartedAt) {
    const actualMs = Date.parse(match.actualStartedAt);
    if (Number.isFinite(actualMs) && actualMs - plannedMs >= 60_000) {
      return true;
    }
  }

  return false;
}

export type ControlHqFieldBoard = {
  fieldId: string | null;
  fieldName: string;
  sortOrder: number;
  liveCount: number;
  scheduledCount: number;
  completedCount: number;
  current: ControlHqMatchRow | null;
  upcoming: ControlHqMatchRow[];
  recentCompleted: ControlHqMatchRow[];
};

export type ControlHqModel = {
  tournamentId: string;
  mode: TournamentMode | null;
  scoringEnabled: boolean;
  metrics: ControlHqMetrics;
  fields: ControlHqFieldBoard[];
  nextKickoffClock: string | null;
  liveMatchCountLabel: string;
};

export type BuildControlHqModelInput = {
  tournamentId: string;
  fields: readonly TournamentFieldRecord[];
  matches: readonly TournamentMatchRecord[];
  teamLabels: Record<string, string>;
  mode?: TournamentMode | null;
};

function sideLabel(
  match: TournamentMatchRecord,
  side: "home" | "away",
  teamLabels: Record<string, string>,
) {
  const applicationId =
    side === "home" ? match.homeApplicationId : match.awayApplicationId;
  const externalId =
    side === "home" ? match.homeExternalTeamId : match.awayExternalTeamId;
  if (applicationId && teamLabels[applicationId]) {
    return teamLabels[applicationId];
  }
  if (externalId && teamLabels[externalId]) {
    return teamLabels[externalId];
  }
  const seed = side === "home" ? match.homeSeed : match.awaySeed;
  if (typeof seed === "number" && Number.isFinite(seed)) {
    return `Platz ${seed}`;
  }
  return side === "home" ? "Heim" : "Gast";
}

function officialScoreLabel(match: TournamentMatchRecord) {
  if (match.homeScore == null || match.awayScore == null) {
    return null;
  }
  const base = `${match.homeScore}:${match.awayScore}`;
  if (
    match.decidedBy === "penalties" &&
    match.homePenalties != null &&
    match.awayPenalties != null
  ) {
    return `${base} (${match.homePenalties}:${match.awayPenalties} n.E.)`;
  }
  return base;
}

function toMatchRow(
  match: TournamentMatchRecord,
  teamLabels: Record<string, string>,
): ControlHqMatchRow {
  return {
    id: match.id,
    status: match.status,
    phase: match.phase,
    homeLabel: sideLabel(match, "home", teamLabels),
    awayLabel: sideLabel(match, "away", teamLabels),
    scheduledClock: match.scheduledAt ? formatBerlinClock(match.scheduledAt) : null,
    durationMinutes: match.durationMinutes,
    officialScore: officialScoreLabel(match),
    sortOrder: match.sortOrder,
    pausedAt: match.pausedAt ?? null,
    delayed: isDelayedMatch(match),
  };
}

function matchSortAsc(a: TournamentMatchRecord, b: TournamentMatchRecord) {
  const aKey = a.scheduledAt ?? `9999-${String(a.sortOrder).padStart(4, "0")}`;
  const bKey = b.scheduledAt ?? `9999-${String(b.sortOrder).padStart(4, "0")}`;
  return aKey.localeCompare(bKey) || a.sortOrder - b.sortOrder;
}

function matchSortDesc(a: TournamentMatchRecord, b: TournamentMatchRecord) {
  return matchSortAsc(b, a);
}

function buildFieldBoard(
  fieldId: string | null,
  fieldName: string,
  sortOrder: number,
  matches: TournamentMatchRecord[],
  teamLabels: Record<string, string>,
): ControlHqFieldBoard {
  const live = matches.filter((m) => m.status === "live").sort(matchSortAsc);
  const scheduled = matches
    .filter((m) => m.status === "scheduled")
    .sort(matchSortAsc);
  const completed = matches
    .filter((m) => m.status === "completed")
    .sort(matchSortDesc);

  const currentMatch = live[0] ?? null;

  return {
    fieldId,
    fieldName,
    sortOrder,
    liveCount: live.length,
    scheduledCount: scheduled.length,
    completedCount: completed.length,
    current: currentMatch ? toMatchRow(currentMatch, teamLabels) : null,
    upcoming: scheduled.slice(0, 4).map((m) => toMatchRow(m, teamLabels)),
    recentCompleted: completed.slice(0, 2).map((m) => toMatchRow(m, teamLabels)),
  };
}

export function buildControlHqModel(
  input: BuildControlHqModelInput,
): ControlHqModel {
  const mode = input.mode ?? null;
  const scoringEnabled = mode !== "bambini-no-scoring";
  const matches = [...input.matches];

  const metrics: ControlHqMetrics = {
    total: matches.length,
    scheduled: matches.filter((m) => m.status === "scheduled").length,
    live: matches.filter((m) => m.status === "live").length,
    completed: matches.filter((m) => m.status === "completed").length,
    cancelled: matches.filter((m) => m.status === "cancelled").length,
    unassignedField: matches.filter(
      (m) => m.fieldId == null && m.status !== "cancelled",
    ).length,
    fieldsConfigured: input.fields.length,
  };

  const fieldsSorted = [...input.fields].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "de"),
  );

  const fieldBoards: ControlHqFieldBoard[] = fieldsSorted.map((field) =>
    buildFieldBoard(
      field.id,
      field.name,
      field.sortOrder,
      matches.filter((m) => m.fieldId === field.id),
      input.teamLabels,
    ),
  );

  const unassigned = matches.filter((m) => m.fieldId == null);
  if (unassigned.length > 0 || fieldsSorted.length === 0) {
    fieldBoards.push(
      buildFieldBoard(
        null,
        fieldsSorted.length === 0 ? "Keine Felder konfiguriert" : "Ohne Feld",
        Number.MAX_SAFE_INTEGER,
        unassigned,
        input.teamLabels,
      ),
    );
  }

  const nextScheduled = matches
    .filter((m) => m.status === "scheduled" && m.scheduledAt)
    .sort(matchSortAsc)[0];

  return {
    tournamentId: input.tournamentId,
    mode,
    scoringEnabled,
    metrics,
    fields: fieldBoards,
    nextKickoffClock: nextScheduled
      ? formatBerlinClock(nextScheduled.scheduledAt)
      : null,
    liveMatchCountLabel:
      metrics.live === 1 ? "1 Live-Spiel" : `${metrics.live} Live-Spiele`,
  };
}
