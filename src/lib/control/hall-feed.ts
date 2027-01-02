import type { TournamentFieldRecord, TournamentMatchRecord } from "@/types/schedule";
import type { TournamentSponsors } from "@/types/partner";
import type { GoalTickerSnapshot } from "@/lib/live/goal-ticker";
import type { LiveTeamRef } from "@/lib/live/live-standings";

export const HALL_POLL_MS = 3_000;
export const HALL_METADATA_MS = 60_000;
// A brief interrupted poll must not blank the projected clock. Only the
// last confirmed clock anchor may bridge an outage, and only for 45 seconds.
export const HALL_WARNING_MS = 12_000;
export const HALL_STALE_MS = 45_000;
export type HallFeedHealth = "fresh" | "recovering" | "delayed" | "expired" | "missing";

export function hallFeedHealth(generatedAt: string | null, now: number, failed: boolean): HallFeedHealth {
  if (!generatedAt) return "missing";
  const age = now - Date.parse(generatedAt);
  if (!Number.isFinite(age) || age < -5_000 || age >= HALL_STALE_MS) return "expired";
  if (age >= HALL_WARNING_MS) return "delayed";
  return failed ? "recovering" : "fresh";
}

/** Optional roster/sponsor refreshes must yield to the score polling loop.
 * Bootstrap and normal score reads keep the existing nine-second allowance. */
export function hallRequestTimeout(full: boolean, hasSnapshot: boolean): number {
  return full && hasSnapshot ? 5_000 : 9_000;
}
export type HallStandingGroup = { id: string | null; name: string; memberIds: string[] };
export type HallStandingConfig = { groups: HallStandingGroup[]; knockoutCutoff: 4 | 8 | 16 | null; matchesPerTeam: number | null };
export type HallMetadata = {
  fields: TournamentFieldRecord[];
  teamMapEntries: [string, LiveTeamRef][];
  sponsors: TournamentSponsors;
  standings?: HallStandingConfig;
};
export type HallUpdate = {
  version: 1;
  tournamentId: string;
  tournamentName: string;
  scoring: boolean;
  generatedAt: string;
  matches: TournamentMatchRecord[];
  goalTicker: GoalTickerSnapshot | null;
  metadata?: HallMetadata;
};
export type HallSnapshot = HallUpdate & { metadata: HallMetadata };

export function mergeHallUpdate(previous: HallSnapshot | null, value: unknown, tournamentId: string): HallSnapshot | null {
  if (!value || typeof value !== "object") return null;
  const next = value as HallUpdate;
  if (next.version !== 1 || next.tournamentId !== tournamentId ||
      typeof next.tournamentName !== "string" || typeof next.scoring !== "boolean" ||
      !Number.isFinite(Date.parse(next.generatedAt)) || !Array.isArray(next.matches) ||
      next.matches.some(m => !m || typeof m.id !== "string" || m.tournamentId !== tournamentId)) return null;
  if (previous && Date.parse(next.generatedAt) <= Date.parse(previous.generatedAt)) return previous;
  const metadata = next.metadata ?? previous?.metadata;
  if (!metadata || !Array.isArray(metadata.fields) || !Array.isArray(metadata.teamMapEntries) ||
      !metadata.sponsors || !Array.isArray(metadata.sponsors.partners) ||
      metadata.fields.some(f => !f || f.tournamentId !== tournamentId) ||
      metadata.teamMapEntries.some(entry => !Array.isArray(entry) || typeof entry[0] !== "string" || !entry[1] || typeof entry[1].label !== "string")) return null;
  return { ...next, metadata };
}

export function asHallGoalFeed(snapshot: HallSnapshot | null) {
  return snapshot ? { generatedAt: snapshot.generatedAt, sponsors: snapshot.metadata.sponsors,
    data: { stage: { matches: snapshot.matches }, goalTicker: snapshot.goalTicker } } : null;
}

export function hallRetryAfterMs(retryAfter: string | null, now: number): number {
  const numeric = retryAfter && /^\d+(?:\.\d+)?$/.test(retryAfter.trim()) ? Number(retryAfter)*1000 : NaN;
  const date = retryAfter ? Date.parse(retryAfter)-now : NaN;
  const retry = Number.isFinite(numeric) ? numeric : Number.isFinite(date) ? date : 0;
  return Math.max(retry, 0);
}

/** Retry a transient network error quickly, but back off on repeated errors.
 * A rate limit and every server Retry-After always take precedence. */
export function hallRetryDelay(failures: number, retryAfter: string | null, now: number, rateLimited = false): number {
  const backoff = Math.min(60_000, HALL_POLL_MS * 2 ** Math.min(5, Math.max(0, failures-1)));
  return Math.max(backoff, rateLimited ? 5_000 : 0, hallRetryAfterMs(retryAfter,now));
}

