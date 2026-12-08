/**
 * Release 7.1C — server-timestamp based match countdown.
 *
 * Pure display helper. It only RETURNS remaining/overtime information; it never
 * finishes, pauses or mutates a match. A match is ended exclusively by an
 * explicit user action (helper "Spiel beenden" / admin), never by the clock.
 */

export type MatchCountdownInput = {
  actualStartedAt: string | null | undefined;
  durationMinutes: number;
  pauseTotalSeconds?: number | null;
  /** Set while the match is currently paused. */
  pausedAt?: string | null;
};

export type MatchCountdownState =
  | "not-started"
  | "running"
  | "paused"
  | "overtime";

export type MatchCountdown = {
  state: MatchCountdownState;
  /** Seconds left in regular time (0 once overtime). */
  remainingSeconds: number;
  /** Seconds beyond regular time (0 while regular time is left). */
  overtimeSeconds: number;
  elapsedSeconds: number;
  isOvertime: boolean;
  isPaused: boolean;
  /** True when a start timestamp exists and the clock can be shown. */
  hasTimestamps: boolean;
};

function parseMs(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

/**
 * remaining = duration - (now - start - pause_total - currentPause).
 * `nowMs` must be derived from a server timestamp (see serverClockOffsetMs).
 */
export function computeMatchCountdown(
  input: MatchCountdownInput,
  nowMs: number,
): MatchCountdown {
  const startMs = parseMs(input.actualStartedAt);
  if (startMs == null) {
    return {
      state: "not-started",
      remainingSeconds: 0,
      overtimeSeconds: 0,
      elapsedSeconds: 0,
      isOvertime: false,
      isPaused: false,
      hasTimestamps: false,
    };
  }

  const pausedAtMs = parseMs(input.pausedAt);
  const isPaused = pausedAtMs != null;
  const pauseTotalMs = Math.max(0, input.pauseTotalSeconds ?? 0) * 1000;
  const currentPauseMs = isPaused ? Math.max(0, nowMs - (pausedAtMs as number)) : 0;

  const elapsedMs = Math.max(0, nowMs - startMs - pauseTotalMs - currentPauseMs);
  const totalMs = Math.max(0, input.durationMinutes) * 60_000;
  const remainingMs = totalMs - elapsedMs;
  const isOvertime = remainingMs < 0;

  return {
    state: isOvertime ? "overtime" : isPaused ? "paused" : "running",
    remainingSeconds: isOvertime ? 0 : Math.ceil(remainingMs / 1000),
    overtimeSeconds: isOvertime ? Math.floor(-remainingMs / 1000) : 0,
    elapsedSeconds: Math.floor(elapsedMs / 1000),
    isOvertime,
    isPaused,
    hasTimestamps: true,
  };
}

/** "08:05" for remaining, "+01:12" for overtime (admin compact strip). */
export function formatCountdown(countdown: MatchCountdown): string {
  if (!countdown.hasTimestamps) return "–";
  const seconds = countdown.isOvertime
    ? countdown.overtimeSeconds
    : countdown.remainingSeconds;
  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");
  return `${countdown.isOvertime ? "+" : ""}${mm}:${ss}`;
}

/**
 * Helper + public regulation clock: freeze at 00:00 once regular time ends.
 * Does not auto-finish the match; overtimeSeconds remain available for diagnostics.
 */
export function formatRegulationClock(countdown: MatchCountdown): string {
  if (!countdown.hasTimestamps) return "–";
  if (countdown.isOvertime) return "00:00";
  const mm = String(Math.floor(countdown.remainingSeconds / 60)).padStart(2, "0");
  const ss = String(countdown.remainingSeconds % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

/** Offset (ms) to add to the client clock so it matches the server timestamp. */
export function serverClockOffsetMs(
  serverNowIso: string,
  clientNowMs: number,
): number {
  const serverMs = parseMs(serverNowIso);
  return serverMs == null ? 0 : serverMs - clientNowMs;
}
