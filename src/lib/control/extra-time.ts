/**
 * Release 7.1.1 Hotfix — formal extra time (Verlängerung) for knockout draws.
 *
 * Pure helpers only. Extra time is a SEPARATE, explicitly started period:
 * the regulation clock freezes at 00:00 until a helper taps
 * "Verlängerung starten"; the extra-time clock then runs for the tournament's
 * configured minutes and freezes at 00:00 again. Nothing here finishes,
 * extends or starts a match automatically.
 *
 * Persistence needs `tournaments.extra_time_minutes` and the match-level
 * `extra_time_*` columns from the PREPARED (not applied) Release 7.1.1 SQL.
 * Without them every value below is null and the UI never offers extra time.
 */

import { computeMatchCountdown, type MatchCountdown } from "@/lib/control/match-countdown";

export const EXTRA_TIME_MAX_MINUTES = 30;

export type ExtraTimeCountdownInput = {
  extraTimeStartedAt: string | null | undefined;
  extraTimeMinutes: number | null | undefined;
  /** pause_total_seconds snapshot taken when extra time started. */
  extraTimePauseBaseSeconds?: number | null;
  pauseTotalSeconds?: number | null;
  pausedAt?: string | null;
};

/** Normalized tournament config: null = extra time disabled / not configured. */
export function normalizeExtraTimeMinutes(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value)) return null;
  if (value <= 0 || value > EXTRA_TIME_MAX_MINUTES) return null;
  return value;
}

/**
 * Countdown for the extra-time period. Only pauses taken after the extra-time
 * start count (pause_total_seconds minus the start snapshot).
 * Returns null while extra time has not been started.
 */
export function computeExtraTimeCountdown(
  input: ExtraTimeCountdownInput,
  nowMs: number,
): MatchCountdown | null {
  const minutes = normalizeExtraTimeMinutes(input.extraTimeMinutes);
  if (!input.extraTimeStartedAt || minutes == null) return null;
  const pauseSinceStart = Math.max(
    0,
    (input.pauseTotalSeconds ?? 0) - (input.extraTimePauseBaseSeconds ?? 0),
  );
  const countdown = computeMatchCountdown(
    {
      actualStartedAt: input.extraTimeStartedAt,
      durationMinutes: minutes,
      pauseTotalSeconds: pauseSinceStart,
      pausedAt: input.pausedAt ?? null,
    },
    nowMs,
  );
  return countdown.hasTimestamps ? countdown : null;
}

export type ExtraTimeOfferInput = {
  status: string;
  phase: "group" | "knockout";
  scoringEnabled: boolean;
  /** Tournament config (normalized); null = disabled or migration not applied. */
  tournamentExtraTimeMinutes: number | null;
  regulationExpired: boolean;
  extraTimeStartedAt: string | null | undefined;
  liveHomeScore: number;
  liveAwayScore: number;
};

/**
 * "Verlängerung starten" is offered only for a live KO draw after regulation
 * time, when the tournament configured extra time, and never for Bambini.
 * The RPC re-checks every condition server-side.
 */
export function isExtraTimeOfferable(input: ExtraTimeOfferInput): boolean {
  return (
    input.status === "live" &&
    input.phase === "knockout" &&
    input.scoringEnabled &&
    normalizeExtraTimeMinutes(input.tournamentExtraTimeMinutes) != null &&
    input.regulationExpired &&
    !input.extraTimeStartedAt &&
    input.liveHomeScore === input.liveAwayScore
  );
}

export type MatchClockPeriod =
  | "regulation"
  | "regulation-expired"
  | "extra-time"
  | "extra-time-expired";

export function resolveMatchClockPeriod(input: {
  regulationExpired: boolean;
  extraTime: MatchCountdown | null;
}): MatchClockPeriod {
  if (input.extraTime) {
    return input.extraTime.isOvertime ? "extra-time-expired" : "extra-time";
  }
  return input.regulationExpired ? "regulation-expired" : "regulation";
}
