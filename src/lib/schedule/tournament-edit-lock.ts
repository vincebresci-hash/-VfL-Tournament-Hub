/**
 * R7 Phase D — pure completed/archived edit-lock for a tournament's competition
 * data (groups, schedule, matches, results, knockout).
 *
 * A completed tournament is read-only for competition mutations until it is
 * explicitly reopened. This is the authoritative rule reused by the server-side
 * guard (`requireEditableTournament`) and by UI/lock checks — not a button-only
 * defense. No persistence, DB, React, auth, or side effects.
 */

export const TOURNAMENT_COMPLETED_EDIT_LOCK_REASON =
  'Das Turnier ist abgeschlossen. Für Änderungen bitte zuerst über „Turnier wiedereröffnen" freigeben.';

export const TOURNAMENT_ARCHIVED_EDIT_LOCK_REASON =
  "Archivierte Turniere können nicht bearbeitet werden.";

export type TournamentEditLockFacts = {
  /** Marketing `tournaments.status`. */
  status?: string | null;
  /** Persisted lifecycle state (`tournaments.lifecycle_state`). */
  lifecycleState?: string | null;
  /** `tournaments.archived_at` — archived tournaments are also read-only. */
  archivedAt?: string | null;
};

export type TournamentEditLock = {
  locked: boolean;
  reason: string | null;
};

/**
 * Decide whether competition data may be mutated. Archived and completed
 * tournaments are locked; everything else is editable. Reopening clears the
 * completed state (status → active, lifecycle_state → group/knockout) and thus
 * unlocks edits again.
 */
export function tournamentCompetitionEditLock(
  facts: TournamentEditLockFacts,
): TournamentEditLock {
  if (facts.archivedAt) {
    return { locked: true, reason: TOURNAMENT_ARCHIVED_EDIT_LOCK_REASON };
  }
  if (facts.status === "completed" || facts.lifecycleState === "completed") {
    return { locked: true, reason: TOURNAMENT_COMPLETED_EDIT_LOCK_REASON };
  }
  return { locked: false, reason: null };
}

/** Convenience: true when competition data must not be mutated. */
export function isTournamentCompetitionLocked(facts: TournamentEditLockFacts): boolean {
  return tournamentCompetitionEditLock(facts).locked;
}
