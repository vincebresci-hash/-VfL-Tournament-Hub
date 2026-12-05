import {
  ADMIN_TOURNAMENT_FILTERS_STORAGE_KEY,
  DEFAULT_ADMIN_TOURNAMENT_FILTERS,
  parseStoredAdminTournamentFilters,
  type AdminTournamentListFilters,
} from "@/lib/admin-tournament-filters";

export const ADMIN_TOURNAMENT_FILTERS_CHANGED_EVENT = "vfl-admin-tournament-filters";

type FilterStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

type SnapshotCache = {
  raw: string | null;
  value: AdminTournamentListFilters;
};

let snapshotCache: SnapshotCache | null = null;

function getSessionStorage(): FilterStorage | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * useSyncExternalStore requires referential stability when the underlying
 * store has not changed. Parsing sessionStorage on every getSnapshot call
 * returns a new object and triggers React's infinite-loop guard.
 */
export function getAdminTournamentFiltersSnapshot(
  storage: FilterStorage | null = getSessionStorage(),
): AdminTournamentListFilters {
  if (!storage) {
    return DEFAULT_ADMIN_TOURNAMENT_FILTERS;
  }

  const raw = storage.getItem(ADMIN_TOURNAMENT_FILTERS_STORAGE_KEY);
  if (snapshotCache && snapshotCache.raw === raw) {
    return snapshotCache.value;
  }

  const value =
    parseStoredAdminTournamentFilters(raw) ?? DEFAULT_ADMIN_TOURNAMENT_FILTERS;
  snapshotCache = { raw, value };
  return value;
}

export function subscribeAdminTournamentFilters(onStoreChange: () => void) {
  if (typeof window === "undefined") {
    return () => {};
  }
  window.addEventListener(ADMIN_TOURNAMENT_FILTERS_CHANGED_EVENT, onStoreChange);
  return () =>
    window.removeEventListener(ADMIN_TOURNAMENT_FILTERS_CHANGED_EVENT, onStoreChange);
}

export function writeAdminTournamentFilters(
  next: AdminTournamentListFilters,
  storage: FilterStorage | null = getSessionStorage(),
) {
  if (!storage) {
    return;
  }
  const raw = JSON.stringify(next);
  storage.setItem(ADMIN_TOURNAMENT_FILTERS_STORAGE_KEY, raw);
  snapshotCache = { raw, value: next };
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(ADMIN_TOURNAMENT_FILTERS_CHANGED_EVENT));
  }
}

/** Test helper: clear module-level snapshot cache between cases. */
export function resetAdminTournamentFiltersSnapshotCache() {
  snapshotCache = null;
}
