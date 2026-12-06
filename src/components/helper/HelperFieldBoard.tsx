"use client";

import { useCallback, useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LiveAutoRefresh } from "@/components/live/LiveAutoRefresh";
import {
  helperFinishMatchAction,
  helperPauseResumeAction,
  helperSetLiveScoreAction,
  helperStartMatchAction,
  type HelperActionResult,
} from "@/lib/db/helper-live-actions";
import { MatchCountdown } from "@/components/control/MatchCountdown";
import { formatBerlinClock } from "@/lib/schedule/datetime";
import { cn } from "@/lib/cn";
import type { HelperFieldView, HelperMatchView } from "@/lib/db/helper-field-queries";

/**
 * Release 7.1B — touch scoring board for ONE field.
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

const bigButton =
  "inline-flex min-h-16 min-w-16 items-center justify-center border text-[15px] font-semibold tracking-[0.06em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow disabled:cursor-not-allowed disabled:opacity-50";
const primaryButton = `${bigButton} border-navy bg-navy px-5 text-white hover:bg-navy-soft`;
const yellowButton = `${bigButton} border-brand-yellow bg-brand-yellow px-5 text-navy hover:brightness-95`;
const quietButton = `${bigButton} border-line bg-white px-5 text-ink hover:border-navy/25`;

function ScoreStepper({
  label,
  value,
  disabled,
  onChange,
  teamLabel,
}: {
  label: string;
  value: number;
  disabled: boolean;
  onChange: (next: number) => void;
  teamLabel: string;
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-3">
      <p className="w-full break-words text-center text-base font-semibold text-ink">
        {teamLabel}
      </p>
      <p
        className="font-display text-7xl font-bold tabular-nums text-navy"
        aria-label={`${label}: ${value}`}
      >
        {value}
      </p>
      <div className="flex w-full gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(value + 1)}
          className={cn(yellowButton, "min-h-20 flex-1 text-3xl")}
          aria-label={`${teamLabel}: Tor +1`}
        >
          +1
        </button>
        <button
          type="button"
          disabled={disabled || value <= 0}
          onClick={() => onChange(value - 1)}
          className={cn(quietButton, "min-h-20 w-20 text-3xl")}
          aria-label={`${teamLabel}: Tor −1`}
        >
          −1
        </button>
      </div>
    </div>
  );
}

function MatchPanel({
  match,
  scoringEnabled,
  online,
  canStart,
  serverNowIso,
  onMutated,
}: {
  match: HelperMatchView;
  scoringEnabled: boolean;
  online: boolean;
  canStart: boolean;
  serverNowIso: string;
  onMutated: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [local, setLocal] = useState<LocalState | null>(null);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [penHome, setPenHome] = useState(0);
  const [penAway, setPenAway] = useState(0);

  // Server data wins as soon as it has caught up with local optimistic version.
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
  const needsPenalties =
    match.phase === "knockout" && current.home === current.away;
  const disabled = pending || !online;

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
          if (result.code === "conflict") {
            setLocal(null);
            onMutated();
          }
          return;
        }
        apply?.(result);
        onMutated();
      });
    },
    [onMutated],
  );

  const setScore = (home: number, away: number) => {
    run(
      () => helperSetLiveScoreAction(match.id, current.rowVersion, home, away),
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

  const clock = formatBerlinClock(match.scheduledAt);
  const started = formatBerlinClock(match.actualStartedAt);

  return (
    <section
      className={cn(
        "flex flex-col gap-5 border bg-white p-4 sm:p-6",
        isLive ? "border-brand-yellow" : "border-line",
      )}
      data-helper-match={match.id}
      data-helper-status={match.status}
    >
      <header className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-muted">
        <span className="font-semibold tracking-[0.08em] uppercase">
          {match.phase === "knockout" ? "K.-o.-Runde" : "Gruppenphase"}
          {clock ? ` · Anstoß ${clock}` : ""}
          {` · ${match.durationMinutes} Min`}
        </span>
        {isLive ? (
          <span className="inline-flex h-8 items-center border border-brand-yellow bg-brand-yellow px-3 text-[12px] font-semibold tracking-[0.1em] text-navy uppercase">
            {paused ? "Pausiert" : "Läuft"}
            {started ? ` · seit ${started}` : ""}
          </span>
        ) : null}
      </header>

      {isLive && match.actualStartedAt ? (
        <MatchCountdown
          actualStartedAt={match.actualStartedAt}
          durationMinutes={match.durationMinutes}
          pauseTotalSeconds={match.pauseTotalSeconds}
          pausedAt={match.pausedAt}
          serverNowIso={serverNowIso}
        />
      ) : null}

      {isLive && scoringEnabled ? (
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
          <ScoreStepper
            label="Heim"
            teamLabel={match.homeLabel}
            value={current.home}
            disabled={disabled}
            onChange={(next) => setScore(next, current.away)}
          />
          <p className="self-center font-display text-4xl font-bold text-muted">:</p>
          <ScoreStepper
            label="Gast"
            teamLabel={match.awayLabel}
            value={current.away}
            disabled={disabled}
            onChange={(next) => setScore(current.home, next)}
          />
        </div>
      ) : (
        <p className="text-center font-display text-3xl font-bold text-navy sm:text-4xl">
          {match.homeLabel} <span className="text-muted">vs</span> {match.awayLabel}
        </p>
      )}

      {isLive && scoringEnabled ? (
        <p className="text-center text-[13px] text-muted">
          Zwischenstand – wird erst mit „Spiel beenden“ offiziell gewertet.
        </p>
      ) : null}

      {!scoringEnabled ? (
        <p className="border border-line bg-surface px-4 py-3 text-center text-[14px] font-semibold text-navy">
          Bambini-Modus: nur Status und Zeit, kein Ergebnis.
        </p>
      ) : null}

      {isLive && scoringEnabled && needsPenalties ? (
        <div className="flex flex-col gap-3 border border-line bg-surface p-4">
          <p className="text-[13px] font-semibold text-navy">
            Unentschieden im K.-o.-Spiel – Elfmeterschießen eintragen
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
        </div>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="border border-red-300 bg-red-50 px-4 py-3 text-[14px] font-semibold text-red-800"
        >
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-3">
        {match.status === "scheduled" ? (
          <button
            type="button"
            disabled={disabled || !canStart}
            onClick={() =>
              run(() => helperStartMatchAction(match.id, current.rowVersion))
            }
            className={cn(yellowButton, "min-h-20 flex-1 text-lg")}
          >
            Spiel starten
          </button>
        ) : null}

        {isLive ? (
          <>
            <button
              type="button"
              disabled={disabled}
              onClick={() =>
                run(() =>
                  helperPauseResumeAction(match.id, current.rowVersion, !paused),
                )
              }
              className={cn(quietButton, "min-h-16 flex-1")}
            >
              {paused ? "Fortsetzen" : "Pause"}
            </button>
            {confirmFinish ? (
              <>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={finish}
                  className={cn(primaryButton, "min-h-16 flex-1")}
                >
                  Ja, Spiel beenden
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => setConfirmFinish(false)}
                  className={cn(quietButton, "min-h-16")}
                >
                  Abbrechen
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={disabled}
                onClick={() => setConfirmFinish(true)}
                className={cn(primaryButton, "min-h-16 flex-1")}
              >
                Spiel beenden
              </button>
            )}
          </>
        ) : null}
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
      <p className="text-center text-[12px] font-semibold text-ink">{label}</p>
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
        <span className="min-w-10 text-center font-display text-4xl font-bold tabular-nums text-navy">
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
  if (match.officialHomeScore == null || match.officialAwayScore == null) {
    return "–";
  }
  return `${match.officialHomeScore} : ${match.officialAwayScore}`;
}

export function HelperFieldBoard({ view }: { view: HelperFieldView }) {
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

  // Release 7.1E: helper/field messages never reach anon Realtime, so the board
  // re-reads them (server-side, session-scoped) every 30 s while visible + online.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        router.refresh();
      }
    }, 30_000);
    return () => window.clearInterval(id);
  }, [router]);

  const live = view.matches.filter((match) => match.status === "live");
  const scheduled = view.matches.filter((match) => match.status === "scheduled");
  const completed = view.matches
    .filter((match) => match.status === "completed")
    .slice(-3)
    .reverse();
  const nextScheduled = scheduled[0] ?? null;
  const laterScheduled = scheduled.slice(1, 4);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5" data-helper-board="true">
      <header className="border border-line bg-white p-4 sm:p-5">
        <p className="text-[10px] font-semibold tracking-[0.14em] text-brand-blue uppercase">
          Helfer · {view.tournamentName}
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-wide text-navy uppercase">
          {view.fieldName}
        </h1>
        <div className="mt-3" data-connection-panel>
          <LiveAutoRefresh enabled tournamentId={view.tournamentId} intervalMs={15_000} />
        </div>
        {now ? (
          <p className="mt-2 text-[12px] text-muted">
            Uhrzeit {formatBerlinClock(now.toISOString()) ?? ""}
          </p>
        ) : null}
      </header>

      {!online ? (
        <p
          role="alert"
          data-helper-offline="true"
          className="border border-red-300 bg-red-50 px-4 py-4 text-[15px] font-semibold text-red-800"
        >
          Keine Internetverbindung. Eingaben werden jetzt NICHT gespeichert und gehen nicht
          automatisch nach. Bitte Verbindung prüfen und danach erneut eintragen.
        </p>
      ) : null}

      {live.length > 0 ? (
        <div className="flex flex-col gap-4">
          <h2 className="font-display text-xl font-bold tracking-wide text-navy uppercase">
            Aktuelles Spiel
          </h2>
          {live.map((match) => (
            <MatchPanel
              key={match.id}
              match={match}
              scoringEnabled={view.scoringEnabled}
              online={online}
              canStart={false}
              serverNowIso={view.serverNowIso}
              onMutated={refresh}
            />
          ))}
        </div>
      ) : null}

      {nextScheduled ? (
        <div className="flex flex-col gap-4">
          <h2 className="font-display text-xl font-bold tracking-wide text-navy uppercase">
            {live.length > 0 ? "Als Nächstes" : "Nächstes Spiel"}
          </h2>
          <MatchPanel
            key={nextScheduled.id}
            match={nextScheduled}
            scoringEnabled={view.scoringEnabled}
            online={online}
            canStart={live.length === 0}
            serverNowIso={view.serverNowIso}
            onMutated={refresh}
          />
          {live.length > 0 ? (
            <p className="text-[13px] text-muted">
              Das nächste Spiel kann gestartet werden, sobald das aktuelle beendet ist.
            </p>
          ) : null}
        </div>
      ) : null}

      {live.length === 0 && !nextScheduled ? (
        <p className="border border-dashed border-line bg-white px-4 py-6 text-center text-[15px] text-muted">
          Keine offenen Spiele auf diesem Feld.
        </p>
      ) : null}

      {laterScheduled.length > 0 ? (
        <section className="border border-line bg-white p-4">
          <h2 className="mb-2 text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">
            Danach
          </h2>
          <ul className="grid gap-2 text-[14px]">
            {laterScheduled.map((match) => (
              <li key={match.id} className="flex justify-between gap-3">
                <span className="min-w-0 truncate">
                  {match.homeLabel} <span className="text-muted">vs</span> {match.awayLabel}
                </span>
                <span className="shrink-0 tabular-nums text-muted">
                  {formatBerlinClock(match.scheduledAt) ?? "–"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {completed.length > 0 ? (
        <section className="border border-line bg-surface p-4">
          <h2 className="mb-2 text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">
            Zuletzt beendet
          </h2>
          <ul className="grid gap-2 text-[14px]">
            {completed.map((match) => (
              <li key={match.id} className="flex justify-between gap-3">
                <span className="min-w-0 truncate">
                  {match.homeLabel} <span className="text-muted">vs</span> {match.awayLabel}
                </span>
                <span className="shrink-0 font-semibold tabular-nums">
                  {view.scoringEnabled ? officialLabel(match) : "Beendet"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
