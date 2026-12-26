"use client";

import Link from "next/link";
import {
  useEffect,
  useMemo,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  AdminEmpty,
  AdminPageHeader,
  adminCardShellClass,
  adminFilterControlClass,
  adminFilterShellClass,
  adminSecondaryButtonClass,
} from "@/components/admin/AdminPanel";
import {
  TournamentReadinessChip,
  TournamentReadinessDetail,
} from "@/components/admin/TournamentReadinessPanel";
import type { TournamentReadinessResult } from "@/lib/admin/tournament-readiness";
import { TournamentOpsStatusBadge } from "@/components/admin/TournamentOpsStatusBadge";
import { TournamentQuickActionsBar } from "@/components/admin/TournamentQuickActionsBar";
import { StatusBadge } from "@/components/tournaments/StatusBadge";
import {
  CONTROL_SCOPE_FILTERS,
  CONTROL_SCOPE_LABELS,
  DEFAULT_CONTROL_CENTER_FILTERS,
  filterControlCenterTournaments,
  type ControlCenterFilters,
  type ControlCenterTournament,
  type ControlScopeFilter,
} from "@/lib/admin/tournament-control-filters";
import type { TournamentQuickActionCapabilities } from "@/lib/admin/tournament-quick-actions";
import { formatDateDe } from "@/lib/format";
import { AGE_GROUPS } from "@/types/tournament";
import { cn } from "@/lib/cn";

type TournamentControlCenterProps = {
  tournaments: ControlCenterTournament[];
  selectedId: string | null;
  todayIso: string;
  capabilities: TournamentQuickActionCapabilities;
  detailSlot?: ReactNode;
  readinessById?: Record<string, TournamentReadinessResult>;
};

