"use client";

import { useEffect, useState } from "react";
import {
  computeMatchCountdown,
  formatCountdown,
  serverClockOffsetMs,
} from "@/lib/control/match-countdown";
import { cn } from "@/lib/cn";

/**
 * Release 7.1.1 — public live remaining-time display.
 * Reuses the same computeMatchCountdown anchors as admin/helper MatchCountdown.
 * Local 1s tick only; display-only; never invents start times.
 */

export type LiveMatchClockProps = {
  actualStartedAt: string | null | undefined;
  durationMinutes: number;
  pauseTotalSeconds?: number | null;
  pausedAt?: string | null;
  /** Server "now" from the SSR/refresh payload for skew correction. */
  serverNowIso: string;
  /** Hide entirely for completed / non-live cards. */
  active?: boolean;
  featured?: boolean;
  className?: string;
};

function progressRatio(
  remainingSeconds: number,
  durationMinutes: number,
  isOvertime: boolean,
): number {
  if (isOvertime) return 1;
  const total = Math.max(1, durationMinutes) * 60;
  return Math.min(1, Math.max(0, (total - remainingSeconds) / total));
}

export function LiveMatchClock({
  actualStartedAt,
  durationMinutes,
  pauseTotalSeconds = 0,
  pausedAt = null,
  serverNowIso,
  active = true,
  featured = false,
  className,
}: LiveMatchClockProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.parse(serverNowIso));

  useEffect(() => {
    if (!active || !actualStartedAt) return;
    const offset = serverClockOffsetMs(serverNowIso, Date.now());
    const update = () => setNowMs(Date.now() + offset);
    const first = window.setTimeout(update, 0);
    // Tick only while running; pause still mounts but freezes via pausedAt math.
    const id = window.setInterval(update, 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [active, actualStartedAt, serverNowIso]);

  if (!active || !actualStartedAt) {
    return null;
  }

  const countdown = computeMatchCountdown(
    { actualStartedAt, durationMinutes, pauseTotalSeconds, pausedAt },
    nowMs,
  );
  if (!countdown.hasTimestamps) {
    return null;
  }

  const isOvertime = countdown.isOvertime;
  const isPaused = countdown.isPaused;
  const lastMinute =
    !isOvertime && !isPaused && countdown.remainingSeconds > 0 && countdown.remainingSeconds <= 60;
  const display = isOvertime ? "00:00" : formatCountdown(countdown);
  const ratio = progressRatio(
    countdown.remainingSeconds,
    durationMinutes,
    isOvertime,
  );

  return (
    <div
      className={cn("mt-3 w-full min-w-0", className)}
      data-live-match-clock={countdown.state}
      data-live-clock-warn={lastMinute ? "true" : undefined}
      aria-live="off"
    >
      <div className="flex flex-col items-center gap-0.5">
        <span
          className={cn(
            "font-display font-bold tabular-nums tracking-wide",
            featured ? "text-2xl sm:text-3xl" : "text-xl sm:text-2xl",
            isOvertime
              ? "text-navy"
              : lastMinute
                ? "text-amber-800"
                : isPaused
                  ? "text-amber-950"
                  : "text-navy",
          )}
        >
          {display}
        </span>
        {isOvertime ? (
          <span className="max-w-[6.5rem] text-center text-[10px] font-semibold leading-tight tracking-[0.04em] text-muted sm:max-w-none sm:text-[12px]">
            Spielende ausstehend
          </span>
        ) : isPaused ? (
          <span className="text-[10px] font-semibold tracking-[0.1em] text-amber-900 uppercase sm:text-[11px]">
            Pause
          </span>
        ) : (
          <span className="text-[10px] font-semibold tracking-[0.1em] text-muted uppercase sm:text-[11px]">
            Restzeit
          </span>
        )}
      </div>
      <div
        className="mx-auto mt-1.5 h-1.5 w-full max-w-full overflow-hidden bg-surface"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(ratio * 100)}
        aria-label="Spielzeit-Fortschritt"
      >
        <div
          className={cn(
            "h-full transition-[width] duration-500 ease-linear",
            isPaused
              ? "bg-amber-400"
              : lastMinute
                ? "bg-amber-500"
                : isOvertime
                  ? "bg-navy"
                  : "bg-brand-yellow",
          )}
          style={{ width: `${Math.round(ratio * 100)}%` }}
        />
      </div>
    </div>
  );
}
