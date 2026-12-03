"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  AdminCard,
  adminCardShellClass,
  adminMobileCardClass,
  adminPrimaryButtonClass,
} from "@/components/admin/AdminPanel";
import { TextInput } from "@/components/apply/FormControls";
import { saveMatchResultAction } from "@/lib/db/schedule-actions";
import { formatBerlinClock } from "@/lib/schedule/datetime";
import {
  GROUP_RESULT_LOCKED_MESSAGE,
  canMutateGroupResults,
} from "@/lib/schedule/group-result-lock";
import { GROUP_RESULT_LOCK_CORRECTION_MESSAGE } from "@/lib/schedule/group-result-lock-ux";
import { TOURNAMENT_COMPLETED_EDIT_LOCK_REASON } from "@/lib/schedule/tournament-edit-lock";
import { knockoutHasResults } from "@/lib/schedule/knockout";
import { computeGroupStandings } from "@/lib/schedule/standings";
import { StandingsTable } from "@/components/tournaments/StandingsTable";
import { teamLabel } from "@/lib/schedule/names";
import type { TournamentFieldRecord, TournamentGroupRecord, TournamentMatchRecord } from "@/types/schedule";

type TournamentResultsBoardProps = {
  tournamentId: string;
  groups: TournamentGroupRecord[];
  fields: TournamentFieldRecord[];
  matches: TournamentMatchRecord[];
  memberIdsByGroupId: Record<string, string[]>;
  teamLabels: Record<string, string>;
  /** R7 Phase D: a completed tournament is read-only until reopened. */
  tournamentCompleted?: boolean;
};

export function TournamentResultsBoard({
  tournamentId,
  groups,
  fields,
  matches,
  memberIdsByGroupId,
  teamLabels,
  tournamentCompleted = false,
}: TournamentResultsBoardProps) {
  const router = useRouter();
  const groupMatches = matches.filter((match) => match.phase !== "knockout");
  // P0: lock league/group results only once a knockout game has actually been
  // PLAYED (a result) — a pre-planned placeholder bracket AND a bracket with the
  // qualified teams just placed must both stay editable for corrections.
  const groupResultsLocked = !canMutateGroupResults(
    knockoutHasResults(matches) ? [{ phase: "knockout" }] : [],
  ).allowed;

  return (
    <div className="grid gap-5">
      {tournamentCompleted ? (
        <div
          className={`${adminCardShellClass} border-brand-yellow/50 bg-brand-yellow/10 px-4 py-3.5`}
          role="status"
          aria-live="polite"
        >
          <p className="text-[14px] font-semibold text-ink">{TOURNAMENT_COMPLETED_EDIT_LOCK_REASON}</p>
        </div>
      ) : null}

      {groupResultsLocked ? (
        <div
          className={`${adminCardShellClass} border-brand-yellow/50 bg-brand-yellow/10 px-4 py-3.5`}
          role="status"
          aria-live="polite"
        >
          <p className="text-[14px] font-semibold text-ink">{GROUP_RESULT_LOCKED_MESSAGE}</p>
          <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
            {GROUP_RESULT_LOCK_CORRECTION_MESSAGE}
          </p>
        </div>
      ) : null}

      <AdminCard title="Ergebnisse">
        {groupMatches.length === 0 ? (
          <p className="text-[14px] text-muted">Noch keine Spiele vorhanden.</p>
        ) : (
          <div className="grid gap-3">
            {groupMatches.map((match) => (
              <ResultRow
                key={match.id}
                match={match}
                fieldName={fields.find((field) => field.id === match.fieldId)?.name ?? "Feld"}
                groupName={groups.find((group) => group.id === match.groupId)?.name ?? "Gruppe"}
                teamLabels={teamLabels}
                locked={groupResultsLocked || tournamentCompleted}
                saveResult={async (home, away) => {
                  const result = await saveMatchResultAction(tournamentId, match.id, home, away);
                  if (!result.error) {
                    // Refresh the standings only; each row owns its own pending
                    // state so rapid saves of different rows never block or race.
                    router.refresh();
                  }
                  return result;
                }}
              />
            ))}
          </div>
        )}
      </AdminCard>

      {groups.map((group) => {
        const standings = computeGroupStandings(
          memberIdsByGroupId[group.id] ?? [],
          groupMatches.filter((match) => match.groupId === group.id),
        );

        return (
          <AdminCard key={group.id} title={`Tabelle ${group.name}`}>
            {standings.length === 0 ? (
              <p className="text-[14px] text-muted">Noch keine Teams in dieser Gruppe.</p>
            ) : (
              <StandingsTable standings={standings} teamLabels={teamLabels} />
            )}
          </AdminCard>
        );
      })}

      {groups.length === 0 ? <RoundRobinStandingsCard matches={groupMatches} teamLabels={teamLabels} /> : null}
    </div>
  );
}

