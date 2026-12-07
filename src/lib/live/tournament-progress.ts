/**
 * Shared tournament progress for Control HQ and public Live-Center.
 * Categories (completed + live + paused + pending) sum to total (cancelled excluded).
 */

export type TournamentProgressInput = {
  totalMatches: number;
  completedMatches: number;
  liveMatches: number;
  pausedMatches?: number;
  pendingMatches?: number;
};

export type TournamentProgress = {
  total: number;
  completed: number;
  /** Active live (not paused). */
  live: number;
  paused: number;
  pending: number;
  percent: number;
};

export function computeTournamentProgress(
  input: TournamentProgressInput,
): TournamentProgress {
  const total = Math.max(0, input.totalMatches);
  const completed = Math.max(0, Math.min(total, input.completedMatches));
  const live = Math.max(0, input.liveMatches);
  const paused = Math.max(0, input.pausedMatches ?? 0);
  const pending =
    input.pendingMatches != null
      ? Math.max(0, input.pendingMatches)
      : Math.max(0, total - completed - live - paused);
  const percent = total === 0 ? 0 : Math.min(100, Math.round((completed / total) * 100));
  return { total, completed, live, paused, pending, percent };
}

export type ProgressMatchStatus = {
  status: string;
  pausedAt?: string | null;
};

export function progressFromMatchStatuses(
  matches: readonly ProgressMatchStatus[],
): TournamentProgress {
  const active = matches.filter((match) => match.status !== "cancelled");
  const completed = active.filter((match) => match.status === "completed").length;
  const liveActive = active.filter(
    (match) => match.status === "live" && !match.pausedAt,
  ).length;
  const paused = active.filter(
    (match) => match.status === "live" && Boolean(match.pausedAt),
  ).length;
  const pending = active.filter((match) => match.status === "scheduled").length;
  return computeTournamentProgress({
    totalMatches: active.length,
    completedMatches: completed,
    liveMatches: liveActive,
    pausedMatches: paused,
    pendingMatches: pending,
  });
}
