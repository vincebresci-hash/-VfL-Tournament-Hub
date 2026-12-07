import {
  inferTournamentImageSeries,
  type TournamentImageCategory,
} from "@/data/tournament-images";
import {
  getPublicApplicationState,
  type PublicApplicationState,
} from "@/lib/public-application-state";
import { AGE_GROUPS, type AgeGroup } from "@/types/tournament";
import type { AdminTournamentRecord } from "@/types/admin";

export const ADMIN_TOURNAMENT_SERIES_FILTERS = [
  { value: "all", label: "Alle Serien" },
  { value: "standard", label: "Standard" },
  { value: "ksk", label: "KSK Next Generation" },
  { value: "sommercup", label: "Sommercup 2027" },
  { value: "nlz-cup", label: "NLZ-Cup 2027" },
  { value: "juniorinnen-sommercup", label: "Juniorinnen Sommercup 2027" },
  { value: "sponsor-cup", label: "Sponsorenturniere" },
] as const;

export type AdminTournamentSeriesFilter =
  (typeof ADMIN_TOURNAMENT_SERIES_FILTERS)[number]["value"];

export const ADMIN_TOURNAMENT_APPLICATION_FILTERS = [
  { value: "all", label: "Alle Bewerbungsstatus" },
  { value: "open", label: "Bewerbung offen" },
  { value: "waitlist", label: "Warteliste" },
  { value: "coming-soon", label: "Demnächst" },
  { value: "closed", label: "Geschlossen" },
] as const;

export type AdminTournamentApplicationFilter =
  (typeof ADMIN_TOURNAMENT_APPLICATION_FILTERS)[number]["value"];

export const ADMIN_TOURNAMENT_ARCHIVE_FILTERS = [
  { value: "active", label: "Aktiv" },
  { value: "archived", label: "Archiviert" },
  { value: "all", label: "Aktiv + Archiviert" },
] as const;

export type AdminTournamentArchiveFilter =
  (typeof ADMIN_TOURNAMENT_ARCHIVE_FILTERS)[number]["value"];

export const ADMIN_TOURNAMENT_SORT_OPTIONS = [
  { value: "datetime", label: "Datum + Uhrzeit" },
  { value: "age", label: "Altersklasse" },
  { value: "name", label: "Alphabetisch" },
] as const;

export type AdminTournamentSort = (typeof ADMIN_TOURNAMENT_SORT_OPTIONS)[number]["value"];

export type AdminTournamentListFilters = {
  query: string;
  ageGroup: "all" | AgeGroup;
  year: "all" | string;
  series: AdminTournamentSeriesFilter;
  applicationStatus: AdminTournamentApplicationFilter;
  archive: AdminTournamentArchiveFilter;
  freeSlotsOnly: boolean;
  sort: AdminTournamentSort;
};

export const DEFAULT_ADMIN_TOURNAMENT_FILTERS: AdminTournamentListFilters = {
  query: "",
  ageGroup: "all",
  year: "all",
  series: "all",
  applicationStatus: "all",
  archive: "active",
  freeSlotsOnly: false,
  sort: "datetime",
};

export const ADMIN_TOURNAMENT_FILTERS_STORAGE_KEY = "vfl.admin.tournaments.filters.v1";

export type AdminTournamentListItem = {
  tournament: AdminTournamentRecord;
  confirmedTeams: number;
  availableSlots: number;
  applicationsCount: number;
  waitlistCount: number;
  newCount: number;
  underReviewCount: number;
  applicationState: PublicApplicationState;
  series: TournamentImageCategory;
  year: string;
};

const AGE_GROUP_ORDER = new Map(AGE_GROUPS.map((group, index) => [group, index]));

function todayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function tournamentYear(date: string): string {
  return date.slice(0, 4);
}

export function buildAdminTournamentListItem(
  tournament: AdminTournamentRecord,
  summary: {
    confirmedTeams: number;
    availableSlots: number;
    applicationsCount: number;
    waitlistCount: number;
    newCount: number;
    underReviewCount: number;
    isFull: boolean;
  },
): AdminTournamentListItem {
  const applicationState = getPublicApplicationState({
    status: tournament.status,
    applicationsEnabled: true,
    applicationsOpen: tournament.applicationsOpen,
    archivedAt: tournament.archivedAt,
    availableSlots: summary.availableSlots,
    waitlistEnabled: tournament.waitlistEnabled,
    isFull: summary.isFull,
    applicationStart: tournament.applicationStart,
    applicationDeadline: tournament.applicationDeadline,
    maxTeams: tournament.maxTeams,
  });

  return {
    tournament,
    confirmedTeams: summary.confirmedTeams,
    availableSlots: summary.availableSlots,
    applicationsCount: summary.applicationsCount,
    waitlistCount: summary.waitlistCount,
    newCount: summary.newCount,
    underReviewCount: summary.underReviewCount,
    applicationState,
    series: inferTournamentImageSeries({
      imageUrl: tournament.imageUrl,
      name: tournament.name,
      slug: tournament.slug,
    }),
    year: tournamentYear(tournament.date),
  };
}

export function collectAdminTournamentYears(items: AdminTournamentListItem[]): string[] {
  return [...new Set(items.map((item) => item.year))].sort((a, b) => b.localeCompare(a));
}

