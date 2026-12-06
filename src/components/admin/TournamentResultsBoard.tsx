"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import {
  AdminCard,
  adminCardShellClass,
  adminCompactDestructiveButtonClass,
  adminCompactPrimaryButtonClass,
  adminDestructiveButtonClass,
  adminFilterControlClass,
  adminFilterShellClass,
  adminMobileCardClass,
  adminSecondaryButtonClass,
} from "@/components/admin/AdminPanel";
import { TextInput } from "@/components/apply/FormControls";
import { ParticipantClubLogo } from "@/components/tournaments/ParticipantClubLogo";
import { StandingsTable } from "@/components/tournaments/StandingsTable";
import { saveMatchResultAction } from "@/lib/db/schedule-actions";
import {
  resetMatchResultAction,
  resetTournamentResultsAction,
} from "@/lib/db/result-reset-actions";
import {
  adminFinishLiveMatchAction,
  adminPauseResumeMatchAction,
  adminSetLiveScoreAction,
  adminStartMatchAction,
} from "@/lib/db/admin-live-actions";
import { nextStartableMatchForField } from "@/lib/control/next-startable-match";
import { RESULT_RESET_MIGRATION_UNAVAILABLE_MESSAGE } from "@/lib/control/migration-unavailable";
import { matchSideParticipantId } from "@/lib/schedule/admin";
import { formatBerlinClock } from "@/lib/schedule/datetime";
import {
  GROUP_RESULT_LOCKED_MESSAGE,
  canMutateGroupResults,
} from "@/lib/schedule/group-result-lock";
import { GROUP_RESULT_LOCK_CORRECTION_MESSAGE } from "@/lib/schedule/group-result-lock-ux";
import { knockoutHasResults } from "@/lib/schedule/knockout";
import { teamLabel } from "@/lib/schedule/names";
import { computeGroupStandings } from "@/lib/schedule/standings";
import { TOURNAMENT_COMPLETED_EDIT_LOCK_REASON } from "@/lib/schedule/tournament-edit-lock";
import type {
  TournamentFieldRecord,
  TournamentGroupRecord,
  TournamentMatchRecord,
} from "@/types/schedule";

type TeamMark = { label: string; logoUrl: string | null; clubName: string };

type TournamentResultsBoardProps = {
  tournamentId: string;
  groups: TournamentGroupRecord[];
  fields: TournamentFieldRecord[];
  matches: TournamentMatchRecord[];
  memberIdsByGroupId: Record<string, string[]>;
  teamLabels: Record<string, string>;
  teamMarks?: Record<string, TeamMark>;
  tournamentCompleted?: boolean;
  canResetResults?: boolean;
  liveControlReady?: boolean;
};

type StatusFilter = "all" | "scheduled" | "live" | "completed" | "unplayed";
type PhaseFilter = "all" | "group" | "knockout";

function matchStatusLabel(match: TournamentMatchRecord): string {
  if (match.status === "live") return match.pausedAt ? "Pausiert" : "Live";
  if (match.status === "completed") return "Beendet";
  if (match.status === "cancelled") return "Abgesagt";
  if (match.homeScore != null || match.awayScore != null) return "Ergebnis";
  if (match.liveHomeScore != null || match.liveAwayScore != null) return "Zwischenstand";
  return "Ungespielt";
}

function sideLabel(
  match: TournamentMatchRecord,
  side: "home" | "away",
  teamLabels: Record<string, string>,
  teamMarks: Record<string, TeamMark>,
) {
  const id = matchSideParticipantId(match, side);
  if (!id) {
    const seed = side === "home" ? match.homeSeed : match.awaySeed;
    if (typeof seed === "number") return `Platz ${seed}`;
    return "offen";
  }
  return teamMarks[id]?.label ?? teamLabel(teamLabels, id, "offen");
}

