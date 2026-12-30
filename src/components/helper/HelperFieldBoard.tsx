"use client";

import { HelperMatchCenter } from "@/components/helper/HelperMatchCenter";
import type { MatchCenterSnapshot } from "@/lib/live/smart-match-center";
import { Fragment, useCallback, useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LiveAutoRefresh } from "@/components/live/LiveAutoRefresh";
import { ParticipantClubLogo } from "@/components/tournaments/ParticipantClubLogo";
import {
  helperAssignKnockoutParticipantsAction,
  helperFinishMatchAction,
  helperPauseResumeAction,
  helperResetLiveMatchAction,
  helperSetLiveScoreAction,
  helperStartExtraTimeAction,
  helperStartMatchAction,
  type HelperActionResult,
} from "@/lib/db/helper-live-actions";
import { HELPER_LIVE_MATCH_RESET_CONFIRM } from "@/lib/control/live-match-reset";
import { helperAccessRemainingMs } from "@/lib/control/helper-access-lifetime";
import { MatchCountdown } from "@/components/control/MatchCountdown";
import {
  computeMatchCountdown,
  serverClockOffsetMs,
} from "@/lib/control/match-countdown";
import {
  computeExtraTimeCountdown,
  isExtraTimeOfferable,
  resolveMatchClockPeriod,
} from "@/lib/control/extra-time";
import {
  computeHelperTournamentProgress,
  type HelperTournamentProgress,
} from "@/lib/control/helper-tournament-progress";
import { HelperAccessValidity } from "@/components/helper/HelperAccessValidity";
import { HelperKnockoutPreparationPanel } from "@/components/helper/HelperKnockoutPreparationPanel";
import type { HelperKnockoutPreparation } from "@/lib/control/helper-knockout-preparation";
import { formatBerlinClock } from "@/lib/schedule/datetime";
import { matchPhaseDisplayLabel } from "@/lib/schedule/competition-phase-label";
import { formatMatchResultLabel } from "@/lib/schedule/match-result-label";
import { cn } from "@/lib/cn";
import type {
  HelperAssignableParticipant,
  HelperFieldView,
  HelperMatchView,
} from "@/lib/db/helper-field-queries";
import type { CompetitionFormat } from "@/lib/schedule/competition-config";

/**
 * Release 7.1B / 7.1.1 — touch scoring board for ONE field (Smart Live Control).
 *
 * Client component: it only calls server actions. Service role never reaches
 * the browser. Interim scores are display-only until "Spiel beenden".
 */

function subscribeOnline(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function useBrowserOnline() {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}

type LocalState = {
  rowVersion: number;
  home: number;
  away: number;
};

const touchBase =
  "inline-flex items-center justify-center font-semibold tracking-[0.06em] uppercase transition-[transform,background-color,border-color,opacity] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45";
const yellowButton = `${touchBase} min-h-16 border border-brand-yellow bg-brand-yellow px-5 text-navy hover:brightness-95`;
/** On dark live panels use light ink — never global dark helper-ink on navy. */
const quietButton = `${touchBase} min-h-16 border border-white/25 bg-white/10 px-5 text-white hover:border-white/50 hover:bg-white/15`;
const quietButtonLight = `${touchBase} min-h-16 border border-helper-line bg-helper-card px-5 text-helper-ink hover:border-helper-ink/40`;
const dangerButton = `${touchBase} min-h-16 border border-brand-yellow bg-navy px-5 text-brand-yellow hover:bg-navy-soft`;
/** Reset on dark live surface: white label + icon, visible border (Owner mobile FAIL). */
const resetButton = `${touchBase} min-h-16 border border-white/55 bg-transparent px-5 text-white hover:border-brand-yellow hover:bg-white/10 focus-visible:outline-brand-yellow`;
const resetButtonLight = `${touchBase} min-h-16 border border-helper-ink/35 bg-transparent px-5 text-helper-ink hover:border-helper-ink hover:bg-helper-ink/5`;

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

function phaseLabel(match: HelperMatchView, competitionFormat: CompetitionFormat | null) {
  return matchPhaseDisplayLabel({
    phase: match.phase,
    competitionFormat,
    roundLabel: match.roundLabel,
  });
}

function NeutralLogoPlaceholder({
  compact = false,
  onDark = false,
}: {
  compact?: boolean;
  onDark?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex items-center justify-center rounded-full border border-dashed font-semibold tracking-[0.08em] uppercase",
        compact ? "h-10 w-10 text-[9px]" : "h-14 w-14 text-[10px]",
        onDark
          ? "border-white/25 bg-white/10 text-helper-panel-muted"
          : "border-helper-line bg-helper-surface text-helper-muted",
      )}
    >
      TBD
    </span>
  );
}

function TeamBlock({
  label,
  clubName,
  logoUrl,
  align,
  compact = false,
  onDark = false,
  isPlaceholder = false,
}: {
  label: string;
  clubName: string;
  logoUrl: string | null;
  align: "start" | "end" | "center";
  compact?: boolean;
  onDark?: boolean;
  isPlaceholder?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-1 flex-col gap-2",
        align === "end" && "items-end text-right",
        align === "start" && "items-start text-left",
        align === "center" && "items-center text-center",
      )}
    >
      {isPlaceholder || !logoUrl ? (
        <NeutralLogoPlaceholder compact={compact} onDark={onDark} />
      ) : (
        <ParticipantClubLogo
          logoUrl={logoUrl}
          clubName={clubName}
          size={compact ? "md" : "lg"}
          className={cn(
            "bg-white shadow-[0_8px_24px_rgba(0,0,0,0.18)]",
            onDark ? "border border-white/15" : "border border-helper-line",
          )}
        />
      )}
      <p
        className={cn(
          // Prefer wrap at spaces; avoid mid-word hyphenation / logo overlap.
          "w-full min-w-0 max-w-full text-balance hyphens-none break-normal [overflow-wrap:anywhere] font-semibold leading-snug",
          // Always helper ink tokens — never global text-ink (dark-on-dark risk).
          onDark ? "text-helper-panel-ink" : "text-helper-ink",
          isPlaceholder && "italic opacity-90",
          compact ? "text-[13px]" : "text-[15px] sm:text-base",
        )}
      >
        {label}
      </p>
    </div>
  );
}

