/**
 * Shared tournament progress for Control HQ and public Live-Center.
 */

export type TournamentProgressInput = {
  totalMatches: number;
  completedMatches: number;
  liveMatches: number;
};

export type TournamentProgress = {
  total: number;
  completed: number;
  live: number;
  percent: number;
};

export function computeTournamentProgress(
  input: TournamentProgressInput,
): TournamentProgress {
  const total = Math.max(0, input.totalMatches);
  const completed = Math.max(0, Math.min(total, input.completedMatches));
  const live = Math.max(0, input.liveMatches);
  const percent = total === 0 ? 0 : Math.min(100, Math.round((completed / total) * 100));
  return { total, completed, live, percent };
}

export function progressFromMatchStatuses(
  matches: readonly { status: string }[],
): TournamentProgress {
  const active = matches.filter((match) => match.status !== "cancelled");
  return computeTournamentProgress({
    totalMatches: active.length,
    completedMatches: active.filter((match) => match.status === "completed").length,
    liveMatches: active.filter((match) => match.status === "live").length,
  });
}
