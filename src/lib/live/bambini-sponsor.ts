import type { TournamentSponsors } from "@/types/partner";
import type { TournamentMatchRecord } from "@/types/schedule";

export const BAMBINI_BANNER_MS = 8_000;
export const BAMBINI_EVENT_MAX_AGE_MS = 120_000;
export const BAMBINI_SNAPSHOT_MAX_AGE_MS = 150_000;
export const BAMBINI_MANUAL_COOLDOWN_MS = 15_000;

export type BambiniSponsorSettings = {
  enabled: boolean;
  autoStart: boolean;
  autoHalf: boolean;
  autoBreak: boolean;
  sponsorId: string | null;
  manualAt: string | null;
};
export type BambiniSponsorSnapshot = { fields: Record<string, BambiniSponsorSettings> };
export type BambiniSponsorTrigger = "kickoff" | "half" | "break" | "manual";
export type BambiniSponsorEvent = { key: string; trigger: BambiniSponsorTrigger; at: number };

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isBambiniSponsorId = (v: unknown): v is string => typeof v === "string" && uuid.test(v);
const time = (v: unknown) => typeof v === "string" ? Date.parse(v) : NaN;

export function parseBambiniSponsorSettings(value: unknown): BambiniSponsorSettings | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Partial<BambiniSponsorSettings>;
  if (typeof v.enabled !== "boolean" || typeof v.autoStart !== "boolean" ||
    typeof v.autoHalf !== "boolean" || typeof v.autoBreak !== "boolean" ||
    !(v.sponsorId === null || isBambiniSponsorId(v.sponsorId)) ||
    !(v.manualAt === null || Number.isFinite(time(v.manualAt)))) return null;
  return { enabled: v.enabled, autoStart: v.autoStart, autoHalf: v.autoHalf,
    autoBreak: v.autoBreak, sponsorId: v.sponsorId, manualAt: v.manualAt ?? null };
}

export function parseBambiniSponsorSnapshot(value: unknown, allowedFieldIds: readonly string[]): BambiniSponsorSnapshot | null {
  if (!value || typeof value !== "object") return null;
  const raw = (value as { fields?: unknown }).fields;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const allowed = new Set(allowedFieldIds.filter(isBambiniSponsorId));
  const fields: Record<string, BambiniSponsorSettings> = {};
  for (const [fieldId, entry] of Object.entries(raw)) {
    if (!allowed.has(fieldId)) continue;
    const parsed = parseBambiniSponsorSettings(entry);
    if (parsed) fields[fieldId] = parsed;
  }
  return { fields };
}

export function resolveBambiniSponsor(settings: BambiniSponsorSettings, sponsors: TournamentSponsors) {
  if (!settings.enabled) return null;
  if (settings.sponsorId === null) return sponsors.mainSponsor;
  return [sponsors.mainSponsor, ...sponsors.partners].find(p => p?.id === settings.sponsorId) ?? null;
}

export function latestCompletedOnField(matches: readonly TournamentMatchRecord[], fieldId: string) {
  return matches.filter(m => m.fieldId === fieldId && m.status === "completed" && Number.isFinite(time(m.actualEndedAt)))
    .sort((a, b) => time(b.actualEndedAt) - time(a.actualEndedAt))[0] ?? null;
}

// Use existing local game countdown for elapsed/paused; kickoff and break are
// official server timestamps. Only a recent event from this exact field may show.
export function bambiniSponsorEvent(input: {
  fieldId: string; settings: BambiniSponsorSettings;
  match: Pick<TournamentMatchRecord, "id" | "fieldId" | "status" | "actualStartedAt" | "actualEndedAt" | "durationMinutes"> | null;
  elapsedSeconds: number | null; paused: boolean; now: number; snapshotAt: string;
}): BambiniSponsorEvent | null {
  const { fieldId, settings: s, match, elapsedSeconds, paused, now } = input;
  const snapAge = now - time(input.snapshotAt);
  if (!s.enabled || !Number.isFinite(snapAge) || snapAge < -2000 || snapAge > BAMBINI_SNAPSHOT_MAX_AGE_MS) return null;
  const candidates: BambiniSponsorEvent[] = [];
  const add = (trigger: BambiniSponsorTrigger, key: string, at: number, maxAge = BAMBINI_EVENT_MAX_AGE_MS) => {
    const age = now - at;
    if (Number.isFinite(age) && age >= -2000 && age < maxAge) candidates.push({ trigger, key: fieldId + ":" + key, at });
  };
  if (s.manualAt) add("manual", "manual:" + s.manualAt, time(s.manualAt));
  if (match?.fieldId === fieldId) {
    const started = time(match.actualStartedAt);
    if (match.status === "live" && Number.isFinite(started)) {
      if (s.autoStart && !paused) add("kickoff", "kickoff:" + match.id + ":" + match.actualStartedAt, started);
      const half = match.durationMinutes * 30;
      // Do not retrospectively announce old half-times, paused clocks or overtime.
      if (s.autoHalf && !paused && elapsedSeconds !== null && half > 0 &&
          elapsedSeconds >= half && elapsedSeconds < half + BAMBINI_BANNER_MS / 1000 &&
          elapsedSeconds < match.durationMinutes * 60) {
        add("half", "half:" + match.id + ":" + match.actualStartedAt, now - (elapsedSeconds - half) * 1000, BAMBINI_BANNER_MS);
      }
    } else if (match.status === "completed" && s.autoBreak && Number.isFinite(started)) {
      const ended = time(match.actualEndedAt);
      if (ended >= started) add("break", "break:" + match.id + ":" + match.actualEndedAt, ended);
    }
  }
  return candidates.sort((a,b) => b.at - a.at)[0] ?? null;
}