// §E: Jeder gegen jeden has no groups — one admin Gesamttabelle over every team
// that appears in the league matches, using the same full-column StandingsTable.
function RoundRobinStandingsCard({
  matches,
  teamLabels,
}: {
  matches: TournamentMatchRecord[];
  teamLabels: Record<string, string>;
}) {
  const memberIds = Array.from(
    new Set(
      matches
        .flatMap((match) => [
          match.homeApplicationId ?? match.homeExternalTeamId,
          match.awayApplicationId ?? match.awayExternalTeamId,
        ])
        .filter((participantId): participantId is string => participantId != null),
    ),
  );
  if (memberIds.length === 0) {
    return null;
  }
  const standings = computeGroupStandings(memberIds, matches);
  return (
    <AdminCard title="Gesamttabelle">
      <StandingsTable standings={standings} teamLabels={teamLabels} />
    </AdminCard>
  );
}

/**
 * CL Release 6.2 — a self-contained, reliable single-result row. It owns its own
 * pending/saved/error state so rapid saves of different rows never block or race,
 * a save is only confirmed AFTER the server persisted it, unsaved edits are shown
 * as "nicht gespeichert" (never as saved), and a per-row error is surfaced on
 * failure. Important groundwork for 7.0 live results / 7.1 the control cockpit.
 */
function ResultRow({
  match,
  fieldName,
  groupName,
  teamLabels,
  locked,
  saveResult,
}: {
  match: TournamentMatchRecord;
  fieldName: string;
  groupName: string;
  teamLabels: Record<string, string>;
  locked: boolean;
  saveResult: (home: string, away: string) => Promise<{ error: string | null }>;
}) {
  const persistedHome = match.homeScore == null ? "" : String(match.homeScore);
  const persistedAway = match.awayScore == null ? "" : String(match.awayScore);
  const [home, setHome] = useState(persistedHome);
  const [away, setAway] = useState(persistedAway);
  // The last values confirmed persisted by the server (not just typed).
  const [saved, setSaved] = useState({ home: persistedHome, away: persistedAway });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);

  const dirty = !locked && (home !== saved.home || away !== saved.away);
  const wasPersisted = saved.home !== "" && saved.away !== "";
  const canSave = !locked && !pending && dirty && home.trim() !== "" && away.trim() !== "";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave) {
      return;
    }
    setPending(true);
    setError(null);
    setJustSaved(false);
    const submitted = { home, away };
    const result = await saveResult(submitted.home, submitted.away);
    setPending(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    // Confirm only AFTER successful persistence.
    setSaved(submitted);
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 2500);
  }

  const status = locked
    ? null
    : pending
      ? { text: "Wird gespeichert…", className: "text-muted" }
      : error
        ? { text: error, className: "text-[#9a2b2b] font-semibold" }
        : dirty
          ? { text: "● Nicht gespeichert", className: "text-[#b8860b] font-semibold" }
          : justSaved
            ? { text: "✓ Gespeichert", className: "text-[#1a7f4b] font-semibold" }
            : wasPersisted
              ? { text: "Gespeichert", className: "text-muted" }
              : null;

  return (
    <form onSubmit={handleSubmit} className={`grid gap-2 ${adminMobileCardClass} lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center`}>
      <div>
        <p className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
          {groupName} · {fieldName} · {formatBerlinClock(match.scheduledAt)}
        </p>
        <p className="mt-1 text-[15px] text-ink">
          {teamLabel(teamLabels, match.homeApplicationId, "Heim")} vs {teamLabel(teamLabels, match.awayApplicationId, "Gast")}
        </p>
        {status ? <p className={`mt-1 text-[12px] ${status.className}`} role={error ? "alert" : "status"}>{status.text}</p> : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <TextInput
          inputMode="numeric"
          value={home}
          onChange={(event) => setHome(event.target.value)}
          aria-label="Heimtore"
          disabled={pending}
          readOnly={locked}
          className="w-16 disabled:cursor-not-allowed disabled:bg-surface disabled:opacity-70"
        />
        <span className="text-[15px] text-muted">:</span>
        <TextInput
          inputMode="numeric"
          value={away}
          onChange={(event) => setAway(event.target.value)}
          aria-label="Gasttore"
          disabled={pending}
          readOnly={locked}
          className="w-16 disabled:cursor-not-allowed disabled:bg-surface disabled:opacity-70"
        />
        <button
          type="submit"
          disabled={!canSave}
          aria-disabled={!canSave}
          className={adminPrimaryButtonClass}
        >
          Ergebnis speichern
        </button>
      </div>
    </form>
  );
}