export function filterAdminTournamentList(
  items: AdminTournamentListItem[],
  filters: AdminTournamentListFilters,
): AdminTournamentListItem[] {
  const needle = filters.query.trim().toLowerCase();

  return items.filter((item) => {
    const { tournament } = item;
    const archived = Boolean(tournament.archivedAt);
    const archiveMatch =
      filters.archive === "all" ||
      (filters.archive === "active" && !archived) ||
      (filters.archive === "archived" && archived);
    const ageMatch =
      filters.ageGroup === "all" || tournament.ageGroup === filters.ageGroup;
    const yearMatch = filters.year === "all" || item.year === filters.year;
    const seriesMatch = filters.series === "all" || item.series === filters.series;
    const applicationMatch =
      filters.applicationStatus === "all" ||
      item.applicationState === filters.applicationStatus;
    const freeSlotsMatch = !filters.freeSlotsOnly || item.availableSlots > 0;
    const queryMatch =
      needle.length === 0 ||
      [tournament.name, tournament.ageGroup, tournament.location ?? "", tournament.slug]
        .join(" ")
        .toLowerCase()
        .includes(needle);

    return (
      archiveMatch &&
      ageMatch &&
      yearMatch &&
      seriesMatch &&
      applicationMatch &&
      freeSlotsMatch &&
      queryMatch
    );
  });
}

function dateTimeKey(tournament: AdminTournamentRecord) {
  return `${tournament.date}T${tournament.startTime ?? "99:99"}`;
}

export function sortAdminTournamentList(
  items: AdminTournamentListItem[],
  sort: AdminTournamentSort,
): AdminTournamentListItem[] {
  const today = todayIsoDate();

  return [...items].sort((a, b) => {
    if (sort === "name") {
      return a.tournament.name.localeCompare(b.tournament.name, "de");
    }

    if (sort === "age") {
      const ageDiff =
        (AGE_GROUP_ORDER.get(a.tournament.ageGroup as AgeGroup) ?? 99) -
        (AGE_GROUP_ORDER.get(b.tournament.ageGroup as AgeGroup) ?? 99);
      if (ageDiff !== 0) return ageDiff;
      return dateTimeKey(a.tournament).localeCompare(dateTimeKey(b.tournament));
    }

    // Default datetime: upcoming/active first (chronological), past after (newest first).
    const aPast = a.tournament.date < today || a.tournament.status === "completed";
    const bPast = b.tournament.date < today || b.tournament.status === "completed";
    if (aPast !== bPast) {
      return aPast ? 1 : -1;
    }

    if (aPast && bPast) {
      const dateDiff = dateTimeKey(b.tournament).localeCompare(dateTimeKey(a.tournament));
      if (dateDiff !== 0) return dateDiff;
    } else {
      const dateDiff = dateTimeKey(a.tournament).localeCompare(dateTimeKey(b.tournament));
      if (dateDiff !== 0) return dateDiff;
    }

    return a.tournament.name.localeCompare(b.tournament.name, "de");
  });
}

export function areAdminTournamentFiltersDefault(filters: AdminTournamentListFilters) {
  return (
    filters.query === DEFAULT_ADMIN_TOURNAMENT_FILTERS.query &&
    filters.ageGroup === DEFAULT_ADMIN_TOURNAMENT_FILTERS.ageGroup &&
    filters.year === DEFAULT_ADMIN_TOURNAMENT_FILTERS.year &&
    filters.series === DEFAULT_ADMIN_TOURNAMENT_FILTERS.series &&
    filters.applicationStatus === DEFAULT_ADMIN_TOURNAMENT_FILTERS.applicationStatus &&
    filters.archive === DEFAULT_ADMIN_TOURNAMENT_FILTERS.archive &&
    filters.freeSlotsOnly === DEFAULT_ADMIN_TOURNAMENT_FILTERS.freeSlotsOnly &&
    filters.sort === DEFAULT_ADMIN_TOURNAMENT_FILTERS.sort
  );
}

export function parseStoredAdminTournamentFilters(
  raw: string | null,
): AdminTournamentListFilters | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<AdminTournamentListFilters>;
    return {
      query: typeof parsed.query === "string" ? parsed.query : "",
      ageGroup:
        parsed.ageGroup === "all" || AGE_GROUPS.includes(parsed.ageGroup as AgeGroup)
          ? (parsed.ageGroup as AdminTournamentListFilters["ageGroup"])
          : "all",
      year: typeof parsed.year === "string" ? parsed.year : "all",
      series: ADMIN_TOURNAMENT_SERIES_FILTERS.some((option) => option.value === parsed.series)
        ? (parsed.series as AdminTournamentSeriesFilter)
        : "all",
      applicationStatus: ADMIN_TOURNAMENT_APPLICATION_FILTERS.some(
        (option) => option.value === parsed.applicationStatus,
      )
        ? (parsed.applicationStatus as AdminTournamentApplicationFilter)
        : "all",
      archive: ADMIN_TOURNAMENT_ARCHIVE_FILTERS.some((option) => option.value === parsed.archive)
        ? (parsed.archive as AdminTournamentArchiveFilter)
        : "active",
      freeSlotsOnly: Boolean(parsed.freeSlotsOnly),
      sort: ADMIN_TOURNAMENT_SORT_OPTIONS.some((option) => option.value === parsed.sort)
        ? (parsed.sort as AdminTournamentSort)
        : "datetime",
    };
  } catch {
    return null;
  }
}