function ScoreControls({
  match,
  home,
  away,
  disabled,
  onChange,
}: {
  match: HelperMatchView;
  home: number;
  away: number;
  disabled: boolean;
  onChange: (home: number, away: number, goalSide?: "home" | "away") => void;
}) {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-3 sm:gap-5">
      <div className="flex flex-col items-center gap-3">
        <p className="font-display text-6xl font-bold tabular-nums text-helper-panel-ink sm:text-7xl" aria-label={`Heim: ${home}`}>
          {home}
        </p>
        <div className="flex w-full max-w-[9.5rem] gap-2">
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange(home + 1, away, "home")}
            className={cn(yellowButton, "min-h-20 flex-1 text-3xl")}
            aria-label={`${match.homeLabel}: Tor +1`}
          >
            +1
          </button>
          <button
            type="button"
            disabled={disabled || home <= 0}
            onClick={() => onChange(home - 1, away)}
            className={cn(quietButton, "min-h-20 w-16 text-2xl")}
            aria-label={`${match.homeLabel}: Tor −1`}
          >
            −1
          </button>
        </div>
      </div>
      <p className="pb-14 font-display text-4xl font-bold text-helper-panel-muted">:</p>
      <div className="flex flex-col items-center gap-3">
        <p className="font-display text-6xl font-bold tabular-nums text-helper-panel-ink sm:text-7xl" aria-label={`Gast: ${away}`}>
          {away}
        </p>
        <div className="flex w-full max-w-[9.5rem] gap-2">
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange(home, away + 1, "away")}
            className={cn(yellowButton, "min-h-20 flex-1 text-3xl")}
            aria-label={`${match.awayLabel}: Tor +1`}
          >
            +1
          </button>
          <button
            type="button"
            disabled={disabled || away <= 0}
            onClick={() => onChange(home, away - 1)}
            className={cn(quietButton, "min-h-20 w-16 text-2xl")}
            aria-label={`${match.awayLabel}: Tor −1`}
          >
            −1
          </button>
        </div>
      </div>
    </div>
  );
}

function participantKey(kind: "application" | "external", id: string | null): string {
  return id ? `${kind}:${id}` : "";
}

function currentSideKey(applicationId: string | null, externalTeamId: string | null): string {
  if (applicationId) return participantKey("application", applicationId);
  if (externalTeamId) return participantKey("external", externalTeamId);
  return "";
}

function idsFromParticipantKey(value: string): {
  applicationId: string | null;
  externalTeamId: string | null;
} {
  if (value.startsWith("application:")) {
    return { applicationId: value.slice("application:".length), externalTeamId: null };
  }
  if (value.startsWith("external:")) {
    return { applicationId: null, externalTeamId: value.slice("external:".length) };
  }
  return { applicationId: null, externalTeamId: null };
}

