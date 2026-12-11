/**
 * Release 7.1.2 — operational display status for admin lists.
 * Derived from match statuses + publish flag. Does NOT mutate DB status values.
 *
 * Publishing a live page ≠ running tournament.
 */

export const TOURNAMENT_OPS_STATUSES = [
  "running",
  "paused",
  "live-published",
  "upcoming",
  "completed",
] as const;

export type TournamentOpsStatus = (typeof TOURNAMENT_OPS_STATUSES)[number];

export const TOURNAMENT_OPS_STATUS_LABELS: Record<TournamentOpsStatus, string> = {
  running: "Laufender Betrieb",
  paused: "Pausiert",
  "live-published": "Live veröffentlicht",
  upcoming: "Anstehend",
  completed: "Abgeschlossen",
};

export type TournamentOpsSignals = {
  /** DB registration status (unchanged). */
  registrationStatus: "coming-soon" | "active" | "full" | "completed";
  livePublishedAt: string | null;
  archivedAt?: string | null;
  /** Count of matches with status=live and no pause. */
  runningMatchCount: number;
  /** Count of matches with status=live and paused_at set. */
  pausedMatchCount: number;
};

/**
 * Derive readable ops status. Prefer running > paused > completed > live-published > upcoming.
 */
export function deriveTournamentOpsStatus(
  input: TournamentOpsSignals,
): TournamentOpsStatus {
  if (input.registrationStatus === "completed" || input.archivedAt) {
    return "completed";
  }
  if (input.runningMatchCount > 0) {
    return "running";
  }
  if (input.pausedMatchCount > 0) {
    return "paused";
  }
  if (input.livePublishedAt) {
    return "live-published";
  }
  return "upcoming";
}

/** Filter „Live“ = actually running (active live matches, not merely published). */
export function isActuallyRunning(ops: TournamentOpsStatus): boolean {
  return ops === "running" || ops === "paused";
}

export type SortableOpsTournament = {
  name: string;
  date: string;
  startTime?: string | null;
  opsStatus: TournamentOpsStatus;
};

/**
 * Sort: 1) actually running 2) upcoming (incl. live-published) by date+startTime
 * 3) finished. Morning before afternoon on same date.
 */
export function compareTournamentsByOps(a: SortableOpsTournament, b: SortableOpsTournament): number {
  const rank = (ops: TournamentOpsStatus) => {
    if (ops === "running") return 0;
    if (ops === "paused") return 1;
    if (ops === "live-published" || ops === "upcoming") return 2;
    return 3;
  };
  const rankCmp = rank(a.opsStatus) - rank(b.opsStatus);
  if (rankCmp !== 0) return rankCmp;

  const dateCmp = a.date.localeCompare(b.date);
  if (dateCmp !== 0) return dateCmp;

  const aStart = a.startTime?.trim() || "99:99";
  const bStart = b.startTime?.trim() || "99:99";
  const startCmp = aStart.localeCompare(bStart);
  if (startCmp !== 0) return startCmp;

  return a.name.localeCompare(b.name, "de");
}

export type MatchOpsRow = {
  tournamentId: string;
  status: string;
  pausedAt: string | null;
};

export function aggregateMatchOpsByTournament(
  rows: readonly MatchOpsRow[],
): Map<string, { runningMatchCount: number; pausedMatchCount: number }> {
  const map = new Map<string, { runningMatchCount: number; pausedMatchCount: number }>();
  for (const row of rows) {
    const current = map.get(row.tournamentId) ?? {
      runningMatchCount: 0,
      pausedMatchCount: 0,
    };
    if (row.status === "live") {
      if (row.pausedAt) {
        current.pausedMatchCount += 1;
      } else {
        current.runningMatchCount += 1;
      }
    }
    map.set(row.tournamentId, current);
  }
  return map;
}
