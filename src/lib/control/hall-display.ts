import { computeMatchCountdown, formatRegulationClock, type MatchCountdown } from "@/lib/control/match-countdown";
import { displayPenaltyScore } from "@/lib/control/live-score-display";
import type { TournamentFieldRecord, TournamentMatchRecord } from "@/types/schedule";
import type { PublicPartner, TournamentSponsors } from "@/types/partner";

export type HallField = { field: TournamentFieldRecord; match: TournamentMatchRecord | null; nextMatch: TournamentMatchRecord | null };
export type HallProgress = { percent: number; tone: "green" | "yellow" | "red" };
export type HallClock = { label: string; value: string; running: boolean; shared: boolean; progress: HallProgress | null };

/** Derived from the very same countdown as the digits; no timer or network of its own. */
export function hallProgress(clock: MatchCountdown | null, durationMinutes: number): HallProgress | null {
  if (!clock?.hasTimestamps || !Number.isFinite(durationMinutes) || durationMinutes <= 0 ||
      !Number.isFinite(clock.remainingSeconds)) return null;
  const percent = Math.max(0, Math.min(100, clock.remainingSeconds / (durationMinutes * 60) * 100));
  return { percent, tone: percent > 50 ? "green" : percent > 20 ? "yellow" : "red" };
}

export function hallFields(fields: readonly TournamentFieldRecord[], matches: readonly TournamentMatchRecord[]): HallField[] {
  return [...fields].sort((a,b) => a.sortOrder-b.sortOrder || a.name.localeCompare(b.name, "de")).map(field => {
    const ordered = matches.filter(m => m.fieldId === field.id).sort((a,b) =>
      (a.scheduledAt ?? "9999").localeCompare(b.scheduledAt ?? "9999") || a.sortOrder-b.sortOrder);
    const match = ordered.find(m => m.status === "live") ??
      ordered.find(m => m.status === "scheduled") ??
      ordered.filter(m => m.status === "completed").at(-1) ?? null;
    // The preview is always the next distinct scheduled match on this field.
    const nextMatch = ordered.find(m => m.status === "scheduled" && m.id !== match?.id) ?? null;
    return { field, match, nextMatch };
  });
}

export function hallMatchClock(match: TournamentMatchRecord | null, now: number): MatchCountdown | null {
  if (!match || match.status !== "live" || displayPenaltyScore(match)) return null;
  const clock = computeMatchCountdown({
    actualStartedAt: match.actualStartedAt,
    durationMinutes: match.durationMinutes,
    pauseTotalSeconds: match.pauseTotalSeconds,
    pausedAt: match.pausedAt,
  }, now);
  return clock.hasTimestamps ? clock : null;
}

export function hallClock(fields: readonly HallField[], now: number): HallClock {
  const clocks = fields.flatMap(({field,match}) => {
    const clock = hallMatchClock(match,now);
    return clock && match ? [{field,match,clock}] : [];
  });
  const first = clocks.find(entry => !entry.clock.isPaused && entry.clock.remainingSeconds > 0) ?? clocks[0];
  if (!first) return { label: "Uhrzeit", value: new Date(now).toLocaleTimeString("de-DE", {timeZone:"Europe/Berlin",hour:"2-digit",minute:"2-digit",second:"2-digit"}), running: false, shared: false, progress: null };
  // Only advertise a shared clock if all live games have the same actual end
  // anchor, not merely the same rounded remaining seconds.
  const end = (m: TournamentMatchRecord) => Date.parse(m.actualStartedAt ?? "") + m.durationMinutes*60_000 + Math.max(0,m.pauseTotalSeconds ?? 0)*1000;
  const shared = clocks.length > 1 && clocks.length === fields.filter(f => f.match?.status === "live").length &&
    clocks.every(({match,clock}) => !clock.isPaused && clock.remainingSeconds > 0 && match.durationMinutes === first.match.durationMinutes && end(match) === end(first.match));
  const label = shared ? "Gemeinsame Restzeit" :
    first.field.name + (first.clock.isPaused ? " · Pause" : first.clock.remainingSeconds === 0 ? " · Spielende ausstehend" : " · Restzeit");
  return { label, value: formatRegulationClock(first.clock), running: !first.clock.isPaused && first.clock.remainingSeconds > 0, shared, progress: hallProgress(first.clock, first.match.durationMinutes) };
}

export const HALL_SPONSOR_ROTATION_MS = 12_000;
export type HallSponsor = { sponsor: PublicPartner; main: boolean };

/** Public, tournament-assigned sponsors only. The first slide is always the main sponsor. */
export function hallSponsorAt(sponsors: TournamentSponsors | null | undefined, elapsedMs: number): HallSponsor | null {
  if (!sponsors) return null;
  const entries = [
    ...(sponsors.mainSponsor ? [{ sponsor: sponsors.mainSponsor, main: true }] : []),
    ...sponsors.partners.map(sponsor => ({ sponsor, main: false })),
  ];
  const seen = new Set<string>();
  const ordered = entries.filter(({sponsor}) => {
    if (!sponsor.id || !sponsor.name.trim() || seen.has(sponsor.id)) return false;
    seen.add(sponsor.id);
    return true;
  });
  if (!ordered.length) return null;
  const elapsed = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0;
  return ordered[Math.floor(elapsed / HALL_SPONSOR_ROTATION_MS) % ordered.length] ?? null;
}

/** Preview protection requires the existing same-origin cookie. Production stays anonymous. */
export function hallSnapshotCredentials(protectedPreview: boolean): "same-origin" | "omit" {
  return protectedPreview ? "same-origin" : "omit";
}