function MatchPanel({
  match,
  scoringEnabled,
  extraTimeMinutes,
  competitionFormat,
  online,
  canStart,
  serverNowIso,
  accessExpired,
  emphasis,
  assignableParticipants,
  knockoutAssignEnabled,
  onMutated,
}: {
  match: HelperMatchView;
  scoringEnabled: boolean;
  /** Tournament extra-time config; null = no extra time offered. */
  extraTimeMinutes: number | null;
  competitionFormat: CompetitionFormat | null;
  online: boolean;
  canStart: boolean;
  serverNowIso: string;
  accessExpired: boolean;
  emphasis: "live" | "next" | "queue";
  assignableParticipants: HelperAssignableParticipant[];
  knockoutAssignEnabled: boolean;
  onMutated: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [local, setLocal] = useState<LocalState | null>(null);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmExtraTime, setConfirmExtraTime] = useState(false);
  const [penHome, setPenHome] = useState(match.liveHomePenalties ?? 0);
  const [penAway, setPenAway] = useState(match.liveAwayPenalties ?? 0);
  const [clockNowMs, setClockNowMs] = useState(() => Date.parse(serverNowIso));

  useEffect(() => {
    const offset = serverClockOffsetMs(serverNowIso, Date.now());
    const tick = () => setClockNowMs(Date.now() + offset);
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [serverNowIso, match.actualStartedAt, match.pausedAt, match.pauseTotalSeconds]);

  const current: LocalState =
    local && local.rowVersion >= match.rowVersion
      ? local
      : {
          rowVersion: match.rowVersion,
          home: match.liveHomeScore ?? 0,
          away: match.liveAwayScore ?? 0,
        };

  const paused = match.pausedAt != null;
  const isLive = match.status === "live";
  const regulationExpired =
    isLive &&
    match.actualStartedAt != null &&
    computeMatchCountdown(
      {
        actualStartedAt: match.actualStartedAt,
        durationMinutes: match.durationMinutes,
        pauseTotalSeconds: match.pauseTotalSeconds,
        pausedAt: match.pausedAt,
      },
      clockNowMs,
    ).isOvertime;
  const extraTimeCountdown = isLive
    ? computeExtraTimeCountdown(
        {
          extraTimeStartedAt: match.extraTimeStartedAt,
          extraTimeMinutes: match.extraTimeMinutes,
          extraTimePauseBaseSeconds: match.extraTimePauseBaseSeconds,
          pauseTotalSeconds: match.pauseTotalSeconds,
          pausedAt: match.pausedAt,
        },
        clockNowMs,
      )
    : null;
  const clockPeriod = resolveMatchClockPeriod({
    regulationExpired,
    extraTime: extraTimeCountdown,
  });
  const extraTimeRunning = clockPeriod === "extra-time";
  const decisionPending =
    clockPeriod === "regulation-expired" || clockPeriod === "extra-time-expired";
  const canStartExtraTime = isExtraTimeOfferable({
    status: match.status,
    phase: match.phase,
    scoringEnabled,
    tournamentExtraTimeMinutes: extraTimeMinutes,
    regulationExpired,
    extraTimeStartedAt: match.extraTimeStartedAt,
    liveHomeScore: current.home,
    liveAwayScore: current.away,
  });
  const needsPenalties =
    match.phase === "knockout" && current.home === current.away;
  // KO draw: finish only with explicit unequal penalty scores, and never while
  // the extra-time period is still running (penalties come after it).
  // When formal ET is configured and still offerable, finish/penalties wait
  // until ET is started (and later expired) — never skip straight to shootout.
  const finishBlockedByKoDraw =
    scoringEnabled &&
    needsPenalties &&
    (penHome === penAway || extraTimeRunning || canStartExtraTime);
  const showPenaltyEntry =
    isLive &&
    scoringEnabled &&
    needsPenalties &&
    !extraTimeRunning &&
    !canStartExtraTime;
  const pauseAllowed =
    isLive && (clockPeriod === "regulation" || clockPeriod === "extra-time");
  const disabled = pending || !online || accessExpired;
  const clock = formatBerlinClock(match.scheduledAt);
  const started = formatBerlinClock(match.actualStartedAt);

  const run = useCallback(
    (
      task: () => Promise<HelperActionResult>,
      apply?: (result: HelperActionResult) => void,
    ) => {
      setError(null);
      startTransition(async () => {
        const result = await task();
        if (result.error) {
          setError(result.error);
          setLocal(null);
          onMutated();
          return;
        }
        apply?.(result);
        onMutated();
      });
    },
    [onMutated],
  );

  const setScore = (home: number, away: number, goalSide?: "home" | "away") => {
    run(
      () => helperSetLiveScoreAction(match.id, current.rowVersion, home, away, null, null, goalSide ?? null),
      (result) =>
        setLocal({
          rowVersion: result.rowVersion ?? current.rowVersion + 1,
          home,
          away,
        }),
    );
  };

  const finish = () => {
    run(async () => {
      let version = current.rowVersion;
      if (needsPenalties && scoringEnabled) {
        const saved = await helperSetLiveScoreAction(
          match.id,
          version,
          current.home,
          current.away,
          penHome,
          penAway,
        );
        if (saved.error) return saved;
        version = saved.rowVersion ?? version + 1;
        return helperFinishMatchAction(match.id, version, {
          decidedBy: "penalties",
          homePenalties: penHome,
          awayPenalties: penAway,
        });
      }
      return helperFinishMatchAction(match.id, version);
    });
    setConfirmFinish(false);
  };

  const canAssignKnockout =
    knockoutAssignEnabled &&
    match.phase === "knockout" &&
    match.status === "scheduled" &&
    assignableParticipants.length > 0;
  const teamsReady = !match.homeIsPlaceholder && !match.awayIsPlaceholder;
  const startAllowed = canStart && teamsReady;

  const assignKnockout = (homeKey: string, awayKey: string) => {
    const home = idsFromParticipantKey(homeKey);
    const away = idsFromParticipantKey(awayKey);
    run(() =>
      helperAssignKnockoutParticipantsAction({
        matchId: match.id,
        expectedRowVersion: current.rowVersion,
        homeApplicationId: home.applicationId,
        homeExternalTeamId: home.externalTeamId,
        awayApplicationId: away.applicationId,
        awayExternalTeamId: away.externalTeamId,
      }),
    );
  };

  const startExtraTime = () => {
    setConfirmExtraTime(false);
    setPenHome(0);
    setPenAway(0);
    run(() => helperStartExtraTimeAction(match.id, current.rowVersion));
  };

  const resetLive = () => {
    setConfirmReset(false);
    setConfirmFinish(false);
    setConfirmExtraTime(false);
    run(
      () => helperResetLiveMatchAction(match.id, current.rowVersion),
      (result) =>
        setLocal({
          rowVersion: result.rowVersion ?? current.rowVersion + 1,
          home: 0,
          away: 0,
        }),
    );
  };

  return (
    <section
      className={cn(
        "overflow-hidden rounded-[1.35rem] border shadow-[0_18px_48px_rgba(7,11,18,0.14)]",
        isLive || emphasis === "live"
          ? "border-brand-yellow/70 bg-helper-panel"
          : "border-helper-line bg-helper-card",
      )}
      data-helper-match={match.id}
      data-helper-status={match.status}
    >
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5",
          isLive || emphasis === "live"
            ? "bg-black/25 text-helper-panel-muted"
            : "bg-helper-surface/80 text-helper-muted",
        )}
      >
        <span className="text-[12px] font-semibold tracking-[0.1em] uppercase">
          {phaseLabel(match, competitionFormat)}
          {clock ? ` · Anstoß ${clock}` : ""}
          {` · ${match.durationMinutes} Min`}
        </span>
        {isLive ? (
          <span className="inline-flex h-8 items-center rounded-full border border-brand-yellow bg-brand-yellow px-3 text-[12px] font-semibold tracking-[0.1em] text-navy uppercase">
            {extraTimeRunning
              ? paused
                ? "Verlängerung · pausiert"
                : "Verlängerung"
              : decisionPending
                ? !scoringEnabled && match.phase === "group" && !paused ? "Spielzeit abgelaufen" : "Entscheidung ausstehend"
                : paused
                  ? "Pausiert"
                  : "Läuft"}
            {clockPeriod === "regulation" && started ? ` · seit ${started}` : ""}
          </span>
        ) : match.status === "scheduled" && !canStart ? (
          <span className="inline-flex h-8 items-center rounded-full border border-helper-line bg-helper-card px-3 text-[11px] font-semibold tracking-[0.08em] text-helper-muted uppercase">
            Warte auf Spielende
          </span>
        ) : null}
      </div>

      <div className={cn("flex flex-col gap-5 p-4 sm:p-6", (isLive || emphasis === "live") && "text-helper-panel-ink")}>
        <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-3">
          <TeamBlock
            label={match.homeLabel}
            clubName={match.homeClubName}
            logoUrl={match.homeLogoUrl}
            align="center"
            onDark={isLive || emphasis === "live"}
            isPlaceholder={match.homeIsPlaceholder}
          />
          <div className="pt-3 text-center">
            <p className={cn("font-display text-xl font-bold", isLive || emphasis === "live" ? "text-helper-panel-muted" : "text-helper-muted")}>
              vs
            </p>
          </div>
          <TeamBlock
            label={match.awayLabel}
            clubName={match.awayClubName}
            logoUrl={match.awayLogoUrl}
            align="center"
            onDark={isLive || emphasis === "live"}
            isPlaceholder={match.awayIsPlaceholder}
          />
        </div>
        {canAssignKnockout ? (
          <div
            className="grid gap-3 rounded-xl border border-helper-line bg-helper-surface/70 p-3"
            data-helper-ko-assign={match.id}
          >
            <p className="text-[12px] font-semibold tracking-[0.08em] text-helper-muted uppercase">
              K.-o.-Mannschaften zuordnen
            </p>
            <label className="grid gap-1 text-[13px] text-helper-ink">
              Heim
              <select
                className="min-h-12 rounded-xl border border-helper-line bg-helper-card px-3 text-[15px]"
                disabled={disabled}
                value={currentSideKey(match.homeApplicationId, match.homeExternalTeamId)}
                onChange={(event) =>
                  assignKnockout(
                    event.target.value,
                    currentSideKey(match.awayApplicationId, match.awayExternalTeamId),
                  )
                }
              >
                <option value="">Bitte wählen</option>
                {assignableParticipants.map((participant) => (
                  <option
                    key={`home-${participant.kind}-${participant.id}`}
                    value={participantKey(participant.kind, participant.id)}
                  >
                    {participant.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-[13px] text-helper-ink">
              Gast
              <select
                className="min-h-12 rounded-xl border border-helper-line bg-helper-card px-3 text-[15px]"
                disabled={disabled}
                value={currentSideKey(match.awayApplicationId, match.awayExternalTeamId)}
                onChange={(event) =>
                  assignKnockout(
                    currentSideKey(match.homeApplicationId, match.homeExternalTeamId),
                    event.target.value,
                  )
                }
              >
                <option value="">Bitte wählen</option>
                {assignableParticipants.map((participant) => (
                  <option
                    key={`away-${participant.kind}-${participant.id}`}
                    value={participantKey(participant.kind, participant.id)}
                  >
                    {participant.label}
                  </option>
                ))}
              </select>
            </label>
            <p className="text-[12px] text-helper-muted">
              Spielzeit und Spielfeld bleiben unverändert.
            </p>
          </div>
        ) : null}

        {accessExpired ? (
          <p
            role="status"
            className="rounded-xl border border-helper-danger-border bg-helper-danger-bg px-4 py-3 text-center text-[14px] font-semibold text-helper-danger-ink"
            data-helper-access-locked="true"
          >
            Zugang abgelaufen — Steuerung gesperrt. Spielstand und Uhr bleiben unverändert.
          </p>
        ) : null}

        {isLive && extraTimeCountdown && match.extraTimeStartedAt ? (
          <MatchCountdown
            variant="helper"
            period="extra-time"
            actualStartedAt={match.extraTimeStartedAt}
            durationMinutes={match.extraTimeMinutes ?? 0}
            pauseTotalSeconds={Math.max(
              0,
              match.pauseTotalSeconds - (match.extraTimePauseBaseSeconds ?? 0),
            )}
            pausedAt={match.pausedAt}
            serverNowIso={serverNowIso}
          />
        ) : isLive && match.actualStartedAt ? (
          <MatchCountdown
            variant="helper"
            actualStartedAt={match.actualStartedAt}
            durationMinutes={match.durationMinutes}
            pauseTotalSeconds={match.pauseTotalSeconds}
            pausedAt={match.pausedAt}
            serverNowIso={serverNowIso}
          />
        ) : null}

        {isLive && scoringEnabled ? (
          <>
            <ScoreControls
              match={match}
              home={current.home}
              away={current.away}
              disabled={disabled}
              onChange={setScore}
            />
            <p className="text-center text-[13px] text-helper-panel-muted">
              Zwischenstand – wird erst mit „Spiel beenden“ offiziell gewertet.
            </p>
          </>
        ) : null}

        {!scoringEnabled ? (
          <p
            className={cn(
              "rounded-xl border border-brand-yellow/40 bg-brand-yellow/10 px-4 py-3 text-center text-[14px] font-semibold",
              isLive || emphasis === "live" ? "text-brand-yellow" : "text-helper-ink",
            )}
          >
            Bambini-Modus: nur Status und Zeit, kein Ergebnis.
          </p>
        ) : null}

        {isLive && decisionPending ? (
          <div
            className="rounded-xl border border-brand-yellow/50 bg-brand-yellow/10 px-4 py-3 text-center"
            data-helper-decision-panel="true"
            data-helper-decision-period={clockPeriod}
          >
            <p className="text-[14px] font-semibold text-brand-yellow">
              {!scoringEnabled && match.phase === "group" && !paused
                ? "Spielzeit abgelaufen – wird automatisch beendet"
                : clockPeriod === "extra-time-expired"
                ? "Verlängerung abgelaufen – Entscheidung ausstehend"
                : "Reguläre Spielzeit abgelaufen – Entscheidung ausstehend"}
            </p>
            <p className="mt-1 text-[12px] text-helper-panel-muted">
              {!scoringEnabled && match.phase === "group" && !paused
                ? "Das nächste Spiel wird erst durch einen Startknopf gestartet. Bei Bedarf kannst du dieses Spiel auch manuell beenden."
                : clockPeriod === "extra-time-expired"
                ? "Bei weiterem Unentschieden Elfmeterschießen eintragen und Spiel beenden. Kein automatisches Spielende, kein automatischer Start des nächsten Spiels."
                : canStartExtraTime
                  ? "Zuerst Verlängerung ausdrücklich starten. Elfmeterschießen erst danach bei weiterem Unentschieden. Kein automatisches Spielende."
                  : "Kein automatisches Spielende, keine automatische Verlängerung, kein automatischer Start des nächsten Spiels."}
            </p>
            {canStartExtraTime && extraTimeMinutes != null ? (
              <div
                className="mt-3 flex flex-col gap-2 sm:flex-row"
                data-helper-extra-time="offer"
              >
                {confirmExtraTime ? (
                  <>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={startExtraTime}
                      className={cn(yellowButton, "min-h-16 w-full flex-1")}
                      data-helper-extra-time-confirm="true"
                    >
                      Ja, Verlängerung starten ({extraTimeMinutes} Min)
                    </button>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => setConfirmExtraTime(false)}
                      className={cn(quietButton, "min-h-16 w-full sm:w-auto")}
                    >
                      Abbrechen
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={disabled || confirmFinish || confirmReset}
                    onClick={() => setConfirmExtraTime(true)}
                    className={cn(yellowButton, "min-h-16 w-full flex-1")}
                    data-helper-extra-time-start="true"
                  >
                    Verlängerung starten ({extraTimeMinutes} Min)
                  </button>
                )}
              </div>
            ) : null}
          </div>
        ) : null}

        {showPenaltyEntry ? (
          <div
            className="flex flex-col gap-3 rounded-xl border border-white/15 bg-black/20 p-4"
            data-helper-penalties="true"
          >
            <p className="text-[13px] font-semibold text-helper-panel-ink">
              Unentschieden im K.-o.-Spiel – Elfmeterschießen eintragen
              {decisionPending ? " (Sieger erforderlich)" : ""}
            </p>
            <div className="flex items-center justify-center gap-6">
              <PenaltyCounter
                label={`${match.homeLabel} (n. E.)`}
                value={penHome}
                disabled={disabled}
                onChange={setPenHome}
              />
              <PenaltyCounter
                label={`${match.awayLabel} (n. E.)`}
                value={penAway}
                disabled={disabled}
                onChange={setPenAway}
              />
            </div>
            <button type="button" disabled={disabled || !decisionPending || confirmFinish || confirmReset}
              className={cn(quietButton, "min-h-12 w-full")}
              onClick={() => run(
                () => helperSetLiveScoreAction(match.id, current.rowVersion, current.home, current.away, penHome, penAway),
                (result) => setLocal({ rowVersion: result.rowVersion ?? current.rowVersion + 1, home: current.home, away: current.away }),
              )}>
              Elfmeter-Zwischenstand veröffentlichen
            </button>
            {finishBlockedByKoDraw ? (
              <p className="text-center text-[12px] text-helper-panel-muted">
                Bitte ungleiches Elfmeterschießen-Ergebnis eintragen, bevor das Spiel
                offiziell beendet wird.
              </p>
            ) : null}
          </div>
        ) : null}

        {match.status === "scheduled" && !teamsReady ? (
          <p className="text-center text-[13px] text-helper-muted">
            Beide Mannschaften müssen vor dem Start zugeordnet sein.
          </p>
        ) : null}

        {error ? (
          <p
            role="alert"
            className="rounded-xl border border-helper-danger-border bg-helper-danger-bg px-4 py-3 text-[14px] font-semibold text-helper-danger-ink"
          >
            {error}
          </p>
        ) : null}

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          {match.status === "scheduled" ? (
            <button
              type="button"
              disabled={disabled || !startAllowed}
              onClick={() =>
                run(() => helperStartMatchAction(match.id, current.rowVersion))
              }
              className={cn(yellowButton, "min-h-20 w-full flex-1 text-lg")}
            >
              Spiel starten
            </button>
          ) : null}

          {isLive ? (
            <>
              {pauseAllowed ? (
                <button
                  type="button"
                  disabled={disabled || confirmReset || confirmFinish}
                  onClick={() =>
                    run(() =>
                      helperPauseResumeAction(match.id, current.rowVersion, !paused),
                    )
                  }
                  className={cn(quietButton, "min-h-16 w-full flex-1")}
                  data-helper-pause="true"
                >
                  {paused ? "Fortsetzen" : "Pause"}
                </button>
              ) : null}
              {confirmFinish ? (
                <>
                  <button
                    type="button"
                    disabled={disabled || finishBlockedByKoDraw}
                    onClick={finish}
                    className={cn(dangerButton, "min-h-16 w-full flex-1")}
                  >
                    Ja, Spiel beenden
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => setConfirmFinish(false)}
                    className={cn(quietButton, "min-h-16 w-full sm:w-auto")}
                  >
                    Abbrechen
                  </button>
                </>
              ) : confirmReset ? null : (
                <button
                  type="button"
                  disabled={disabled || finishBlockedByKoDraw}
                  onClick={() => {
                    setConfirmReset(false);
                    setConfirmFinish(true);
                  }}
                  className={cn(dangerButton, "min-h-16 w-full flex-1 ring-2 ring-brand-yellow/40")}
                >
                  Spiel beenden
                </button>
              )}
              {confirmReset ? (
                <div
                  className="flex w-full flex-col gap-3 rounded-xl border border-helper-line bg-helper-card p-4 text-helper-ink"
                  role="alertdialog"
                  aria-labelledby={`helper-reset-title-${match.id}`}
                  aria-describedby={`helper-reset-desc-${match.id}`}
                  data-helper-reset-confirm="true"
                >
                  <p
                    id={`helper-reset-title-${match.id}`}
                    className="text-[15px] font-semibold tracking-wide uppercase"
                  >
                    Spiel zurücksetzen?
                  </p>
                  <p
                    id={`helper-reset-desc-${match.id}`}
                    className="text-[14px] leading-relaxed whitespace-pre-line"
                  >
                    {HELPER_LIVE_MATCH_RESET_CONFIRM}
                  </p>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => setConfirmReset(false)}
                      className={cn(quietButtonLight, "min-h-16 w-full flex-1")}
                    >
                      Abbrechen
                    </button>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={resetLive}
                      className={cn(resetButtonLight, "min-h-16 w-full flex-1 gap-2")}
                      data-helper-reset-confirm-action="true"
                    >
                      <ResetIcon className="h-5 w-5 shrink-0" />
                      Spiel zurücksetzen
                    </button>
                  </div>
                </div>
              ) : confirmFinish ? null : (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    setConfirmFinish(false);
                    setConfirmReset(true);
                  }}
                  className={cn(resetButton, "min-h-16 w-full flex-1 gap-2")}
                  data-helper-reset="true"
                  aria-label="Spiel zurücksetzen"
                >
                  <ResetIcon className="h-5 w-5 shrink-0" aria-hidden />
                  Spiel zurücksetzen
                </button>
              )}
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function PenaltyCounter({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  disabled: boolean;
  onChange: (next: number) => void;
}) {
  return (
    <div className="flex flex-col items-center gap-2">
      <p className="max-w-[9rem] text-center text-[12px] font-semibold text-helper-panel-ink">
        {label}
      </p>
      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={disabled || value <= 0}
          onClick={() => onChange(value - 1)}
          className={cn(quietButton, "h-14 min-h-14 w-14 min-w-14 px-0 text-2xl")}
          aria-label={`${label} −1`}
        >
          −
        </button>
        <span className="min-w-10 text-center font-display text-4xl font-bold tabular-nums text-helper-panel-ink">
          {value}
        </span>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(value + 1)}
          className={cn(yellowButton, "h-14 min-h-14 w-14 min-w-14 px-0 text-2xl")}
          aria-label={`${label} +1`}
        >
          +
        </button>
      </div>
    </div>
  );
}

function officialLabel(match: HelperMatchView) {
  return formatMatchResultLabel(
    {
      homeScore: match.officialHomeScore,
      awayScore: match.officialAwayScore,
      decidedBy: match.decidedBy,
      homePenalties: match.homePenalties,
      awayPenalties: match.awayPenalties,
    },
    "–",
  );
}

function UpcomingRow({ match }: { match: HelperMatchView }) {
  return (
    <li className="flex items-start gap-3 rounded-xl border border-helper-line bg-helper-card px-3 py-3">
      <span className="w-[4.25rem] shrink-0 whitespace-nowrap text-[12px] font-semibold tabular-nums text-helper-muted">
        {formatBerlinClock(match.scheduledAt) ?? "–"}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        {match.roundLabel ? (
          <span className="text-[10px] font-semibold tracking-[0.1em] text-helper-muted uppercase">
            {match.roundLabel}
          </span>
        ) : null}
        {/* Logo above name — prevents logo/text overlap with long team names. */}
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-x-2 gap-y-1">
          <div className="flex min-w-0 flex-col items-center gap-1 justify-self-stretch text-center">
            {match.homeIsPlaceholder || !match.homeLogoUrl ? (
              <NeutralLogoPlaceholder compact />
            ) : (
              <ParticipantClubLogo
                logoUrl={match.homeLogoUrl}
                clubName={match.homeClubName}
                size="sm"
                className="h-8 w-8 shrink-0 border border-helper-line bg-white"
              />
            )}
            <span
              className={cn(
                "w-full min-w-0 text-[12px] font-semibold leading-snug hyphens-none break-normal [overflow-wrap:anywhere] text-helper-ink",
                match.homeIsPlaceholder && "italic",
              )}
            >
              {match.homeLabel}
            </span>
          </div>
          <span className="self-center shrink-0 text-[11px] font-semibold tracking-[0.08em] text-helper-muted uppercase">
            VS
          </span>
          <div className="flex min-w-0 flex-col items-center gap-1 justify-self-stretch text-center">
            {match.awayIsPlaceholder || !match.awayLogoUrl ? (
              <NeutralLogoPlaceholder compact />
            ) : (
              <ParticipantClubLogo
                logoUrl={match.awayLogoUrl}
                clubName={match.awayClubName}
                size="sm"
                className="h-8 w-8 shrink-0 border border-helper-line bg-white"
              />
            )}
            <span
              className={cn(
                "w-full min-w-0 text-[12px] font-semibold leading-snug hyphens-none break-normal [overflow-wrap:anywhere] text-helper-ink",
                match.awayIsPlaceholder && "italic",
              )}
            >
              {match.awayLabel}
            </span>
          </div>
        </div>
      </div>
    </li>
  );
}

const TOURNAMENT_PROGRESS_SEGMENTS = [
  { key: "completed", label: "Beendet", swatch: "bg-brand-yellow" },
  { key: "live", label: "Live", swatch: "bg-emerald-400" },
  { key: "paused", label: "Pause", swatch: "bg-sky-300" },
  { key: "decision", label: "Entscheidung", swatch: "bg-orange-400" },
] as const;

function TournamentProgressStrip({ progress }: { progress: HelperTournamentProgress }) {
  const share = (count: number) => (progress.total === 0 ? 0 : (count / progress.total) * 100);
  return (
    <div
      className="border-b border-white/10 px-4 py-3 sm:px-5"
      data-helper-tournament-progress="true"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[11px] font-semibold tracking-[0.12em] text-helper-panel-muted uppercase">
          Gesamtturnier
        </p>
        <p className="text-[12px] tabular-nums text-helper-panel-ink">
          {progress.completed}/{progress.total} beendet ·{" "}
          <span className="font-display text-[15px] font-bold text-white">
            {progress.percent}&nbsp;%
          </span>
        </p>
      </div>
      <div
        className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-white/10"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress.percent}
        aria-label={`Gesamtturnier ${progress.percent} Prozent beendet`}
      >
        {TOURNAMENT_PROGRESS_SEGMENTS.map((segment) => (
          <span
            key={segment.key}
            className={cn("h-full", segment.swatch)}
            style={{ width: `${share(progress[segment.key])}%` }}
          />
        ))}
      </div>
      <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-helper-panel-muted min-[400px]:grid-cols-3 sm:flex sm:flex-wrap sm:gap-x-5">
        <li className="tabular-nums" data-helper-progress-count="total">
          Gesamt <span className="font-semibold text-helper-panel-ink">{progress.total}</span>
        </li>
        {TOURNAMENT_PROGRESS_SEGMENTS.map((segment) => (
          <li
            key={segment.key}
            className="flex items-center gap-1.5 tabular-nums"
            data-helper-progress-count={segment.key}
          >
            <span aria-hidden="true" className={cn("h-2 w-2 shrink-0 rounded-full", segment.swatch)} />
            {segment.label}{" "}
            <span className="font-semibold text-helper-panel-ink">{progress[segment.key]}</span>
          </li>
        ))}
        <li className="flex items-center gap-1.5 tabular-nums" data-helper-progress-count="open">
          <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-white/20" />
          Offen <span className="font-semibold text-helper-panel-ink">{progress.open}</span>
        </li>
      </ul>
    </div>
  );
}

export function HelperFieldBoard({
  view,
  /** overview-card: hide central validity/tournament chrome (shown once on overview). */
  chrome = "standalone",
  knockoutAssignEnabled = false,
  knockoutPreparation = null,
  knockoutPreviewReadOnly = false,
  matchCenter = null,
}: {
  view: HelperFieldView;
  chrome?: "standalone" | "overview-card";
  knockoutAssignEnabled?: boolean;
  knockoutPreparation?: HelperKnockoutPreparation | null;
  knockoutPreviewReadOnly?: boolean;
  matchCenter?: MatchCenterSnapshot | null;
}) {
  const isOverviewCard = chrome === "overview-card";
  const router = useRouter();
  const online = useBrowserOnline();
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    const first = window.setTimeout(() => setNow(new Date()), 0);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(first);
    };
  }, []);

  const refresh = useCallback(() => router.refresh(), [router]);

  useEffect(() => {
    // Overview keeps a single shared LiveAutoRefresh; avoid N× router.refresh storms.
    if (isOverviewCard) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        router.refresh();
      }
    }, 30_000);
    return () => window.clearInterval(id);
  }, [isOverviewCard, router]);

  const [showAllFurther, setShowAllFurther] = useState(false);
  // Server-anchored clock for progress classification (00:00 → decision).
  // Local tick only; data still arrives via the existing refresh cadence.
  const [progressNowMs, setProgressNowMs] = useState(() => Date.parse(view.serverNowIso));

  useEffect(() => {
    const offset = serverClockOffsetMs(view.serverNowIso, Date.now());
    const tick = () => setProgressNowMs(Date.now() + offset);
    const first = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 15_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [view.serverNowIso]);

  const tournamentProgress = computeHelperTournamentProgress(
    view.tournamentMatches,
    progressNowMs,
  );

  const live = view.matches.filter((match) => match.status === "live");
  // view.matches already sorted via compareMatchesForScheduleOrder (liga before KO).
  const scheduled = view.matches.filter((match) => match.status === "scheduled");
  const completedAll = view.matches.filter((match) => match.status === "completed");
  const lastCompleted = completedAll.length > 0 ? completedAll[completedAll.length - 1]! : null;
  const nextScheduled = scheduled[0] ?? null;
  const laterScheduled = scheduled.slice(1);
  const previewFurther = laterScheduled.slice(0, 4);
  const furtherVisible = showAllFurther ? laterScheduled : previewFurther;
  const furtherHiddenCount = Math.max(0, laterScheduled.length - previewFurther.length);
  const accessExpired =
    helperAccessRemainingMs(view.accessExpiresAt, Date.parse(view.serverNowIso)) <= 0;

  const totalMatches = view.matches.length;
  const completedCount = completedAll.length;
  const liveCount = live.length;
  const openCount = scheduled.length;
  const fieldProgress = totalMatches > 0 ? completedCount / totalMatches : 0;
  const nextKickoff = nextScheduled?.scheduledAt
    ? formatBerlinClock(nextScheduled.scheduledAt)
    : null;

  const liveAndNext = (
    <>
      {live.length > 0 ? (
        <div className="flex flex-col gap-3">
          <h2 className="font-display text-xl font-bold tracking-wide text-helper-heading uppercase">
            Aktuelles Spiel
          </h2>
          {live.map((match) => (
            <Fragment key={match.id}>
            <MatchPanel
              key={match.id}
              match={match}
              scoringEnabled={view.scoringEnabled}
              extraTimeMinutes={view.extraTimeMinutes}
              competitionFormat={view.competitionFormat}
              online={online}
              canStart={false}
              serverNowIso={view.serverNowIso}
              accessExpired={accessExpired}
              emphasis="live"
              assignableParticipants={view.assignableParticipants}
              knockoutAssignEnabled={knockoutAssignEnabled}
              onMutated={refresh}
            />
            {matchCenter && view.scoringEnabled && <HelperMatchCenter key={match.id+"-scenes"} initial={matchCenter} matchId={match.id} startedAt={match.actualStartedAt} home={match.homeLabel} away={match.awayLabel} disabled={!online || accessExpired || knockoutPreviewReadOnly} paused={!!match.pausedAt} />}
            </Fragment>
          ))}
        </div>
      ) : null}

      {live.length===0 && matchCenter && view.scoringEnabled && <HelperMatchCenter initial={matchCenter} matchId={null} home="" away="" disabled={!online || accessExpired || knockoutPreviewReadOnly} />}
      {nextScheduled ? (
        <div className="flex flex-col gap-3">
          <h2 className="font-display text-xl font-bold tracking-wide text-helper-heading uppercase">
            {live.length > 0 ? "Als Nächstes" : "Nächstes Spiel"}
          </h2>
          <MatchPanel
            key={nextScheduled.id}
            match={nextScheduled}
            scoringEnabled={view.scoringEnabled}
            extraTimeMinutes={view.extraTimeMinutes}
            competitionFormat={view.competitionFormat}
            online={online}
            canStart={live.length === 0}
            serverNowIso={view.serverNowIso}
            accessExpired={accessExpired}
            emphasis="next"
            assignableParticipants={view.assignableParticipants}
            knockoutAssignEnabled={knockoutAssignEnabled}
            onMutated={refresh}
          />
          {live.length > 0 ? (
            <p className="text-[13px] text-helper-muted">
              Das nächste Spiel kann gestartet werden, sobald das aktuelle beendet ist.
            </p>
          ) : null}
        </div>
      ) : null}

      {live.length === 0 && !nextScheduled ? (
        <p className="rounded-[1.1rem] border border-dashed border-helper-line bg-helper-card px-4 py-8 text-center text-[15px] text-helper-muted">
          Keine offenen Spiele auf diesem Feld.
        </p>
      ) : null}
    </>
  );

  const furtherList = (
    <>
      <ul className={cn("grid gap-2", isOverviewCard && "mt-3")}>
        {furtherVisible.map((match) =>
          match.phase === "knockout" &&
          match.status === "scheduled" &&
          (knockoutAssignEnabled || match.homeIsPlaceholder || match.awayIsPlaceholder) ? (
            <li key={match.id} className="list-none">
              <MatchPanel
                match={match}
                scoringEnabled={view.scoringEnabled}
                extraTimeMinutes={view.extraTimeMinutes}
                competitionFormat={view.competitionFormat}
                online={online}
                canStart={false}
                serverNowIso={view.serverNowIso}
                accessExpired={accessExpired}
                emphasis="queue"
                assignableParticipants={view.assignableParticipants}
                knockoutAssignEnabled={knockoutAssignEnabled}
                onMutated={refresh}
              />
            </li>
          ) : (
            <UpcomingRow key={match.id} match={match} />
          ),
        )}
      </ul>
      {furtherHiddenCount > 0 || showAllFurther ? (
        <button
          type="button"
          className="relative z-10 mt-3 mb-1 min-h-11 w-full rounded-xl border border-helper-line bg-helper-card px-3 text-[13px] font-semibold text-helper-ink"
          onClick={() => setShowAllFurther((open) => !open)}
          data-helper-further-toggle={showAllFurther ? "collapse" : "expand"}
        >
          {showAllFurther
            ? "Weniger anzeigen"
            : `Alle weiteren Spiele anzeigen (${furtherHiddenCount})`}
        </button>
      ) : null}
    </>
  );

  const furtherAndLast = (
    <>
      {laterScheduled.length > 0 ? (
        isOverviewCard ? (
          <details
            className="rounded-[1.25rem] border border-helper-line bg-helper-surface/70 p-3 open:pb-4"
            data-helper-further-matches="true"
          >
            <summary className="cursor-pointer list-none text-[10px] font-semibold tracking-[0.14em] text-helper-muted uppercase [&::-webkit-details-marker]:hidden">
              <span className="inline-flex w-full items-center justify-between gap-2">
                <span>Weitere Spiele · {laterScheduled.length}</span>
                <span className="text-[11px] font-semibold tracking-normal text-helper-accent normal-case">
                  Ein-/ausklappen
                </span>
              </span>
            </summary>
            {furtherList}
          </details>
        ) : (
          <section
            className="rounded-[1.25rem] border border-helper-line bg-helper-surface/70 p-4"
            data-helper-further-matches="true"
          >
            <h2 className="mb-3 text-[10px] font-semibold tracking-[0.14em] text-helper-muted uppercase">
              Weitere Spiele
            </h2>
            {furtherList}
          </section>
        )
      ) : null}

      <section
        className="rounded-[1.25rem] border border-helper-line bg-helper-card p-4"
        data-helper-last-completed="true"
      >
        <h2 className="mb-3 text-[10px] font-semibold tracking-[0.14em] text-helper-muted uppercase">
          Zuletzt beendet
        </h2>
        {lastCompleted ? (
          <div className="flex flex-col gap-2">
            <div className="min-w-0">
              {lastCompleted.roundLabel ? (
                <p className="text-[10px] font-semibold tracking-[0.1em] text-helper-muted uppercase">
                  {lastCompleted.roundLabel}
                </p>
              ) : null}
              <p className="text-[14px] font-semibold hyphens-none break-normal [overflow-wrap:anywhere] text-helper-ink">
                {lastCompleted.homeLabel}{" "}
                <span className="text-helper-muted">vs</span> {lastCompleted.awayLabel}
              </p>
              <p className="text-[12px] text-helper-muted">
                {view.scoringEnabled ? "Offizielles Ergebnis" : "Beendet"}
              </p>
            </div>
            <p
              className="font-display text-xl font-bold tabular-nums text-helper-ink"
              data-helper-last-official="true"
            >
              {view.scoringEnabled ? officialLabel(lastCompleted) : "Beendet"}
            </p>
          </div>
        ) : (
          <p className="text-[13px] text-helper-muted">Noch kein Spiel auf diesem Feld beendet.</p>
        )}
      </section>
    </>
  );

  return (
    <div
      className={cn(
        "mx-auto flex w-full flex-col gap-5 pb-[max(6rem,env(safe-area-inset-bottom,0px))]",
        isOverviewCard ? "max-w-none" : "max-w-6xl",
      )}
      data-helper-board="true"
      data-helper-board-chrome={chrome}
    >
      <header className="overflow-hidden rounded-[1.35rem] border border-helper-line bg-helper-panel text-helper-panel-ink shadow-[0_18px_48px_rgba(7,11,18,0.16)]">
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-4 py-4 sm:px-5">
          <div className="min-w-0">
            {!isOverviewCard ? (
              <p className="text-[10px] font-semibold tracking-[0.16em] text-brand-yellow uppercase">
                VfL Tournament Hub · Helfer
              </p>
            ) : null}
            {!isOverviewCard ? (
              <p className="mt-1 truncate text-[13px] text-helper-panel-muted">
                {view.tournamentName}
              </p>
            ) : null}
            <h1
              className={cn(
                "min-w-0 hyphens-none break-normal [overflow-wrap:anywhere] font-display font-bold tracking-wide text-helper-panel-ink uppercase",
                isOverviewCard ? "text-2xl leading-tight" : "mt-1 text-3xl",
              )}
            >
              {view.fieldName}
            </h1>
          </div>
          {now ? (
            <p className="shrink-0 rounded-full border border-white/10 bg-black/20 px-3 py-1 text-[12px] font-semibold tabular-nums text-helper-panel-muted">
              {formatBerlinClock(now.toISOString()) ?? ""}
            </p>
          ) : null}
        </div>
        {!isOverviewCard ? (
          <div className="border-b border-white/10 px-4 py-3 sm:px-5">
            <HelperAccessValidity
              createdAt={view.accessCreatedAt}
              expiresAt={view.accessExpiresAt}
              serverNowIso={view.serverNowIso}
              online={online}
            />
          </div>
        ) : null}
        <div
          className="border-b border-white/10 px-4 py-3 sm:px-5"
          data-helper-field-progress="true"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-[11px] font-semibold tracking-[0.12em] text-helper-panel-muted uppercase">
              Mein Spielfeld
            </p>
            <p className="text-[12px] tabular-nums text-helper-panel-ink">
              {completedCount}/{totalMatches} beendet
              {liveCount > 0 ? ` · ${liveCount} läuft` : ""}
              {openCount > 0 ? ` · ${openCount} offen` : ""}
              {nextKickoff ? ` · nächster Anstoß ${nextKickoff}` : ""}
            </p>
          </div>
          <div
            className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(fieldProgress * 100)}
            aria-label="Feldfortschritt"
          >
            <div
              className="h-full rounded-full bg-brand-yellow"
              style={{ width: `${Math.round(fieldProgress * 100)}%` }}
            />
          </div>
        </div>
        {!isOverviewCard && tournamentProgress.total > 0 ? (
          <TournamentProgressStrip progress={tournamentProgress} />
        ) : null}
        {/* Overview mounts one shared LiveAutoRefresh centrally — N cards must not
            open the same singleton Realtime channel topic (breaks 2+/multi-field). */}
        {!isOverviewCard ? (
          <div
            className="px-4 py-3 sm:px-5 [&_button]:border-white/15 [&_button]:bg-white/10 [&_button]:text-helper-panel-ink [&_p]:text-helper-panel-muted"
            data-connection-panel
          >
            <LiveAutoRefresh enabled tournamentId={view.tournamentId} intervalMs={15_000} />
          </div>
        ) : null}
      </header>

      {!isOverviewCard && knockoutPreparation ? (
        <HelperKnockoutPreparationPanel
          model={knockoutPreparation}
          writesEnabled={knockoutAssignEnabled}
          previewReadOnly={knockoutPreviewReadOnly}
          accessExpiresAt={view.accessExpiresAt}
          serverNowIso={view.serverNowIso}
          pairingsHref={`#helper-ko-paarungen-${view.fieldId}`}
          onOpenPairings={() => setShowAllFurther(true)}
        />
      ) : null}

      {!online ? (
        <p
          role="alert"
          data-helper-offline="true"
          className="rounded-[1.1rem] border border-helper-danger-border bg-helper-danger-bg px-4 py-4 text-[15px] font-semibold text-helper-danger-ink"
        >
          Keine Internetverbindung. Eingaben werden jetzt NICHT gespeichert und gehen nicht
          automatisch nach. Bitte Verbindung prüfen und danach erneut eintragen.
        </p>
      ) : null}

      <div
        className={cn(
          "grid gap-5",
          // Overview cards: stack Weitere/Zuletzt below controls (never beside).
          // Standalone single-field: keep two-column desktop layout unchanged.
          isOverviewCard ? "grid-cols-1" : "lg:grid-cols-2 lg:items-start",
        )}
        id={`helper-ko-paarungen-${view.fieldId}`}
        data-helper-board-layout={isOverviewCard ? "overview-stack" : "standalone"}
      >
        <div className="flex min-w-0 flex-col gap-5">{liveAndNext}</div>
        <div className="flex min-w-0 flex-col gap-5">{furtherAndLast}</div>
      </div>
    </div>
  );
}

