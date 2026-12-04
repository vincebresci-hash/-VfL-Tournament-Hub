import type { TournamentMatchRecord } from "@/types/schedule";

export type MatchResultLabelInput = Pick<
  TournamentMatchRecord,
  "homeScore" | "awayScore" | "decidedBy" | "homePenalties" | "awayPenalties"
>;

/**
 * R7 Phase C — canonical match result label, shared by admin, public, live and
 * PDF outputs so every surface shows the same value.
 *
 * - Regular / overtime decision: `"1:2"`.
 * - Penalty shootout: `"1:1 (4:3 n.E.)"` (regular score, then the shootout in
 *   brackets with the German "nach Elfmeterschießen" marker).
 *
 * No React/DB/side effects.
 */
export function formatMatchResultLabel(
  match: MatchResultLabelInput,
  emptyLabel = "—",
): string {
  if (match.homeScore == null || match.awayScore == null) {
    return emptyLabel;
  }
  const base = `${match.homeScore}:${match.awayScore}`;
  if (
    match.decidedBy === "penalties" &&
    match.homePenalties != null &&
    match.awayPenalties != null
  ) {
    return `${base} (${match.homePenalties}:${match.awayPenalties} n.E.)`;
  }
  return base;
}
