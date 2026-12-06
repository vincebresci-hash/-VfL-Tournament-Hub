"use client";

import { useEffect, useMemo, useState } from "react";
import { ParticipantClubLogo } from "@/components/tournaments/ParticipantClubLogo";
import type { LiveGroupSummary, LiveTeamRef } from "@/lib/live/live-standings";
import { cn } from "@/lib/cn";
import type { TournamentFieldRecord, TournamentMatchRecord } from "@/types/schedule";

function includesTeam(match: TournamentMatchRecord, teamId: string) {
  return [match.homeApplicationId, match.homeExternalTeamId, match.awayApplicationId, match.awayExternalTeamId].includes(teamId);
}

function FavoriteStar({ selected }: { selected: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className={cn("h-4 w-4 shrink-0", selected ? "text-brand-yellow" : "text-muted")}
      fill={selected ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.75"
    >
      <path
        strokeLinejoin="round"
        d="M12 3.5 14.6 9l6 .5-4.6 4 1.4 5.8L12 16.7 6.6 19.3 8 13.5 3.4 9.5l6-.5L12 3.5Z"
      />
    </svg>
  );
}

export function FavoriteTeamsPanel({
  tournamentId,
  participants,
  matches,
  groups,
  fields,
  hideScores,
  qualificationCutoff = null,
}: {
  tournamentId: string;
  participants: LiveTeamRef[];
  matches: TournamentMatchRecord[];
  groups: LiveGroupSummary[];
  fields: TournamentFieldRecord[];
  hideScores: boolean;
  /** When set, show Quali-Hinweis for ranks within the cutoff (Bambini: null). */
  qualificationCutoff?: number | null;
}) {
  const storageKey = `vfl-live-favorites:${tournamentId}`;
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const stored = JSON.parse(window.localStorage.getItem(storageKey) ?? "[]") as unknown;
      const fromStorage = Array.isArray(stored) ? stored.filter((id): id is string => typeof id === "string") : [];
      const fromUrl = new URL(window.location.href).searchParams.get("team")?.split(",").filter(Boolean) ?? [];
      setSelected(new Set([...fromStorage, ...fromUrl]));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [storageKey]);

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id); else next.add(id);
      window.localStorage.setItem(storageKey, JSON.stringify(Array.from(next)));
      return next;
    });
  }

  const favoriteMatches = useMemo(
    () => matches.filter((match) => Array.from(selected).some((id) => includesTeam(match, id))),
    [matches, selected],
  );
  const nextMatch = favoriteMatches
    .filter((match) => match.status === "scheduled" || match.status === "live")
    .sort((a, b) => (a.scheduledAt ?? "~").localeCompare(b.scheduledAt ?? "~"))[0];
  const recent = favoriteMatches.filter((match) => match.status === "completed").slice(-4).reverse();
  const teamById = new Map(participants.map((team) => [team.id, team]));
  const fieldById = new Map(fields.map((field) => [field.id, field.name]));
  const teamLabel = (match: TournamentMatchRecord, side: "home" | "away") => {
    const id = side === "home" ? (match.homeApplicationId ?? match.homeExternalTeamId) : (match.awayApplicationId ?? match.awayExternalTeamId);
    return id ? teamById.get(id)?.label ?? "offen" : "offen";
  };

  async function share() {
    const url = new URL(window.location.href);
    url.searchParams.set("team", Array.from(selected).join(","));
    await navigator.clipboard.writeText(url.toString());
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }

  return (
    <section className="rounded-xl border border-line bg-white p-4 sm:p-5" aria-labelledby="favorite-teams-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="favorite-teams-heading" className="font-display text-lg font-bold tracking-wide text-ink uppercase">Meine Mannschaft</h2>
          <p className="mt-1 text-[13px] text-muted">Auswahl wird nur auf diesem Gerät gespeichert.</p>
        </div>
        {selected.size > 0 ? (
          <button
            type="button"
            onClick={share}
            className="inline-flex min-h-11 items-center rounded border border-line px-3 text-[11px] font-semibold tracking-wide text-ink uppercase"
          >
            {copied ? "Link kopiert" : "Team-Link teilen"}
          </button>
        ) : null}
      </div>
      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
        {participants.map((team) => {
          const isSelected = selected.has(team.id);
          return (
            <button
              key={team.id}
              type="button"
              aria-pressed={isSelected}
              aria-label={`${team.label}${isSelected ? ", Favorit" : ""}`}
              onClick={() => toggle(team.id)}
              className={cn(
                "flex min-h-11 min-w-0 items-center gap-2 border px-2.5 py-2 text-left transition-colors",
                isSelected
                  ? "border-brand-yellow bg-navy text-white"
                  : "border-line bg-surface text-ink hover:border-navy/30",
              )}
            >
              <ParticipantClubLogo
                logoUrl={team.logoUrl}
                clubName={team.clubName || team.label}
                size="sm"
                fallback="initial"
                className="shrink-0"
              />
              <span className="min-w-0 flex-1 truncate text-[12px] font-semibold leading-tight sm:text-[13px]">
                {team.label}
              </span>
              <FavoriteStar selected={isSelected} />
            </button>
          );
        })}
      </div>
      {selected.size > 0 ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg bg-surface p-3">
            <p className="text-[10px] font-semibold tracking-wider text-muted uppercase">Nächstes Spiel</p>
            {nextMatch ? (
              <p className="mt-2 text-[14px] font-semibold text-ink">
                {teamLabel(nextMatch, "home")} – {teamLabel(nextMatch, "away")}
                <span className="mt-1 block text-[12px] font-normal text-muted">
                  {nextMatch.scheduledAt ? new Date(nextMatch.scheduledAt).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" }) : "Zeit offen"}
                  {nextMatch.fieldId ? ` · ${fieldById.get(nextMatch.fieldId) ?? "Feld"}` : ""}
                </span>
              </p>
            ) : <p className="mt-2 text-[13px] text-muted">Keine weitere Begegnung geplant.</p>}
          </div>
          <div className="rounded-lg bg-surface p-3">
            <p className="text-[10px] font-semibold tracking-wider text-muted uppercase">Status</p>
            {Array.from(selected).map((id) => {
              const standing = groups.flatMap((group) => group.standings).find((row) => row.team.id === id);
              const inKnockout = matches.some((match) => match.phase === "knockout" && includesTeam(match, id));
              const quali =
                !hideScores &&
                qualificationCutoff != null &&
                standing != null &&
                standing.rank >= 1 &&
                standing.rank <= qualificationCutoff;
              return (
                <p key={id} className="mt-2 text-[13px] text-ink">
                  <strong>{teamById.get(id)?.label ?? "Team"}</strong>
                  {standing && !hideScores
                    ? ` · Platz ${standing.rank} · ${standing.points} Pkt · ${standing.goalsFor}:${standing.goalsAgainst}`
                    : standing
                      ? ` · Platz ${standing.rank}`
                      : ""}
                  {quali ? " · Qualifikationsplatz" : ""}
                  {inKnockout ? " · K.-o.-Runde erreicht" : ""}
                  {" · "}
                  <a href="#live-schedule" className="font-semibold text-brand-blue underline-offset-2 hover:underline">
                    Spielplan
                  </a>
                </p>
              );
            })}
          </div>
          {!hideScores && recent.length > 0 ? (
            <div className="rounded-lg bg-surface p-3 sm:col-span-2">
              <p className="text-[10px] font-semibold tracking-wider text-muted uppercase">Bisherige Ergebnisse</p>
              {recent.map((match) => <p key={match.id} className="mt-2 text-[13px] text-ink">{teamLabel(match, "home")} {match.homeScore}:{match.awayScore} {teamLabel(match, "away")}</p>)}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