export function TournamentResultsBoard({
  tournamentId,
  groups,
  fields,
  matches,
  memberIdsByGroupId,
  teamLabels,
  teamMarks = {},
  tournamentCompleted = false,
  canResetResults = true,
  liveControlReady = false,
}: TournamentResultsBoardProps) {
  const router = useRouter();
  const groupMatches = matches.filter((match) => match.phase !== "knockout");
  const groupResultsLocked = !canMutateGroupResults(
    knockoutHasResults(matches) ? [{ phase: "knockout" }] : [],
  ).allowed;

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [phaseFilter, setPhaseFilter] = useState<PhaseFilter>("all");
  const [fieldFilter, setFieldFilter] = useState<string>("all");
  const [fullResetPending, setFullResetPending] = useState(false);
  const [fullResetError, setFullResetError] = useState<string | null>(null);
  const [fullResetNotice, setFullResetNotice] = useState<string | null>(null);

  const fieldName = (fieldId: string | null) =>
    fields.find((field) => field.id === fieldId)?.name ?? "Ohne Feld";
  const groupName = (groupId: string | null) =>
    groups.find((group) => group.id === groupId)?.name ?? (groupId ? "Gruppe" : "K.-o.");

  const filteredMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return matches.filter((match) => {
      if (phaseFilter !== "all" && match.phase !== phaseFilter) return false;
      if (fieldFilter !== "all" && (match.fieldId ?? "none") !== fieldFilter) return false;
      if (statusFilter === "scheduled" && match.status !== "scheduled") return false;
      if (statusFilter === "live" && match.status !== "live") return false;
      if (statusFilter === "completed" && match.status !== "completed") return false;
      if (
        statusFilter === "unplayed" &&
        !(
          match.status === "scheduled" &&
          match.homeScore == null &&
          match.awayScore == null &&
          match.liveHomeScore == null &&
          match.liveAwayScore == null
        )
      ) {
        return false;
      }
      if (!q) return true;
      const home = sideLabel(match, "home", teamLabels, teamMarks).toLowerCase();
      const away = sideLabel(match, "away", teamLabels, teamMarks).toLowerCase();
      const meta = `${groupName(match.groupId)} ${fieldName(match.fieldId)} ${match.round ?? ""}`.toLowerCase();
      return home.includes(q) || away.includes(q) || meta.includes(q);
    });
  }, [matches, phaseFilter, fieldFilter, statusFilter, query, teamLabels, teamMarks, groups, fields]);

  const locked = groupResultsLocked || tournamentCompleted;
  const resetAllowed = canResetResults && !tournamentCompleted;

  async function handleFullReset() {
    const ok = window.confirm(
      "Alle Ergebnisse dieses Turniers auf ungespielt zurücksetzen?\n\nSpielplan, Paarungen, Felder, Seeds und Struktur bleiben erhalten. K.-o.-Mannschaften werden auf Platzhalter zurückgesetzt. Es wird kein neuer Spielplan erzeugt.",
    );
    if (!ok) return;
    setFullResetPending(true);
    setFullResetError(null);
    setFullResetNotice(null);
    const result = await resetTournamentResultsAction(tournamentId, true);
    setFullResetPending(false);
    if (result.error) {
      setFullResetError(result.error);
      return;
    }
    setFullResetNotice(
      `Zurückgesetzt: ${result.resetCount ?? 0} Spiele · K.-o.-Slots geleert: ${result.clearedKnockoutSlots ?? 0}`,
    );
    router.refresh();
  }

  return (
    <div className="grid gap-5">
      {tournamentCompleted ? (
        <div
          className={`${adminCardShellClass} border-brand-yellow/50 bg-brand-yellow/10 px-4 py-3.5`}
          role="status"
        >
          <p className="text-[14px] font-semibold text-ink">{TOURNAMENT_COMPLETED_EDIT_LOCK_REASON}</p>
        </div>
      ) : null}

      {groupResultsLocked ? (
        <div
          className={`${adminCardShellClass} border-brand-yellow/50 bg-brand-yellow/10 px-4 py-3.5`}
          role="status"
        >
          <p className="text-[14px] font-semibold text-ink">{GROUP_RESULT_LOCKED_MESSAGE}</p>
          <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
            {GROUP_RESULT_LOCK_CORRECTION_MESSAGE}
          </p>
        </div>
      ) : null}

      <div className={adminFilterShellClass}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="grid gap-1.5">
            <span className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">Suche</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Team, Feld, Gruppe…"
              className={adminFilterControlClass}
            />
          </label>
          <label className="grid gap-1.5">
            <span className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">Status</span>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
              className={adminFilterControlClass}
            >
              <option value="all">Alle</option>
              <option value="unplayed">Ungespielt</option>
              <option value="live">Live</option>
              <option value="completed">Beendet</option>
              <option value="scheduled">Geplant</option>
            </select>
          </label>
          <label className="grid gap-1.5">
            <span className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">Phase</span>
            <select
              value={phaseFilter}
              onChange={(event) => setPhaseFilter(event.target.value as PhaseFilter)}
              className={adminFilterControlClass}
            >
              <option value="all">Alle</option>
              <option value="group">Gruppe / Liga</option>
              <option value="knockout">K.-o.</option>
            </select>
          </label>
          <label className="grid gap-1.5">
            <span className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">Feld</span>
            <select
              value={fieldFilter}
              onChange={(event) => setFieldFilter(event.target.value)}
              className={adminFilterControlClass}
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
        </div>
        <p className="mt-3 text-[12px] text-muted">
          {filteredMatches.length} von {matches.length} Spielen
        </p>
      </div>

      {!canResetResults && !tournamentCompleted ? (
        <div
          className={`${adminCardShellClass} border-line bg-surface px-4 py-3.5`}
          role="status"
          data-result-reset-unavailable="true"
        >
          <p className="text-[14px] text-muted">{RESULT_RESET_MIGRATION_UNAVAILABLE_MESSAGE}</p>
        </div>
      ) : null}

      {resetAllowed ? (
        <AdminCard title="Ergebnisse zurücksetzen">
          <p className="text-[13px] leading-relaxed text-muted">
            Einzelne Spiele können pro Zeile auf ungespielt gesetzt werden. Die vollständige
            Zurücksetzung eignet sich für eine erneute Simulation: Spielplan, Seeds und Struktur
            bleiben, alle Ergebnisse und K.-o.-Besetzungen werden geleert.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              className={adminDestructiveButtonClass}
              disabled={fullResetPending || locked}
              onClick={() => void handleFullReset()}
            >
              {fullResetPending ? "Wird zurückgesetzt…" : "Alle Ergebnisse zurücksetzen"}
            </button>
            <button
              type="button"
              className={adminSecondaryButtonClass}
              onClick={() => router.refresh()}
            >
              Aktualisieren
            </button>
          </div>
          {fullResetError ? (
            <p className="mt-2 text-[13px] font-semibold text-[#9a2b2b]" role="alert">
              {fullResetError}
            </p>
          ) : null}
          {fullResetNotice ? (
            <p className="mt-2 text-[13px] font-semibold text-[#1a7f4b]" role="status">
              {fullResetNotice}
            </p>
          ) : null}
        </AdminCard>
      ) : null}

      <AdminCard title="Ergebnisse">
        {filteredMatches.length === 0 ? (
          <p className="text-[14px] text-muted">Keine Spiele für diese Filter.</p>
        ) : (
          <div className="grid gap-2">
            {filteredMatches.map((match) => {
              const startable = nextStartableMatchForField(matches, match.fieldId);
              const isNextStartable =
                startable?.startable === true && startable.match.id === match.id;
              return (
              <ResultRow
                key={`${match.id}:${match.rowVersion ?? 0}:${match.homeScore ?? "n"}:${match.awayScore ?? "n"}:${match.status}:${match.pausedAt ?? ""}`}
                match={match}
                tournamentId={tournamentId}
                fieldName={fieldName(match.fieldId)}
                groupName={groupName(match.groupId)}
                teamLabels={teamLabels}
                teamMarks={teamMarks}
                locked={
                  locked ||
                  (match.phase === "group" && groupResultsLocked) ||
                  tournamentCompleted
                }
                resetAllowed={resetAllowed && !locked}
                liveControlReady={liveControlReady && !tournamentCompleted}
                isNextStartable={isNextStartable}
                saveResult={async (home, away) => {
                  if (match.phase === "knockout") {
                    return {
                      error:
                        "K.-o.-Ergebnisse bitte über die K.-o.-Runde speichern. Hier ist nur das Zurücksetzen möglich.",
                    };
                  }
                  const result = await saveMatchResultAction(tournamentId, match.id, home, away);
                  if (!result.error) router.refresh();
                  return result;
                }}
                resetResult={async (cascadeConfirmed) => {
                  const result = await resetMatchResultAction(
                    tournamentId,
                    match.id,
                    match.rowVersion ?? 1,
                    { cascadeConfirmed },
                  );
                  if (!result.error) router.refresh();
                  return result;
                }}
              />
              );
            })}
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

      {groups.length === 0 ? (
        <RoundRobinStandingsCard matches={groupMatches} teamLabels={teamLabels} />
      ) : null}
    </div>
  );
}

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
  if (memberIds.length === 0) return null;
  const standings = computeGroupStandings(memberIds, matches);
  return (
    <AdminCard title="Gesamttabelle">
      <StandingsTable standings={standings} teamLabels={teamLabels} />
    </AdminCard>
  );
}

