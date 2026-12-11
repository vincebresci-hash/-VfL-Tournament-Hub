"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { LiveAutoRefresh } from "@/components/live/LiveAutoRefresh";
import { MatchCountdown } from "@/components/control/MatchCountdown";
import { ParticipantClubLogo } from "@/components/tournaments/ParticipantClubLogo";
import {
  adminFinishLiveMatchAction,
  adminPauseResumeMatchAction,
  adminSetLiveScoreAction,
  adminStartMatchAction,
} from "@/lib/db/admin-live-actions";
import { resetMatchResultAction } from "@/lib/db/result-reset-actions";
import { ADMIN_LIVE_MATCH_RESET_CONFIRM } from "@/lib/control/live-match-reset";
import {
  controlHqDisplayStatus,
  type ControlHqFieldBoard,
  type ControlHqModel,
} from "@/lib/control/control-hq-model";
import {
  nextStartableMatchForField,
  type StartableMatchInfo,
} from "@/lib/control/next-startable-match";
import { progressFromMatchStatuses } from "@/lib/live/tournament-progress";
import { formatBerlinClock } from "@/lib/schedule/datetime";
import type { TournamentMatchRecord } from "@/types/schedule";

type TeamMark = { label: string; logoUrl: string | null; clubName: string };

type TournamentQuickControlProps = {
  model: ControlHqModel;
  matches: TournamentMatchRecord[];
  teamMarks: Record<string, TeamMark>;
  realtimeEnabled: boolean;
  liveControlReady: boolean;
  serverNowIso: string;
  tournamentCompleted?: boolean;
  /**
   * When false, skip LiveAutoRefresh (use when Control HQ already owns the
   * single Realtime subscription for this tournament — e.g. /admin/steuerung).
   */
  enableLiveRefresh?: boolean;
};

const touchBtn =
  "inline-flex min-h-11 min-w-11 items-center justify-center border px-3 text-[12px] font-semibold tracking-[0.06em] uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-50";
const primaryBtn = `${touchBtn} border-navy bg-navy text-white hover:bg-navy-soft`;
const quietBtn = `${touchBtn} border-line bg-white text-ink hover:border-navy/30`;
const yellowBtn = `${touchBtn} border-brand-yellow bg-brand-yellow text-navy hover:brightness-95`;
const resetBtn = `${touchBtn} border-navy/35 bg-transparent text-navy hover:border-navy hover:bg-navy/5`;

function ResetIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 12a9 9 0 1 0 3-6.7" />
      <path d="M3 4v5h5" />
    </svg>
  );
}

function fieldGridClass(fieldCount: number) {
  if (fieldCount <= 1) return "grid grid-cols-1 gap-3";
  if (fieldCount === 2) return "grid grid-cols-1 gap-3 md:grid-cols-2";
  if (fieldCount === 3) return "grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3";
  return "grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4";
}

function sideIds(match: TournamentMatchRecord) {
  return {
    home: match.homeApplicationId ?? match.homeExternalTeamId ?? null,
    away: match.awayApplicationId ?? match.awayExternalTeamId ?? null,
  };
}

