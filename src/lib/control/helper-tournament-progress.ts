/**
 * Release 7.1.1 Hotfix — whole-tournament progress for the helper board.
 *
 * Input rows come from the same public-safe `tournament_matches` SELECT the
 * helper page already uses (no new grants). Classification is pure and runs
 * against the server-anchored clock the board already ticks, so it never
 * triggers extra DB reads.
 *
 * Categories are mutually exclusive and sum to `total` (cancelled excluded):
 *   completed – status completed (official result written)
 *   live      – running within regulation time
 *   paused    – paused within regulation time
 *   decision  – live but regulation time is over (00:00, extra time, or
 *               penalties not yet finished) — paused or not
 *   open      – scheduled
 */

import { computeMatchCountdown } from "@/lib/control/match-countdown";

export type HelperProgressMatch = {
  id: string;
  fieldId: string | null;
  status: string;
  pausedAt: string | null;
  actualStartedAt: string | null;
  durationMinutes: number;
  pauseTotalSeconds: number;
  /**
   * Optional. Extra time only starts after regulation time, so such matches
   * already classify as "decision" without this column.
   */
  extraTimeStartedAt?: string | null;
};

export type HelperProgressCategory = "completed" | "live" | "paused" | "decision" | "open";

export type HelperTournamentProgress = {
  total: number;
  completed: number;
  live: number;
  paused: number;
  decision: number;
  open: number;
  percent: number;
};

export function classifyHelperProgressMatch(
  match: HelperProgressMatch,
  nowMs: number,
): HelperProgressCategory | null {
  if (match.status === "cancelled") return null;
  if (match.status === "completed") return "completed";
  if (match.status !== "live") return "open";
  if (match.extraTimeStartedAt) return "decision";
  if (match.actualStartedAt) {
    const countdown = computeMatchCountdown(
      {
        actualStartedAt: match.actualStartedAt,
        durationMinutes: match.durationMinutes,
        pauseTotalSeconds: match.pauseTotalSeconds,
        pausedAt: match.pausedAt,
      },
      nowMs,
    );
    if (countdown.isOvertime) return "decision";
  }
  return match.pausedAt ? "paused" : "live";
}

export function computeHelperTournamentProgress(
  matches: readonly HelperProgressMatch[],
  nowMs: number,
): HelperTournamentProgress {
  const progress: HelperTournamentProgress = {
    total: 0,
    completed: 0,
    live: 0,
    paused: 0,
    decision: 0,
    open: 0,
    percent: 0,
  };
  for (const match of matches) {
    const category = classifyHelperProgressMatch(match, nowMs);
    if (!category) continue;
    progress.total += 1;
    progress[category] += 1;
  }
  progress.percent =
    progress.total === 0 ? 0 : Math.min(100, Math.round((progress.completed / progress.total) * 100));
  return progress;
}
