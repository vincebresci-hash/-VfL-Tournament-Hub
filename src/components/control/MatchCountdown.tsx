"use client";

import { useEffect, useState } from "react";
import {
  computeMatchCountdown,
  formatCountdown,
  serverClockOffsetMs,
} from "@/lib/control/match-countdown";
import { cn } from "@/lib/cn";

/**
 * Release 7.1C — live countdown derived from SERVER timestamps.
 * The client only ticks a display clock (server now + local elapsed). It never
 * finishes the match: at 00:00 it switches to an overtime display ("+mm:ss").
 */

type MatchCountdownProps = {
  actualStartedAt: string | null;
  durationMinutes: number;
  pauseTotalSeconds?: number | null;
  pausedAt?: string | null;
  /** Server "now" at render time; keeps client clock skew out of the math. */
  serverNowIso: string;
  className?: string;
};

export function MatchCountdown({
  actualStartedAt,
  durationMinutes,
  pauseTotalSeconds = 0,
  pausedAt = null,
  serverNowIso,
  className,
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

  const label = countdown.isOvertime
    ? "Nachspielzeit / Überzeit"
    : countdown.isPaused
      ? "Pausiert · Restzeit"
      : "Restzeit";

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