function ResultRow({
  match,
  tournamentId,
  fieldName,
  groupName,
  teamLabels,
  teamMarks,
  locked,
  resetAllowed,
  liveControlReady,
  isNextStartable,
  saveResult,
  resetResult,
}: {
  match: TournamentMatchRecord;
  tournamentId: string;
  fieldName: string;
  groupName: string;
  teamLabels: Record<string, string>;
  teamMarks: Record<string, TeamMark>;
  locked: boolean;
  resetAllowed: boolean;
  liveControlReady: boolean;
  isNextStartable: boolean;
  saveResult: (home: string, away: string) => Promise<{ error: string | null }>;
  resetResult: (
    cascadeConfirmed: boolean,
  ) => Promise<{ error: string | null; code?: string | null; blocked?: unknown[] }>;
}) {
  const router = useRouter();
  const persistedHome = match.homeScore == null ? "" : String(match.homeScore);
  const persistedAway = match.awayScore == null ? "" : String(match.awayScore);
  const [home, setHome] = useState(persistedHome);
  const [away, setAway] = useState(persistedAway);
  const [saved, setSaved] = useState({ home: persistedHome, away: persistedAway });
  const [pending, setPending] = useState(false);
  const [resetPending, setResetPending] = useState(false);
  const [livePending, setLivePending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);

  const homeId = matchSideParticipantId(match, "home");
  const awayId = matchSideParticipantId(match, "away");
  const homeMark = homeId ? teamMarks[homeId] : null;
  const awayMark = awayId ? teamMarks[awayId] : null;
  const homeName = sideLabel(match, "home", teamLabels, teamMarks);
  const awayName = sideLabel(match, "away", teamLabels, teamMarks);

  const dirty = !locked && (home !== saved.home || away !== saved.away);
  const wasPersisted = saved.home !== "" && saved.away !== "";
  const canSave =
    match.phase !== "knockout" &&
    !locked &&
    !pending &&
    dirty &&
    home.trim() !== "" &&
    away.trim() !== "";
  const canReset =
    resetAllowed &&
    !resetPending &&
    (match.status === "live" ||
      match.status === "completed" ||
      match.homeScore != null ||
      match.awayScore != null ||
      match.liveHomeScore != null ||
      match.liveAwayScore != null ||
      match.actualStartedAt != null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave) return;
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
    setSaved(submitted);
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 2500);
  }

  async function handleReset(cascadeConfirmed: boolean) {
    if (!canReset && !cascadeConfirmed) return;
    if (!cascadeConfirmed) {
      const ok = window.confirm(
        `Ergebnis von „${homeName} vs ${awayName}“ auf ungespielt zurücksetzen?\nPaarung, Zeit und Feld bleiben erhalten.`,
      );
      if (!ok) return;
    }
    setResetPending(true);
    setError(null);
    const result = await resetResult(cascadeConfirmed);
    setResetPending(false);
    if (result.error) {
      if (result.code === "dependent_started") {
        const cascadeOk = window.confirm(
          `${result.error}\n\nCascade-Reset jetzt bestätigen und abhängige K.-o.-Ergebnisse ebenfalls zurücksetzen?`,
        );
        if (cascadeOk) {
          await handleReset(true);
        } else {
          setError(result.error);
        }
        return;
      }
      setError(result.error);
      return;
    }
    setHome("");
    setAway("");
    setSaved({ home: "", away: "" });
  }

  const status =
    pending || resetPending
      ? { text: pending ? "Wird gespeichert…" : "Wird zurückgesetzt…", className: "text-muted" }
      : error
        ? { text: error, className: "text-[#9a2b2b] font-semibold" }
        : dirty
          ? { text: "● Nicht gespeichert", className: "text-[#b8860b] font-semibold" }
          : justSaved
            ? { text: "✓ Gespeichert", className: "text-[#1a7f4b] font-semibold" }
            : wasPersisted
              ? { text: "Gespeichert", className: "text-muted" }
              : null;

  const matchStatus = matchStatusLabel(match);
  const statusBadgeClass =
    match.status === "live"
      ? match.pausedAt
        ? "bg-amber-100 text-amber-950"
        : "bg-brand-red/10 text-brand-red"
      : match.status === "completed" || wasPersisted
        ? "bg-[#1a7f4b]/10 text-[#1a7f4b]"
        : "bg-surface text-muted";

  const rowVersion = match.rowVersion ?? 1;
  const liveBusy = livePending || pending || resetPending;

  async function runLive(action: () => Promise<{ error: string | null }>) {
    setLivePending(true);
    setError(null);
    const result = await action();
    setLivePending(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    router.refresh();
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`grid gap-2 ${adminMobileCardClass} lg:grid-cols-[minmax(6.5rem,auto)_minmax(0,1fr)_auto_minmax(0,1fr)_auto] lg:items-center lg:gap-3`}
      data-result-row="true"
    >
      <div
        data-result-meta="true"
        className="flex min-w-0 flex-wrap items-center gap-1.5 text-[11px] font-semibold tracking-[0.06em] text-muted uppercase lg:flex-col lg:items-start lg:gap-1"
      >
        <span data-result-clock="true">{formatBerlinClock(match.scheduledAt)}</span>
        <span className="text-line lg:hidden">·</span>
        <span>{fieldName}</span>
        <span className="text-line lg:hidden">·</span>
        <span>{groupName}</span>
        <span
          className={`inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.08em] uppercase ${statusBadgeClass}`}
        >
          {matchStatus}
        </span>
      </div>

      <div className="flex min-w-0 items-center gap-1.5 text-[14px] text-ink">
        <ParticipantClubLogo
          logoUrl={homeMark?.logoUrl ?? null}
          clubName={homeMark?.clubName ?? homeName}
          size="sm"
        />
        <span className="truncate font-medium">{homeName}</span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <TextInput
          inputMode="numeric"
          value={home}
          onChange={(event) => setHome(event.target.value)}
          aria-label="Heimtore"
          disabled={pending || match.phase === "knockout"}
          readOnly={locked || match.phase === "knockout"}
          className="h-11 w-14 min-w-[3.5rem] max-w-[4rem] text-center tabular-nums disabled:cursor-not-allowed disabled:bg-surface disabled:opacity-70"
        />
        <span className="text-[15px] font-semibold text-muted" aria-hidden>
          :
        </span>
        <TextInput
          inputMode="numeric"
          value={away}
          onChange={(event) => setAway(event.target.value)}
          aria-label="Gasttore"
          disabled={pending || match.phase === "knockout"}
          readOnly={locked || match.phase === "knockout"}
          className="h-11 w-14 min-w-[3.5rem] max-w-[4rem] text-center tabular-nums disabled:cursor-not-allowed disabled:bg-surface disabled:opacity-70"
        />
      </div>

      <div className="flex min-w-0 items-center justify-end gap-1.5 text-[14px] text-ink">
        <span className="truncate font-medium text-right">{awayName}</span>
        <ParticipantClubLogo
          logoUrl={awayMark?.logoUrl ?? null}
          clubName={awayMark?.clubName ?? awayName}
          size="sm"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2 lg:justify-end">
        {liveControlReady && isNextStartable && match.status === "scheduled" ? (
          <button
            type="button"
            className={adminCompactPrimaryButtonClass}
            disabled={liveBusy}
            onClick={() =>
              void runLive(() => adminStartMatchAction(tournamentId, match.id, rowVersion))
            }
          >
            Start
          </button>
        ) : null}
        {liveControlReady && match.status === "live" && !match.pausedAt ? (
          <button
            type="button"
            className={adminSecondaryButtonClass}
            disabled={liveBusy}
            onClick={() =>
              void runLive(() =>
                adminPauseResumeMatchAction(tournamentId, match.id, rowVersion, true),
              )
            }
          >
            Pause
          </button>
        ) : null}
        {liveControlReady && match.status === "live" && match.pausedAt ? (
          <button
            type="button"
            className={adminCompactPrimaryButtonClass}
            disabled={liveBusy}
            onClick={() =>
              void runLive(() =>
                adminPauseResumeMatchAction(tournamentId, match.id, rowVersion, false),
              )
            }
          >
            Fortsetzen
          </button>
        ) : null}
        {liveControlReady && match.status === "live" ? (
          <>
            <button
              type="button"
              className={adminSecondaryButtonClass}
              disabled={liveBusy || home === "" || away === ""}
              onClick={() =>
                void runLive(() =>
                  adminSetLiveScoreAction(
                    tournamentId,
                    match.id,
                    rowVersion,
                    Number(home || 0),
                    Number(away || 0),
                  ),
                )
              }
            >
              Zwischenstand
            </button>
            <button
              type="button"
              className={adminCompactPrimaryButtonClass}
              disabled={liveBusy || home === "" || away === ""}
              onClick={() =>
                void runLive(() =>
                  adminFinishLiveMatchAction(
                    tournamentId,
                    match.id,
                    rowVersion,
                    Number(home || 0),
                    Number(away || 0),
                  ),
                )
              }
            >
              Beenden
            </button>
          </>
        ) : null}
        {match.phase !== "knockout" && match.status !== "live" ? (
          <button type="submit" disabled={!canSave} className={adminCompactPrimaryButtonClass}>
            Ergebnis speichern
          </button>
        ) : null}
        {canReset ? (
          <button
            type="button"
            className={adminCompactDestructiveButtonClass}
            disabled={resetPending || liveBusy}
            onClick={() => void handleReset(false)}
          >
            Reset
          </button>
        ) : null}
        {status ? (
          <p className={`w-full text-[12px] ${status.className}`} role={error ? "alert" : "status"}>
            {status.text}
          </p>
        ) : null}
      </div>
    </form>
  );
}
