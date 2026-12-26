"use client";

import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";
import { TournamentAdminCard } from "@/components/admin/TournamentAdminCard";
import { useAdminData } from "@/components/admin/AdminDataProvider";
import {
  AdminEmpty,
  AdminNotice,
  AdminPageHeader,
  adminFilterControlClass,
  adminFilterShellClass,
  adminPrimaryButtonClass,
  adminSecondaryButtonClass,
} from "@/components/admin/AdminPanel";
import { getTournamentAdminSummary } from "@/lib/admin";
import {
  ADMIN_TOURNAMENT_APPLICATION_FILTERS,
  ADMIN_TOURNAMENT_ARCHIVE_FILTERS,
  ADMIN_TOURNAMENT_SERIES_FILTERS,
  ADMIN_TOURNAMENT_SORT_OPTIONS,
  areAdminTournamentFiltersDefault,
  buildAdminTournamentListItem,
  collectAdminTournamentYears,
  DEFAULT_ADMIN_TOURNAMENT_FILTERS,
  filterAdminTournamentList,
  sortAdminTournamentList,
  type AdminTournamentListFilters,
  type AdminTournamentListItem,
} from "@/lib/admin-tournament-filters";
import {
  getAdminTournamentFiltersSnapshot,
  subscribeAdminTournamentFilters,
  writeAdminTournamentFilters,
} from "@/lib/admin-tournament-filters-store";
import { compareTournamentsForQuickControl } from "@/lib/admin/tournament-quick-actions";
import type { TournamentQuickActionCapabilities } from "@/lib/admin/tournament-quick-actions";
import {
  deriveTournamentOpsStatus,
  type TournamentOpsStatus,
} from "@/lib/admin/tournament-ops-status";
import { toBoardTournament } from "@/lib/tournaments";
import { AGE_GROUPS } from "@/types/tournament";
import type { AdminTournamentRecord } from "@/types/admin";
import type { TournamentReadinessResult } from "@/lib/admin/tournament-readiness";

type BoardItem = AdminTournamentListItem & { opsStatus: TournamentOpsStatus };

type TournamentsAdminBoardProps = {
  tournaments: AdminTournamentRecord[];
  capabilities: TournamentQuickActionCapabilities;
  matchOps?: Map<string, { runningMatchCount: number; pausedMatchCount: number }>;
  readinessById?: Record<string, TournamentReadinessResult>;
};

