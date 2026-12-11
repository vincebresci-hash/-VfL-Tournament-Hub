"use client";

import { useEffect, useState } from "react";
import {
  computeMatchCountdown,
  formatCountdown,
  formatRegulationClock,
  serverClockOffsetMs,
} from "@/lib/control/match-countdown";
import { cn } from "@/lib/cn";

/**
 * Release 7.1C / 7.1.1 — live countdown derived from SERVER timestamps.
 * The client only ticks a display clock (server now + local elapsed). It never
 * finishes the match. Helper variant freezes at 00:00 with decision-pending copy;
 * admin compact strip still shows +mm:ss overtime for operators.
 */

type MatchCountdownProps = {
  actualStartedAt: string | null;
  durationMinutes: number;
  pauseTotalSeconds?: number | null;
  pausedAt?: string | null;
  /** Server "now" at render time; keeps client clock skew out of the math. */
  serverNowIso: string;
  className?: string;
  /** Compact admin strip (default) or large helper Smart-Live clock. */
  variant?: "default" | "helper";
  /**
   * Which period the anchors describe. For "extra-time" pass the extra-time
   * start / minutes / post-start pause seconds instead of regulation values.
   */
  period?: "regulation" | "extra-time";
};

export function MatchCountdown({
  actualStartedAt,
  durationMinutes,
  pauseTotalSeconds = 0,
  pausedAt = null,
  serverNowIso,
  className,
  variant = "default",
  period = "regulation",
}: MatchCountdownProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.parse(serverNowIso));

  useEffect(() => {
    const offset = serverClockOffsetMs(serverNowIso, Date.now());
    const update = () => setNowMs(Date.now() + offset);
    const first = window.setTimeout(update, 0);
    const id = window.setInterval(update, 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [serverNowIso]);

  if (!actualStartedAt) {
    return null;
  }

  const countdown = computeMatchCountdown(
    { actualStartedAt, durationMinutes, pauseTotalSeconds, pausedAt },
    nowMs,
  );
  if (!countdown.hasTimestamps) {
    return null;
  }

  const totalSeconds = Math.max(1, durationMinutes * 60);
  const progress = countdown.isOvertime
    ? 1
    : Math.min(1, Math.max(0, countdown.elapsedSeconds / totalSeconds));

  const extraTime = period === "extra-time";
  const label = countdown.isOvertime
    ? extraTime
      ? "Verlängerung abgelaufen"
      : "Reguläre Spielzeit abgelaufen"
    : countdown.isPaused
      ? extraTime
        ? "Verlängerung · pausiert"
        : "Pausiert · Restzeit"
      : extraTime
        ? "Verlängerung · Restzeit"
        : "Restzeit";

  if (variant === "helper") {
    return (
      <div
        className={cn("flex flex-col items-center gap-3", className)}
        data-match-countdown={countdown.state}
        data-match-period={period}
        data-regulation-expired={countdown.isOvertime && !extraTime ? "true" : undefined}
        data-extra-time-expired={countdown.isOvertime && extraTime ? "true" : undefined}
        aria-live="off"
      >
        <p className="text-[11px] font-semibold tracking-[0.16em] text-helper-panel-muted uppercase">
          {label}
        </p>
        <p
          className={cn(
            "font-display text-6xl font-bold tabular-nums tracking-tight sm:text-7xl",
            countdown.isOvertime
              ? "text-brand-yellow"
              : countdown.isPaused
                ? "text-helper-panel-muted"
                : "text-helper-panel-ink",
          )}
        >
          {formatRegulationClock(countdown)}
        </p>
        <div
          className="h-2 w-full max-w-sm overflow-hidden rounded-full bg-white/10"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
          aria-label={extraTime ? "Verlängerung-Fortschritt" : "Spielzeit-Fortschritt"}
        >
          <div
            className="h-full rounded-full bg-brand-yellow transition-[width] duration-1000 ease-linear"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
        {countdown.isOvertime ? (
          <p className="text-center text-[13px] font-semibold text-brand-yellow">
            {extraTime
              ? "Entscheidung ausstehend · Spiel beenden oder Elfmeterschießen · kein automatisches Spielende"
              : "Entscheidung ausstehend · kein automatisches Spielende · nächstes Spiel startet nicht automatisch"}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex items-baseline gap-3 border px-3 py-2",
        countdown.isOvertime
          ? "border-red-300 bg-red-50 text-red-800"
          : "border-line bg-surface text-navy",
        className,
      )}
      data-match-countdown={countdown.state}
      aria-live="off"
    >
      <span className="text-[10px] font-semibold tracking-[0.12em] uppercase">
        {label}
      </span>
      <span className="font-display text-2xl font-bold tabular-nums">
        {formatCountdown(countdown)}
      </span>
      {countdown.isOvertime ? (
        <span className="text-[11px]">Spiel wird nicht automatisch beendet.</span>
      ) : null}
    </div>
  );
}