export function TournamentControlCenter({
  tournaments,
  selectedId,
  todayIso,
  capabilities,
  detailSlot,
  readinessById,
}: TournamentControlCenterProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [filters, setFilters] = useState<ControlCenterFilters>(
    DEFAULT_CONTROL_CENTER_FILTERS,
  );

  const visible = useMemo(
    () => filterControlCenterTournaments(tournaments, filters, todayIso),
    [tournaments, filters, todayIso],
  );

  const selected =
    tournaments.find((item) => item.id === selectedId) ?? null;

  // Auto-select first matching when URL has no valid tournament.
  useEffect(() => {
    if (selectedId && tournaments.some((item) => item.id === selectedId)) {
      return;
    }
    const first = visible[0];
    if (!first) return;
    startTransition(() => {
      router.replace(`${pathname}?tournament=${encodeURIComponent(first.id)}`, {
        scroll: false,
      });
    });
  }, [pathname, router, selectedId, tournaments, visible]);

  function selectTournament(id: string) {
    if (id === selectedId) return;
    startTransition(() => {
      router.replace(`${pathname}?tournament=${encodeURIComponent(id)}`, {
        scroll: false,
      });
    });
  }

  function updateFilter<K extends keyof ControlCenterFilters>(
    key: K,
    value: ControlCenterFilters[K],
  ) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  const dateOptions = useMemo(() => {
    const dates = [...new Set(tournaments.map((item) => item.date))].sort();
    return dates;
  }, [tournaments]);

  return (
    <div data-testid="tournament-control-center" className="min-h-0">
      <AdminPageHeader
        title="Turniersteuerung"
        description="Alle wichtigen Turnierfunktionen zentral verwalten."
      />

      <div
        className={`mt-6 ${adminFilterShellClass}`}
        data-testid="control-center-filters"
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="block min-w-0 sm:col-span-2">
            <span className="text-[11px] font-semibold tracking-[0.1em] text-ink uppercase">
              Suche
            </span>
            <input
              type="search"
              value={filters.query}
              onChange={(event) => updateFilter("query", event.target.value)}
              placeholder="Name, Altersklasse…"
              className={`${adminFilterControlClass} mt-2`}
              data-testid="control-center-search"
            />
          </label>
          <label className="block min-w-0">
            <span className="text-[11px] font-semibold tracking-[0.1em] text-ink uppercase">
              Altersklasse
            </span>
            <select
              value={filters.ageGroup}
              onChange={(event) => updateFilter("ageGroup", event.target.value)}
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
              Datum
            </span>
            <select
              value={filters.date}
              onChange={(event) => updateFilter("date", event.target.value)}
              className={`${adminFilterControlClass} mt-2`}
              data-testid="control-center-date"
            >
              <option value="all">Alle Daten</option>
              {dateOptions.map((date) => (
                <option key={date} value={date}>
                  {formatDateDe(date)}
                </option>
              ))}
            </select>
          </label>
          <label className="block min-w-0">
            <span className="text-[11px] font-semibold tracking-[0.1em] text-ink uppercase">
              Status
            </span>
            <select
              value={filters.status}
              onChange={(event) =>
                updateFilter(
                  "status",
                  event.target.value as ControlCenterFilters["status"],
                )
              }
              className={`${adminFilterControlClass} mt-2`}
            >
              <option value="all">Alle</option>
              <option value="coming-soon">Coming soon</option>
              <option value="active">Aktiv</option>
              <option value="full">Voll</option>
              <option value="completed">Abgeschlossen</option>
            </select>
          </label>
        </div>

        <div
          className="mt-3 flex flex-wrap gap-2"
          role="tablist"
          aria-label="Zeitraum"
          data-testid="control-center-scope"
        >
          {CONTROL_SCOPE_FILTERS.map((scope) => {
            const active = filters.scope === scope;
            return (
              <button
                key={scope}
                type="button"
                role="tab"
                aria-selected={active}
                data-scope={scope}
                className={cn(
                  "inline-flex h-9 items-center rounded-md px-3 text-[11px] font-semibold tracking-[0.06em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow",
                  active
                    ? "bg-navy text-white"
                    : "border border-line bg-white text-ink hover:border-navy/25",
                )}
                onClick={() => updateFilter("scope", scope as ControlScopeFilter)}
              >
                {CONTROL_SCOPE_LABELS[scope]}
              </button>
            );
          })}
          <button
            type="button"
            className={adminSecondaryButtonClass}
            onClick={() => setFilters(DEFAULT_CONTROL_CENTER_FILTERS)}
          >
            Filter zurücksetzen
          </button>
        </div>
      </div>

      {/* Mobile picker */}
      <div className="mt-4 lg:hidden" data-testid="control-center-mobile-picker">
        <label className="block min-w-0">
          <span className="text-[11px] font-semibold tracking-[0.1em] text-ink uppercase">
            Turnier
          </span>
          <select
            className={`${adminFilterControlClass} mt-2`}
            value={selectedId ?? ""}
            onChange={(event) => {
              if (event.target.value) selectTournament(event.target.value);
            }}
          >
            {visible.length === 0 ? (
              <option value="">Keine Treffer</option>
            ) : (
              visible.map((tournament) => (
                <option key={tournament.id} value={tournament.id}>
                  {tournament.name} · {formatDateDe(tournament.date)}
                </option>
              ))
            )}
          </select>
        </label>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(16rem,20rem)_minmax(0,1fr)] lg:items-start">
        <section
          className="hidden min-w-0 lg:block"
          aria-label="Turnierliste"
          data-testid="control-center-list"
        >
          <p className="mb-2 text-[13px] text-muted">
            {visible.length}{" "}
            {visible.length === 1 ? "Turnier" : "Turniere"}
            {pending ? " · Wechsel…" : ""}
          </p>
          <div className="max-h-[min(70vh,52rem)] space-y-2 overflow-y-auto overscroll-contain pr-1">
            {visible.length === 0 ? (
              <AdminEmpty>Keine Turniere für die Filterauswahl.</AdminEmpty>
            ) : (
              visible.map((tournament) => {
                const isSelected = tournament.id === selectedId;
                return (
                  <button
                    key={tournament.id}
                    type="button"
                    onClick={() => selectTournament(tournament.id)}
                    data-tournament-id={tournament.id}
                    data-selected={isSelected ? "true" : "false"}
                    data-ops-status={tournament.opsStatus}
                    className={cn(
                      `${adminCardShellClass} w-full p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow`,
                      isSelected
                        ? "border-brand-yellow bg-[#fffbeb] ring-1 ring-brand-yellow/70"
                        : "hover:border-navy/20",
                    )}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="min-w-0 truncate font-display text-[14px] font-bold tracking-wide text-ink uppercase">
                        {tournament.name}
                      </p>
                      <TournamentOpsStatusBadge status={tournament.opsStatus} />
                      <TournamentReadinessChip
                        result={readinessById?.[tournament.id] ?? null}
                      />
                    </div>
                    <p className="mt-1 text-[12px] text-muted">
                      {formatDateDe(tournament.date)}
                      {tournament.startTime ? ` · ${tournament.startTime}` : ""}
                      {" · "}
                      {tournament.ageGroup}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </section>

        <section
          className="min-w-0"
          aria-label="Ausgewähltes Turnier"
          data-testid="control-center-detail"
        >
          {visible.length === 0 && !selected ? (
            <div className={`${adminCardShellClass} p-5`}>
              <AdminEmpty>Keine Turniere für die Filterauswahl.</AdminEmpty>
            </div>
          ) : !selected ? (
            <div className={`${adminCardShellClass} p-5`}>
              <p className="font-display text-lg font-bold tracking-wide text-ink uppercase">
                Turnier wird geladen…
              </p>
            </div>
          ) : (
            <div className="grid gap-4">
              <div className={`${adminCardShellClass} p-4 sm:p-5`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-display text-xl font-bold tracking-wide text-ink uppercase">
                      {selected.name}
                    </p>
                    <p className="mt-1 text-[13px] text-muted">
                      {formatDateDe(selected.date)}
                      {selected.startTime ? ` · ${selected.startTime}` : ""}
                      {" · "}
                      {selected.ageGroup}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <TournamentOpsStatusBadge status={selected.opsStatus} />
                      <StatusBadge status={selected.status} />
                      <TournamentReadinessChip
                        result={readinessById?.[selected.id] ?? null}
                      />
                    </div>
                    <TournamentReadinessDetail
                      result={readinessById?.[selected.id] ?? null}
                    />
                  </div>
                  <Link
                    href={`/admin/turniere/${selected.id}/steuerung`}
                    className={adminSecondaryButtonClass}
                  >
                    Volle Steuerung
                  </Link>
                </div>
                <div className="mt-4">
                  <TournamentQuickActionsBar
                    target={{ id: selected.id, slug: selected.slug }}
                    capabilities={capabilities}
                  />
                </div>
              </div>
              {/* Remount panels cleanly on tournament switch */}
              <div key={selected.id}>{detailSlot}</div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