export function TournamentsAdminBoard({
  tournaments,
  capabilities,
  matchOps,
  readinessById,
}: TournamentsAdminBoardProps) {
  const { applications, externalTeams, databaseReady } = useAdminData();
  const filters = useSyncExternalStore(
    subscribeAdminTournamentFilters,
    getAdminTournamentFiltersSnapshot,
    () => DEFAULT_ADMIN_TOURNAMENT_FILTERS,
  );

  const items = useMemo((): BoardItem[] => {
    return tournaments.map((tournament) => {
      const summary = getTournamentAdminSummary(
        toBoardTournament(tournament),
        applications,
        externalTeams.filter((team) => team.tournamentId === tournament.id),
      );
      const ops = matchOps?.get(tournament.id) ?? {
        runningMatchCount: 0,
        pausedMatchCount: 0,
      };
      const opsStatus: TournamentOpsStatus = deriveTournamentOpsStatus({
        registrationStatus: tournament.status,
        livePublishedAt: tournament.livePublishedAt,
        archivedAt: tournament.archivedAt,
        runningMatchCount: ops.runningMatchCount,
        pausedMatchCount: ops.pausedMatchCount,
      });
      return {
        ...buildAdminTournamentListItem(tournament, summary),
        opsStatus,
      };
    });
  }, [applications, externalTeams, matchOps, tournaments]);

  const years = useMemo(() => collectAdminTournamentYears(items), [items]);

  const visible = useMemo((): BoardItem[] => {
    const sorted = sortAdminTournamentList(
      filterAdminTournamentList(items, filters),
      filters.sort,
    ) as BoardItem[];
    return sorted.slice().sort((a, b) =>
      compareTournamentsForQuickControl(
        { ...a.tournament, opsStatus: a.opsStatus },
        { ...b.tournament, opsStatus: b.opsStatus },
      ),
    );
  }, [filters, items]);

  const filtersAreDefault = areAdminTournamentFiltersDefault(filters);

  function updateFilter<K extends keyof AdminTournamentListFilters>(
    key: K,
    value: AdminTournamentListFilters[K],
  ) {
    writeAdminTournamentFilters({ ...filters, [key]: value });
  }

  function resetFilters() {
    writeAdminTournamentFilters(DEFAULT_ADMIN_TOURNAMENT_FILTERS);
  }

  return (
    <div>
      <AdminPageHeader
        title="Turniere"
        description="Turniere anlegen, Teilnehmer verwalten und den Spielbetrieb organisieren."
        actions={
          <Link href="/admin/turniere/neu" className={adminPrimaryButtonClass}>
            + Neues Turnier
          </Link>
        }
      />

      {databaseReady ? null : (
        <AdminNotice>
          Bewerbungszahlen können nicht geladen werden. Es werden keine
          Beispieldaten angezeigt.
        </AdminNotice>
      )}

      <div className={`mt-6 ${adminFilterShellClass}`} data-testid="admin-tournaments-filter-bar">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="block min-w-0 sm:col-span-2 xl:col-span-2">
            <span className="text-[11px] font-semibold tracking-[0.1em] text-ink uppercase">
              Suche
            </span>
            <input
              type="search"
              value={filters.query}
              onChange={(event) => updateFilter("query", event.target.value)}
              placeholder="Name, Altersklasse, Ort…"
              className={`${adminFilterControlClass} mt-2`}
              data-testid="admin-tournaments-search"
            />
          </label>

          <label className="block min-w-0">
            <span className="text-[11px] font-semibold tracking-[0.1em] text-ink uppercase">
              Altersklasse
            </span>
            <select
              value={filters.ageGroup}
              onChange={(event) =>
                updateFilter(
                  "ageGroup",
                  event.target.value as AdminTournamentListFilters["ageGroup"],
                )
              }
              className={`${adminFilterControlClass} mt-2`}
            >
              <option value="all">Alle</option>
              {AGE_GROUPS.map((group) => (
                <option key={group} value={group}>
                  {group}
                </option>
              ))}
            </select>
          </label>

          <label className="block min-w-0">
            <span className="text-[11px] font-semibold tracking-[0.1em] text-ink uppercase">
              Jahr
            </span>
            <select
              value={filters.year}
              onChange={(event) => updateFilter("year", event.target.value)}
              className={`${adminFilterControlClass} mt-2`}
            >
              <option value="all">Alle Jahre</option>
              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </label>

          <label className="block min-w-0">
            <span className="text-[11px] font-semibold tracking-[0.1em] text-ink uppercase">
              Serie
            </span>
            <select
              value={filters.series}
              onChange={(event) =>
                updateFilter(
                  "series",
                  event.target.value as AdminTournamentListFilters["series"],
                )
              }
              className={`${adminFilterControlClass} mt-2`}
            >
              {ADMIN_TOURNAMENT_SERIES_FILTERS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block min-w-0">
            <span className="text-[11px] font-semibold tracking-[0.1em] text-ink uppercase">
              Bewerbungsstatus
            </span>
            <select
              value={filters.applicationStatus}
              onChange={(event) =>
                updateFilter(
                  "applicationStatus",
                  event.target.value as AdminTournamentListFilters["applicationStatus"],
                )
              }
              className={`${adminFilterControlClass} mt-2`}
            >
              {ADMIN_TOURNAMENT_APPLICATION_FILTERS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block min-w-0">
            <span className="text-[11px] font-semibold tracking-[0.1em] text-ink uppercase">
              Aktiv / Archiv
            </span>
            <select
              value={filters.archive}
              onChange={(event) =>
                updateFilter(
                  "archive",
                  event.target.value as AdminTournamentListFilters["archive"],
                )
              }
              className={`${adminFilterControlClass} mt-2`}
            >
              {ADMIN_TOURNAMENT_ARCHIVE_FILTERS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block min-w-0">
            <span className="text-[11px] font-semibold tracking-[0.1em] text-ink uppercase">
              Sortierung
            </span>
            <select
              value={filters.sort}
              onChange={(event) =>
                updateFilter("sort", event.target.value as AdminTournamentListFilters["sort"])
              }
              className={`${adminFilterControlClass} mt-2`}
            >
              {ADMIN_TOURNAMENT_SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="inline-flex h-10 min-w-0 cursor-pointer items-center gap-2 rounded-lg border border-line bg-white px-3 text-[13px] text-ink select-none">
            <input
              type="checkbox"
              checked={filters.freeSlotsOnly}
              onChange={(event) => updateFilter("freeSlotsOnly", event.target.checked)}
              className="shrink-0 rounded border-line text-navy focus:ring-brand-yellow"
            />
            <span>Nur mit freien Plätzen</span>
          </label>
          <button
            type="button"
            onClick={resetFilters}
            disabled={filtersAreDefault}
            className={adminSecondaryButtonClass}
            data-testid="admin-tournaments-reset-filters"
          >
            Filter zurücksetzen
          </button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[13px] text-muted" data-testid="admin-tournaments-result-count">
          {visible.length}{" "}
          {visible.length === 1 ? "Turnier" : "Turniere"}
          {visible.length !== items.length ? ` von ${items.length}` : ""}
        </p>
        <p className="text-[12px] text-muted">
          Standard: aktive kommende Termine chronologisch · Vergangene bleiben erreichbar
        </p>
      </div>

      <div className="mt-3 grid gap-2.5">
        {items.length === 0 ? (
          <AdminEmpty>Noch keine Turniere in der Datenbank.</AdminEmpty>
        ) : visible.length === 0 ? (
          <div data-testid="admin-tournaments-empty-filtered">
            <AdminEmpty>Keine Turniere für die aktuelle Filterauswahl.</AdminEmpty>
          </div>
        ) : (
          visible.map((item) => (
            <TournamentAdminCard
              key={item.tournament.id}
              tournament={item.tournament}
              confirmedTeams={item.confirmedTeams}
              availableSlots={item.availableSlots}
              applicationsCount={item.applicationsCount}
              waitlistCount={item.waitlistCount}
              newCount={item.newCount}
              underReviewCount={item.underReviewCount}
              capabilities={capabilities}
              opsStatus={item.opsStatus}
              readiness={readinessById?.[item.tournament.id] ?? null}
            />
          ))
        )}
      </div>
    </div>
  );
}
