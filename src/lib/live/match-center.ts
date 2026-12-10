import type { TournamentMatchRecord } from "@/types/schedule";

export const LIVE_TYPO = {
  display: "font-display text-4xl font-bold tracking-wide uppercase sm:text-5xl lg:text-6xl",
  title: "font-display text-2xl font-bold tracking-wide uppercase sm:text-3xl",
  section: "font-display text-lg font-bold tracking-wide text-ink uppercase sm:text-xl",
  body: "text-[15px] leading-6 text-ink sm:text-base",
  meta: "text-[12px] leading-5 tracking-[0.04em] text-muted sm:text-[13px]",
  badge: "inline-flex h-7 items-center gap-1.5 px-2.5 text-[11px] font-semibold tracking-[0.12em] uppercase",
} as const;

export const LIVE_LOGO_SIZE = {
  /** Compact table / Spielplan rows (~20–24px). */
  xs: 24,
  sm: 32,
  md: 40,
  lg: 48,
} as const;

export type LiveLogoSize = keyof typeof LIVE_LOGO_SIZE;

export type MatchCardVariant = "live" | "next" | "completed";

export type PrimaryMatchMoment =
  | { kind: "live"; match: TournamentMatchRecord }
  | { kind: "next"; match: TournamentMatchRecord }
  | { kind: "none"; match: null };

/**
 * Public/helper schedule order (all competition formats):
 * 1) Group/liga before knockout (KO must not jump ahead of open league games,
 *    including when KO rows carry stale/wrong calendar dates).
 * 2) Planned kickoff time within the phase.
 * 3) sortOrder as stable tie-break.
 */
export type ScheduleOrderFields = {
  phase?: string | null;
  scheduledAt?: string | null;
  sortOrder?: number | null;
};

export function compareMatchesForScheduleOrder(
  a: ScheduleOrderFields,
  b: ScheduleOrderFields,
) {
  const phaseRank = (phase: string | null | undefined) =>
    phase === "knockout" ? 1 : 0;
  const byPhase = phaseRank(a.phase) - phaseRank(b.phase);
  if (byPhase !== 0) return byPhase;
  const aKey = a.scheduledAt ?? `9999-${String(a.sortOrder ?? 0).padStart(4, "0")}`;
  const bKey = b.scheduledAt ?? `9999-${String(b.sortOrder ?? 0).padStart(4, "0")}`;
  const byTime = aKey.localeCompare(bKey);
  if (byTime !== 0) return byTime;
  return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
}

export function matchSortAsc(a: TournamentMatchRecord, b: TournamentMatchRecord) {
  return compareMatchesForScheduleOrder(a, b);
}

function matchSortDesc(a: TournamentMatchRecord, b: TournamentMatchRecord) {
  return matchSortAsc(b, a);
}

export function selectPrimaryMatchMoment(
  matches: TournamentMatchRecord[],
): PrimaryMatchMoment {
  const eligible = matches.filter((match) => match.status !== "cancelled");
  const live = eligible.filter((match) => match.status === "live").sort(matchSortAsc);
  if (live[0]) {
    return { kind: "live", match: live[0] };
  }

  const next = eligible.filter((match) => match.status === "scheduled").sort(matchSortAsc);
  if (next[0]) {
    return { kind: "next", match: next[0] };
  }

  return { kind: "none", match: null };
}

export function selectLiveMatches(matches: TournamentMatchRecord[]) {
  return matches.filter((match) => match.status === "live").sort(matchSortAsc);
}

export function selectOtherLiveMatches(
  matches: TournamentMatchRecord[],
  primaryId: string | null,
) {
  return selectLiveMatches(matches).filter((match) => match.id !== primaryId);
}

export function selectNextMatches(
  matches: TournamentMatchRecord[],
  primaryId: string | null,
  limit = 5,
) {
  return matches
    .filter((match) => match.status === "scheduled" && match.id !== primaryId)
    .sort(matchSortAsc)
    .slice(0, limit);
}

/**
 * Label for "Kommende Partien ab …" — always the next open match kickoff,
 * never the tournament wall-clock start (which can be earlier than the next fixture).
 */
export function upcomingMatchesFromLabel(
  nextMatches: readonly TournamentMatchRecord[],
  formatClock: (iso: string | null | undefined) => string | null,
): string | null {
  const first = nextMatches[0];
  if (!first?.scheduledAt) return null;
  return formatClock(first.scheduledAt);
}

export function selectRecentResults(matches: TournamentMatchRecord[], limit = 5) {
  return matches
    .filter((match) => match.status === "completed")
    .sort(matchSortDesc)
    .slice(0, limit);
}

export function matchCardVariantFor(match: TournamentMatchRecord): MatchCardVariant {
  if (match.status === "live") {
    return "live";
  }
  if (match.status === "completed") {
    return "completed";
  }
  return "next";
}

export function formatUpdatedAgo(iso: string | null | undefined, now = new Date()) {
  if (!iso) {
    return null;
  }
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) {
    return null;
  }
  const diffMs = Math.max(0, now.getTime() - then.getTime());
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) {
    return "Gerade eben synchronisiert";
  }
  if (minutes === 1) {
    return "Letzte Synchronisierung vor 1 Min.";
  }
  if (minutes < 60) {
    return `Letzte Synchronisierung vor ${minutes} Min.`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours === 1) {
    return "Letzte Synchronisierung vor 1 Std.";
  }
  return `Letzte Synchronisierung vor ${hours} Std.`;
}

/** Empty primary-moment copy from match statuses only (no invented live state). */
export function primaryMomentEmptyCopy(input: {
  hasLive: boolean;
  hasScheduled: boolean;
  hasCompleted: boolean;
  startTimeLabel: string | null;
}): { title: string; body: string } {
  if (!input.hasLive && !input.hasScheduled && input.hasCompleted) {
    return {
      title: "Turniertag beendet",
      body: "Der Turniertag ist beendet. Alle Ergebnisse und Platzierungen findest du hier.",
    };
  }

  if (!input.hasLive && input.hasScheduled && input.hasCompleted) {
    return {
      title: "Pause zwischen den Spielen",
      body: "Gerade läuft kein Spiel. Die nächsten Partien und letzten Ergebnisse findest du weiter unten.",
    };
  }

  if (!input.hasLive && input.hasScheduled) {
    return {
      title: "Turniertag",
      body: "Aktuell läuft kein Spiel. Die kommenden Partien findest du weiter unten.",
    };
  }

  if (input.startTimeLabel) {
    return {
      title: "Spielplan",
      body: `Der Spielplan startet um ${input.startTimeLabel}.`,
    };
  }

  return {
    title: "Spielplan",
    body: "Noch keine Ergebnisse – sie erscheinen hier während des Turniers.",
  };
}

export function mapsSearchUrl(location: string | null | undefined, address: string | null | undefined) {
  const query = [address?.trim(), location?.trim()].filter(Boolean).join(", ");
  if (!query) {
    return null;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function nextMatchForParticipant(
  matches: TournamentMatchRecord[],
  participantId: string,
) {
  const upcoming = matches
    .filter((match) => match.status === "scheduled" || match.status === "live")
    .filter((match) => {
      const home = match.homeApplicationId ?? match.homeExternalTeamId;
      const away = match.awayApplicationId ?? match.awayExternalTeamId;
      return home === participantId || away === participantId;
    })
    .sort(matchSortAsc);
  return upcoming[0] ?? null;
}
