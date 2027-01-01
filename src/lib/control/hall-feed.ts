import type { TournamentFieldRecord, TournamentMatchRecord } from "@/types/schedule";
import type { TournamentSponsors } from "@/types/partner";
import type { GoalTickerSnapshot } from "@/lib/live/goal-ticker";
import type { LiveTeamRef } from "@/lib/live/live-standings";

export const HALL_POLL_MS = 3_000;
export const HALL_METADATA_MS = 60_000;
export const HALL_STALE_MS = 20_000;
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

export function hallRetryDelay(failures: number, retryAfter: string | null, now: number): number {
  const numeric = retryAfter && /^\d+(?:\.\d+)?$/.test(retryAfter.trim()) ? Number(retryAfter)*1000 : NaN;
  const date = retryAfter ? Date.parse(retryAfter)-now : NaN;
  const retry = Number.isFinite(numeric) ? numeric : Number.isFinite(date) ? date : 0;
  return Math.max(Math.min(60_000, 5_000 * 2 ** Math.min(4, Math.max(0, failures-1))), retry, 0);
}

