"use client";

import { useMemo, useState } from "react";
import { LiveMatchCard } from "@/components/live/LiveMatchCard";
import { resolveLiveTeam, type LiveTeamRef } from "@/lib/live/live-standings";
import { LIVE_TYPO } from "@/lib/live/match-center";
import { formatBerlinClock } from "@/lib/schedule/datetime";
import { knockoutRoundLabel } from "@/lib/schedule/knockout";
import type { TournamentMatchRecord } from "@/types/schedule";

function fieldLabel(match: TournamentMatchRecord, fieldNameById: Map<string, string>) {
  if (!match.fieldId) return null;
  return fieldNameById.get(match.fieldId) ?? "Feld";
}

function groupOrRoundLabel(
  match: TournamentMatchRecord,
  groupNameById: Map<string, string>,
) {
  if (match.groupId) return groupNameById.get(match.groupId) ?? "Gruppe";
  if (match.round) return knockoutRoundLabel[match.round] ?? "KO";
  return null;
}

export function LiveSchedulePanel({
  matches,
  teamMap,
  fieldNameById,
  groupNameById,
  participants,
  fields,
  hideScores,
  serverNowIso,
}: {
  matches: TournamentMatchRecord[];
  teamMap: Map<string, LiveTeamRef>;
  fieldNameById: Map<string, string>;
  groupNameById: Map<string, string>;
  participants: LiveTeamRef[];
  fields: Array<{ id: string; name: string }>;
  hideScores: boolean;
  serverNowIso: string;
}) {
  const [teamFilter, setTeamFilter] = useState("all");
  const [fieldFilter, setFieldFilter] = useState("all");
  const [phaseFilter, setPhaseFilter] = useState<"all" | "group" | "knockout">("all");

  const filtered = useMemo(() => {
    return [...matches]
      .filter((match) => match.status !== "cancelled")
      .filter((match) => (phaseFilter === "all" ? true : match.phase === phaseFilter))
      .filter((match) =>
        fieldFilter === "all" ? true : (match.fieldId ?? "none") === fieldFilter,
      )
      .filter((match) => {
        if (teamFilter === "all") return true;
        return [
          match.homeApplicationId,
          match.homeExternalTeamId,
          match.awayApplicationId,
          match.awayExternalTeamId,
        ].includes(teamFilter);
      })
      .sort((a, b) => (a.scheduledAt ?? "~").localeCompare(b.scheduledAt ?? "~"));
  }, [matches, phaseFilter, fieldFilter, teamFilter]);

  return (
    <section id="live-schedule" className="scroll-mt-24 sm:scroll-mt-20">
      <h2 className={LIVE_TYPO.section}>Spielplan</h2>
      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        <label className="grid gap-1">
          <span className="text-[10px] font-semibold tracking-wider text-muted uppercase">Team</span>
          <select
            value={teamFilter}
            onChange={(event) => setTeamFilter(event.target.value)}
            className="min-h-11 rounded-md border border-line bg-white px-3 text-[13px] text-ink"
          >
            <option value="all">Alle Teams</option>
            {participants.map((team) => (
              <option key={team.id} value={team.id}>
                {team.label}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1">
          <span className="text-[10px] font-semibold tracking-wider text-muted uppercase">Feld</span>
          <select
            value={fieldFilter}
            onChange={(event) => setFieldFilter(event.target.value)}
            className="min-h-11 rounded-md border border-line bg-white px-3 text-[13px] text-ink"
          >
            <option value="all">Alle Felder</option>
            <option value="none">Ohne Feld</option>
            {fields.map((field) => (
              <option key={field.id} value={field.id}>
                {field.name}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1">
          <span className="text-[10px] font-semibold tracking-wider text-muted uppercase">Phase</span>
          <select
            value={phaseFilter}
            onChange={(event) =>
              setPhaseFilter(event.target.value as "all" | "group" | "knockout")
            }
            className="min-h-11 rounded-md border border-line bg-white px-3 text-[13px] text-ink"
          >
            <option value="all">Alle Phasen</option>
            <option value="group">Gruppe / Liga</option>
            <option value="knockout">K.-o.</option>
          </select>
        </label>
      </div>
      <p className="mt-2 text-[12px] text-muted">
        {filtered.length} Spiele
        {filtered[0]?.scheduledAt
          ? ` · ab ${formatBerlinClock(filtered[0].scheduledAt)}`
          : ""}
      </p>
      <div className="mt-4 grid gap-3">
        {filtered.length === 0 ? (
          <p className="text-[14px] text-muted">Keine Spiele für diese Filter.</p>
        ) : (
          filtered.map((match) => (
            <LiveMatchCard
              key={match.id}
              match={match}
              home={resolveLiveTeam(
                teamMap,
                match.homeApplicationId,
                match.homeExternalTeamId ?? null,
              )}
              away={resolveLiveTeam(
                teamMap,
                match.awayApplicationId,
                match.awayExternalTeamId ?? null,
              )}
              variant={
                match.status === "live"
                  ? "live"
                  : match.status === "completed"
                    ? "completed"
                    : "next"
              }
              fieldLabel={fieldLabel(match, fieldNameById)}
              groupOrRoundLabel={groupOrRoundLabel(match, groupNameById)}
              hideScore={hideScores}
              serverNowIso={serverNowIso}
            />
          ))
        )}
      </div>
    </section>
  );
}
