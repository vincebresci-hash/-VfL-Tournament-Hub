/**
 * Release 7.1B — display-only score selection for live cards.
 *
 * INVARIANT (interim ≠ official):
 *   - `liveHomeScore` / `liveAwayScore` are interim values written by helper
 *     scoring. They may be SHOWN on a live card, nothing else.
 *   - `homeScore` / `awayScore` are official. They are only set by the finish
 *     RPC (status → completed) or the existing admin result flow.
 *   - Standings (`computeGroupStandings`), Champions-League qualifier fill and
 *     knockout advancement read ONLY completed matches with official scores.
 *     Nothing in this module feeds them, and nothing here ever copies an
 *     interim value into an official field.
 *
 * Pure module: no DB, no React, no server-side imports.
 */

import type { TournamentMatchRecord } from "@/types/schedule";

export type LiveScoreVariant = "live" | "next" | "completed";

export type ScoreLike = Pick<
  TournamentMatchRecord,
  | "status"
  | "homeScore"
  | "awayScore"
  | "liveHomeScore"
  | "liveAwayScore"
>;

export type OfficialScores = {
  home: number;
  away: number;
};

/**
 * Official scores of a match, or null when it is not completed or has no
 * official result. Interim values are never consulted. This is the shape
 * standings/knockout logic is allowed to rely on.
 */
export function officialScoresOnly(match: ScoreLike): OfficialScores | null {
  if (match.status !== "completed") {
    return null;
  }
  if (match.homeScore == null || match.awayScore == null) {
    return null;
  }
  return { home: match.homeScore, away: match.awayScore };
}

function interimScores(match: ScoreLike): OfficialScores | null {
  if (match.liveHomeScore == null || match.liveAwayScore == null) {
    return null;
  }
  return { home: match.liveHomeScore, away: match.liveAwayScore };
}

function formatScore(scores: OfficialScores) {
  return `${scores.home} : ${scores.away}`;
}

/**
 * Score text for a live match card.
 *
 * - `live` variant + status `live`: interim score if present, else the stored
 *   official score (legacy / admin-entered), else "–".
 * - `completed` variant (or status completed): official score only. An interim
 *   score is never promoted to an official result.
 * - otherwise: stored official score if any, else "VS" (next) / "–".
 */
export function displayScoreForLiveCard(
  match: ScoreLike,
  variant: LiveScoreVariant,
): string {
  const placeholder = variant === "next" ? "VS" : "–";

  if (variant === "completed" || match.status === "completed") {
    const official = officialScoresOnly(match);
    if (official) {
      return formatScore(official);
    }
    // Completed without official result: never fall back to interim.
    if (match.homeScore != null && match.awayScore != null) {
      return formatScore({ home: match.homeScore, away: match.awayScore });
    }
    return placeholder;
  }

  if (variant === "live" && match.status === "live") {
    const interim = interimScores(match);
    if (interim) {
      return formatScore(interim);
    }
  }

  if (match.homeScore != null && match.awayScore != null) {
    return formatScore({ home: match.homeScore, away: match.awayScore });
  }
  return placeholder;
}

/** True when the card shows an interim (not yet official) score. */
export function isInterimScoreShown(
  match: ScoreLike,
  variant: LiveScoreVariant,
): boolean {
  return (
    variant === "live" &&
    match.status === "live" &&
    interimScores(match) !== null
  );
}
