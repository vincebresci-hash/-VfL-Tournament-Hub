/**
 * Release 7.1.2 Module A — filters for `/admin/steuerung` overview.
 * Pure; Berlin calendar day via explicit `todayIso` (YYYY-MM-DD).
 */

import { compareTournamentsForQuickControl } from "@/lib/admin/tournament-quick-actions";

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
  status: "coming-soon" | "active" | "full" | "completed";
  livePublishedAt: string | null;
  archivedAt: string | null;
};

export type ControlCenterFilters = {
  query: string;
  ageGroup: string; // "all" or age group label
  scope: ControlScopeFilter;
  status: "all" | ControlCenterTournament["status"];
};

export const DEFAULT_CONTROL_CENTER_FILTERS: ControlCenterFilters = {
  query: "",
  ageGroup: "all",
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
      return Boolean(tournament.livePublishedAt) && tournament.status !== "completed";
    case "upcoming":
      return (
        tournament.status !== "completed" &&
        !tournament.archivedAt &&
        tournament.date >= todayIso &&
        !tournament.livePublishedAt
      );
    case "completed":
      return tournament.status === "completed";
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
      if (filters.status !== "all" && tournament.status !== filters.status) {
        return false;
      }
      if (!matchesScope(tournament, filters.scope, todayIso)) return false;
      return true;
    })
    .slice()
    .sort(compareTournamentsForQuickControl);
}