function QuickFieldCard({
  board,
  matches,
  teamMarks,
  tournamentId,
  scoringEnabled,
  liveControlReady,
  locked,
  serverNowIso,
}: {
  board: ControlHqFieldBoard;
  matches: TournamentMatchRecord[];
  teamMarks: Record<string, TeamMark>;
  tournamentId: string;
  scoringEnabled: boolean;
  liveControlReady: boolean;
  locked: boolean;
  serverNowIso: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [liveHome, setLiveHome] = useState<string>("");
  const [liveAway, setLiveAway] = useState<string>("");
  const [confirmReset, setConfirmReset] = useState(false);

  const active = matches.find(
    (match) => match.fieldId === board.fieldId && match.status === "live",
  );
  const nextInfo: StartableMatchInfo | null = nextStartableMatchForField(
    matches,
    board.fieldId,
  );
  const focus = active ?? nextInfo?.match ?? null;
  const ids = focus ? sideIds(focus) : { home: null, away: null };
  const homeMark = ids.home ? teamMarks[ids.home] : undefined;
  const awayMark = ids.away ? teamMarks[ids.away] : undefined;
  const display = active
    ? controlHqDisplayStatus({
        status: active.status,
        pausedAt: active.pausedAt ?? null,
        delayed: false,
      })
    : "planned";

  const rowVersion = focus?.rowVersion ?? 1;
  const canAct = liveControlReady && !locked && !pending;
  const homeLabel =
    homeMark?.label ??
    board.current?.homeLabel ??
    board.upcoming[0]?.homeLabel ??
    "Heim";
  const awayLabel =
    awayMark?.label ??
    board.current?.awayLabel ??
    board.upcoming[0]?.awayLabel ??
    "Gast";

  function run(action: () => Promise<{ error: string | null }>) {
    startTransition(async () => {
      setError(null);
      const result = await action();
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <section
      className="flex min-w-0 flex-col gap-3 border border-line bg-white p-3 sm:p-4"
      data-quick-control-field={board.fieldId ?? "unassigned"}
      aria-label={`Schnellsteuerung ${board.fieldName}`}
    >
      <header className="flex flex-wrap items-start justify-between gap-2 border-b border-line pb-2">
        <div className="min-w-0">
          <h3 className="truncate font-display text-base font-bold tracking-wide text-navy uppercase">
            {board.fieldName}
          </h3>
          <p className="mt-0.5 text-[12px] text-muted">
            {board.liveCount > 0
              ? active?.pausedAt
                ? "Pausiert"
                : "Live"
              : nextInfo?.startable
                ? "Startbereit"
                : "Bereit"}
          </p>
        </div>
        {board.liveCount > 0 ? (
          <span
            className={`inline-flex h-7 shrink-0 items-center border px-2 text-[11px] font-semibold tracking-[0.1em] uppercase ${
              display === "paused"
                ? "border-amber-400 bg-amber-50 text-amber-950"
                : "border-brand-yellow bg-brand-yellow text-navy"
            }`}
          >
            {display === "paused" ? "Pause" : "LIVE"}
          </span>
        ) : null}
      </header>

      {focus ? (
        <div className="grid gap-2">
          {/* Symmetric scoreboard: home logo+name | score/VS | away name+logo */}
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
            <div className="flex min-w-0 items-center gap-2 justify-self-start">
              <ParticipantClubLogo
                logoUrl={homeMark?.logoUrl ?? null}
                clubName={homeMark?.clubName ?? homeLabel}
                size="sm"
              />
              <p className="min-w-0 truncate text-[13px] font-semibold text-ink sm:text-[14px]">
                {homeLabel}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-center justify-center px-1">
              {active && scoringEnabled ? (
                <div className="flex items-center gap-1.5">
                  <label className="sr-only" htmlFor={`qc-home-${active.id}`}>
                    Zwischenstand Heimtore
                  </label>
                  <input
                    id={`qc-home-${active.id}`}
                    inputMode="numeric"
                    className="h-11 w-12 border border-line bg-white px-1 text-center text-[15px] tabular-nums sm:w-14"
                    defaultValue={String(active.liveHomeScore ?? 0)}
                    onChange={(event) => setLiveHome(event.target.value)}
                    disabled={!canAct}
                    aria-label="Zwischenstand Heimtore"
                  />
                  <span className="text-[13px] font-semibold text-muted">:</span>
                  <label className="sr-only" htmlFor={`qc-away-${active.id}`}>
                    Zwischenstand Gasttore
                  </label>
                  <input
                    id={`qc-away-${active.id}`}
                    inputMode="numeric"
                    className="h-11 w-12 border border-line bg-white px-1 text-center text-[15px] tabular-nums sm:w-14"
                    defaultValue={String(active.liveAwayScore ?? 0)}
                    onChange={(event) => setLiveAway(event.target.value)}
                    disabled={!canAct}
                    aria-label="Zwischenstand Gasttore"
                  />
                </div>
              ) : (
                <span className="font-display text-lg font-bold tracking-wide text-navy uppercase">
                  VS
                </span>
              )}
            </div>
            <div className="flex min-w-0 items-center justify-end gap-2 justify-self-end text-right">
              <p className="min-w-0 truncate text-[13px] font-semibold text-ink sm:text-[14px]">
                {awayLabel}
              </p>
              <ParticipantClubLogo
                logoUrl={awayMark?.logoUrl ?? null}
                clubName={awayMark?.clubName ?? awayLabel}
                size="sm"
              />
            </div>
          </div>
          <div className="text-[12px] text-muted">
            {focus.scheduledAt ? formatBerlinClock(focus.scheduledAt) : "ohne Anstoß"}
            {active?.actualStartedAt ? (
              <div className="mt-1">
                <MatchCountdown
                  actualStartedAt={active.actualStartedAt}
                  pausedAt={active.pausedAt ?? null}
                  pauseTotalSeconds={active.pauseTotalSeconds ?? 0}
                  durationMinutes={active.durationMinutes}
                  serverNowIso={serverNowIso}
                  className="text-[12px]"
                />
              </div>
            ) : null}
          </div>

          {active && scoringEnabled ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className={quietBtn}
                disabled={!canAct}
                onClick={() =>
                  run(() =>
                    adminSetLiveScoreAction(
                      tournamentId,
                      active.id,
                      rowVersion,
                      Number(liveHome !== "" ? liveHome : (active.liveHomeScore ?? 0)),
                      Number(liveAway !== "" ? liveAway : (active.liveAwayScore ?? 0)),
                    ),
                  )
                }
              >
                Zwischenstand
              </button>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-2">
            {!active && nextInfo?.startable ? (
              <button
                type="button"
                className={primaryBtn}
                disabled={!canAct}
                onClick={() =>
                  run(() =>
                    adminStartMatchAction(tournamentId, nextInfo.match.id, nextInfo.match.rowVersion ?? 1),
                  )
                }
              >
                Spiel starten
              </button>
            ) : null}
            {!active && nextInfo && !nextInfo.startable ? (
              <p className="text-[12px] text-muted" role="status">
                {nextInfo.blockMessage}
              </p>
            ) : null}
            {active && !active.pausedAt ? (
              <button
                type="button"
                className={quietBtn}
                disabled={!canAct || confirmReset}
                onClick={() =>
                  run(() => adminPauseResumeMatchAction(tournamentId, active.id, rowVersion, true))
                }
              >
                Pause
              </button>
            ) : null}
            {active?.pausedAt ? (
              <button
                type="button"
                className={yellowBtn}
                disabled={!canAct || confirmReset}
                onClick={() =>
                  run(() => adminPauseResumeMatchAction(tournamentId, active.id, rowVersion, false))
                }
              >
                Fortsetzen
              </button>
            ) : null}
            {active && scoringEnabled ? (
              <button
                type="button"
                className={primaryBtn}
                disabled={!canAct || confirmReset}
                onClick={() => {
                  const home = Number(
                    liveHome !== "" ? liveHome : (active.liveHomeScore ?? 0),
                  );
                  const away = Number(
                    liveAway !== "" ? liveAway : (active.liveAwayScore ?? 0),
                  );
                  run(() =>
                    adminFinishLiveMatchAction(tournamentId, active.id, rowVersion, home, away),
                  );
                }}
              >
                Spiel beenden
              </button>
            ) : null}
            {active ? (
              confirmReset ? (
                <div
                  className="w-full border border-navy/25 bg-surface/60 px-3 py-3"
                  role="alertdialog"
                  aria-labelledby={`qc-reset-title-${active.id}`}
                  aria-describedby={`qc-reset-desc-${active.id}`}
                  data-quick-control-reset-confirm="true"
                >
                  <p
                    id={`qc-reset-title-${active.id}`}
                    className="text-[12px] font-semibold tracking-[0.08em] text-navy uppercase"
                  >
                    Spiel zurücksetzen?
                  </p>
                  <p
                    id={`qc-reset-desc-${active.id}`}
                    className="mt-1 text-[12px] leading-relaxed text-muted whitespace-pre-line"
                  >
                    {ADMIN_LIVE_MATCH_RESET_CONFIRM}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      className={quietBtn}
                      disabled={pending}
                      onClick={() => setConfirmReset(false)}
                    >
                      Abbrechen
                    </button>
                    <button
                      type="button"
                      className={resetBtn}
                      disabled={!canAct}
                      data-quick-control-reset-confirm-action="true"
                      onClick={() => {
                        setConfirmReset(false);
                        run(() =>
                          resetMatchResultAction(tournamentId, active.id, rowVersion),
                        );
                      }}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <ResetIcon className="h-4 w-4" />
                        Spiel zurücksetzen
                      </span>
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className={resetBtn}
                  disabled={!canAct}
                  data-quick-control-reset="true"
                  aria-label="Spiel zurücksetzen"
                  onClick={() => setConfirmReset(true)}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <ResetIcon className="h-4 w-4" />
                    Spiel zurücksetzen
                  </span>
                </button>
              )
            ) : null}
          </div>
        </div>
      ) : (
        <p className="border border-dashed border-line px-3 py-3 text-[13px] text-muted">
          Kein startbereites Spiel
        </p>
      )}

      {error ? (
        <p className="text-[12px] font-semibold text-[#9a2b2b]" role="alert">
          {error}
        </p>
      ) : null}
      {!liveControlReady ? (
        <p className="text-[12px] text-muted" role="status">
          Live-Steuerung steht nach der nächsten Systemaktualisierung zur Verfügung.
        </p>
      ) : null}
    </section>
  );
}

export function TournamentQuickControl({
  model,
  matches,
  teamMarks,
  realtimeEnabled,
  liveControlReady,
  serverNowIso,
  tournamentCompleted = false,
  enableLiveRefresh = true,
}: TournamentQuickControlProps) {
  const progress = progressFromMatchStatuses(matches);
  const paused = progress.paused;
  const open = progress.pending + progress.live;
  const locked = tournamentCompleted;

  return (
    <section
      className="grid gap-4 border border-line bg-surface/40 p-3 sm:p-4"
      data-tournament-quick-control="true"
      aria-label="Turnier-Schnellsteuerung"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-xl font-bold tracking-wide text-navy uppercase">
            Schnellsteuerung
          </h2>
          <p className="mt-1 text-[13px] text-muted">
            Fortschritt und Live-Aktionen pro Feld — dieselbe Statuslogik wie die Turniersteuerung.
          </p>
        </div>
        {enableLiveRefresh ? (
          <div className="min-w-[200px]">
            <LiveAutoRefresh
              enabled={realtimeEnabled}
              tournamentId={model.tournamentId}
              channelKey="quick-control"
            />
          </div>
        ) : null}
      </div>

      <div
        className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6"
        aria-label="Turnierübersicht"
      >
        <Metric label="Gesamt" value={progress.total} />
        <Metric label="Beendet" value={progress.completed} />
        <Metric label="Live" value={progress.live} emphasize={progress.live > 0} />
        <Metric label="Pause" value={paused} />
        <Metric label="Offen" value={model.metrics.scheduled} />
        <Metric label="Fortschritt" value={`${progress.percent} %`} emphasize />
      </div>

      <p className="text-[13px] text-ink">
        Nächster Anstoß:{" "}
        <span className="font-semibold">{model.nextKickoffClock ?? "—"}</span>
        <span className="text-muted"> · </span>
        {model.liveMatchCountLabel}
        <span className="sr-only"> · offene Kennzahl {open}</span>
      </p>

      <div className={fieldGridClass(model.fields.length)}>
        {model.fields.map((board) => (
          <QuickFieldCard
            key={board.fieldId ?? `unassigned-${board.fieldName}`}
            board={board}
            matches={matches}
            teamMarks={teamMarks}
            tournamentId={model.tournamentId}
            scoringEnabled={model.scoringEnabled}
            liveControlReady={liveControlReady}
            locked={locked}
            serverNowIso={serverNowIso}
          />
        ))}
      </div>
    </section>
  );
}

function Metric({
  label,
  value,
  emphasize = false,
}: {
  label: string;
  value: number | string;
  emphasize?: boolean;
}) {
  return (
    <div
      className={
        emphasize
          ? "border border-brand-yellow bg-[#fff8e0] px-3 py-2"
          : "border border-line bg-white px-3 py-2"
      }
    >
      <p className="text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">{label}</p>
      <p className="mt-0.5 font-display text-xl font-bold tracking-wide text-navy tabular-nums">
        {value}
      </p>
    </div>
  );
}
