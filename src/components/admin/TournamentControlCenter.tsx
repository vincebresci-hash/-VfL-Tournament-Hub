"use client";

import Link from "next/link";
import { useMemo, useState, useTransition, type ReactNode } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  AdminEmpty,
  AdminPageHeader,
  adminCardShellClass,
  adminFilterControlClass,
  adminFilterShellClass,
  adminSecondaryButtonClass,
  adminStatusBadgeClass,
} from "@/components/admin/AdminPanel";
import { ReadinessStubChip } from "@/components/admin/ReadinessStubChip";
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
};

function parseInitialFilters(selectedId: string | null): ControlCenterFilters {
  return {
    ...DEFAULT_CONTROL_CENTER_FILTERS,
    // keep selected visible even if filters would hide it — filters start open
    ...(selectedId ? {} : {}),
  };
}

export function TournamentControlCenter({
  tournaments,
  selectedId,
  todayIso,
  capabilities,
  detailSlot,
}: TournamentControlCenterProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [filters, setFilters] = useState<ControlCenterFilters>(() =>
    parseInitialFilters(selectedId),
  );

  const visible = useMemo(
    () => filterControlCenterTournaments(tournaments, filters, todayIso),
    [tournaments, filters, todayIso],
  );

  function selectTournament(id: string) {
    const params = new URLSearchParams();
    params.set("tournament", id);
    startTransition(() => {
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    });
  }

  function clearSelection() {
    startTransition(() => {
      router.replace(pathname, { scroll: false });
    });
  }

  function updateFilter<K extends keyof ControlCenterFilters>(
    key: K,
    value: ControlCenterFilters[K],
  ) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  return (
    <div data-testid="tournament-control-center">
      <AdminPageHeader
        title="Turniersteuerung"
        description="Zentrale Steuerung: Turnier wählen, schnell wechseln, Helfer und Live ohne zweite Statusmaschine."
      />

      <div className={`mt-6 ${adminFilterShellClass}`} data-testid="control-center-filters">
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

      <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <section
          className="min-w-0"
          aria-label="Turnierliste"
          data-testid="control-center-list"
        >
          <p className="mb-2 text-[13px] text-muted">
            {visible.length}{" "}
            {visible.length === 1 ? "Turnier" : "Turniere"}
            {pending ? " · Wechsel…" : ""}
          </p>
          <div className="grid gap-2">
            {visible.length === 0 ? (
              <AdminEmpty>Keine Turniere für die Filterauswahl.</AdminEmpty>
            ) : (
              visible.map((tournament) => {
                const selected = tournament.id === selectedId;
                return (
                  <button
                    key={tournament.id}
                    type="button"
                    onClick={() => selectTournament(tournament.id)}
                    data-tournament-id={tournament.id}
                    data-selected={selected ? "true" : "false"}
                    className={cn(
                      `${adminCardShellClass} w-full p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow`,
                      selected
                        ? "border-brand-yellow ring-1 ring-brand-yellow/60"
                        : "hover:border-navy/20",
                    )}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="min-w-0 truncate font-display text-[14px] font-bold tracking-wide text-ink uppercase">
                        {tournament.name}
                      </p>
                      {tournament.livePublishedAt ? (
                        <span
                          className={`${adminStatusBadgeClass} bg-brand-yellow/80 text-navy`}
                        >
                          Live
                        </span>
                      ) : null}
                      <StatusBadge status={tournament.status} />
                      <ReadinessStubChip tournamentId={tournament.id} />
                    </div>
                    <p className="mt-1 text-[12px] text-muted">
                      {formatDateDe(tournament.date)} · {tournament.ageGroup}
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
          {!selectedId ? (
            <div className={`${adminCardShellClass} p-5`}>
              <p className="font-display text-lg font-bold tracking-wide text-ink uppercase">
                Turnier wählen
              </p>
              <p className="mt-2 text-[14px] text-muted">
                Wähle links ein Turnier für Spielsteuerung, Helferzugänge und
                Schnellaktionen. Die URL bleibt mit{" "}
                <code className="text-[12px]">?tournament=…</code> stabil.
              </p>
            </div>
          ) : (
            <div className="grid gap-4">
              {(() => {
                const selected =
                  tournaments.find((item) => item.id === selectedId) ?? null;
                if (!selected) {
                  return (
                    <div className={`${adminCardShellClass} p-5`}>
                      <p className="text-[14px] text-muted">
                        Ausgewähltes Turnier nicht gefunden.
                      </p>
                      <button
                        type="button"
                        className={`${adminSecondaryButtonClass} mt-3`}
                        onClick={clearSelection}
                      >
                        Auswahl löschen
                      </button>
                    </div>
                  );
                }
                return (
                  <div className={`${adminCardShellClass} p-4 sm:p-5`}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-display text-xl font-bold tracking-wide text-ink uppercase">
                          {selected.name}
                        </p>
                        <p className="mt-1 text-[13px] text-muted">
                          {formatDateDe(selected.date)} · {selected.ageGroup}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Link
                          href={`/admin/turniere/${selected.id}/steuerung`}
                          className={adminSecondaryButtonClass}
                        >
                          Volle Steuerung
                        </Link>
                        <button
                          type="button"
                          className={adminSecondaryButtonClass}
                          onClick={clearSelection}
                        >
                          Auswahl lösen
                        </button>
                      </div>
                    </div>
                    <div className="mt-4">
                      <TournamentQuickActionsBar
                        target={{ id: selected.id, slug: selected.slug }}
                        capabilities={capabilities}
                      />
                    </div>
                    <p className="mt-3 text-[12px] text-muted">
                      Public QR = öffentlicher Live-QR. Helfer-QR = geschützter
                      Admin-Zugang (Token/Session) — keine Tokens in Links hier.
                    </p>
                  </div>
                );
              })()}
              {detailSlot}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
