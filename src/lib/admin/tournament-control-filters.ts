/**
 * Release 7.1.2 Module A — filters for `/admin/steuerung` overview.
 * Pure; Berlin calendar day via explicit `todayIso` (YYYY-MM-DD).
 */

import {
  compareTournamentsByOps,
  deriveTournamentOpsStatus,
  isActuallyRunning,
  type TournamentOpsStatus,
} from "@/lib/admin/tournament-ops-status";

export const CONTROL_SCOPE_FILTERS = [
  "all",
  "today",
  "live",
  "upcoming",
  "completed",
] as const;

export type ControlScopeFilter = (typeof CONTROL_SCOPE_FILTERS)[number];

export const CONTROL_SCOPE_LABELS: Record<ControlScopeFilter, string> = {
  all: "Alle",
  today: "Heute",
  live: "Live",
  upcoming: "Anstehend",
  completed: "Abgeschlossen",
};

export type ControlCenterTournament = {
  id: string;
  slug: string;
  name: string;
  ageGroup: string;
  date: string;
  startTime: string | null;
  status: "coming-soon" | "active" | "full" | "completed";
  livePublishedAt: string | null;
  archivedAt: string | null;
  opsStatus: TournamentOpsStatus;
  runningMatchCount: number;
  pausedMatchCount: number;
};

export type ControlCenterFilters = {
  query: string;
  ageGroup: string;
  /** YYYY-MM-DD or empty/"all" */
  date: string;
  scope: ControlScopeFilter;
  status: "all" | ControlCenterTournament["status"];
};

export const DEFAULT_CONTROL_CENTER_FILTERS: ControlCenterFilters = {
  query: "",
  ageGroup: "all",
  date: "all",
  scope: "all",
  status: "all",
};

function matchesQuery(tournament: ControlCenterTournament, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    tournament.name.toLowerCase().includes(q) ||
    tournament.ageGroup.toLowerCase().includes(q) ||
    tournament.slug.toLowerCase().includes(q)
  );
}

function matchesScope(
  tournament: ControlCenterTournament,
  scope: ControlScopeFilter,
  todayIso: string,
): boolean {
  switch (scope) {
    case "all":
      return true;
    case "today":
      return tournament.date === todayIso;
    case "live":
      // Actually running — not merely live-published.
      return isActuallyRunning(tournament.opsStatus);
    case "upcoming":
      return (
        tournament.opsStatus === "upcoming" ||
        tournament.opsStatus === "live-published"
      );
    case "completed":
      return tournament.opsStatus === "completed";
    default: {
      const _exhaustive: never = scope;
      return _exhaustive;
    }
  }
}

export function filterControlCenterTournaments(
  tournaments: readonly ControlCenterTournament[],
  filters: ControlCenterFilters,
  todayIso: string,
): ControlCenterTournament[] {
  return tournaments
    .filter((tournament) => {
      if (!matchesQuery(tournament, filters.query)) return false;
      if (filters.ageGroup !== "all" && tournament.ageGroup !== filters.ageGroup) {
        return false;
      }
      if (filters.date !== "all" && filters.date !== "" && tournament.date !== filters.date) {
        return false;
      }
      if (filters.status !== "all" && tournament.status !== filters.status) {
        return false;
      }
      if (!matchesScope(tournament, filters.scope, todayIso)) return false;
      return true;
    })
    .slice()
    .sort(compareTournamentsByOps);
}

export function resolveControlCenterSelection(
  tournaments: readonly ControlCenterTournament[],
  requestedId: string | null,
  filters: ControlCenterFilters,
  todayIso: string,
): string | null {
  const visible = filterControlCenterTournaments(tournaments, filters, todayIso);
  if (requestedId && visible.some((item) => item.id === requestedId)) {
    return requestedId;
  }
  if (requestedId && tournaments.some((item) => item.id === requestedId)) {
    // Explicit URL selection remains valid even if filters hide it.
    return requestedId;
  }
  return visible[0]?.id ?? null;
}

/** Build list items with derived ops status from match aggregates. */
export function buildControlCenterTournament(
  input: Omit<
    ControlCenterTournament,
    "opsStatus" | "runningMatchCount" | "pausedMatchCount"
  > & {
    runningMatchCount?: number;
    pausedMatchCount?: number;
  },
): ControlCenterTournament {
  const runningMatchCount = input.runningMatchCount ?? 0;
  const pausedMatchCount = input.pausedMatchCount ?? 0;
  const opsStatus = deriveTournamentOpsStatus({
    registrationStatus: input.status,
    livePublishedAt: input.livePublishedAt,
    archivedAt: input.archivedAt,
    runningMatchCount,
    pausedMatchCount,
  });
  return {
    ...input,
    runningMatchCount,
    pausedMatchCount,
    opsStatus,
  };
}
