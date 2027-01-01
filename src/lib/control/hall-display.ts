import { computeMatchCountdown, formatRegulationClock, type MatchCountdown } from "@/lib/control/match-countdown";
import { displayPenaltyScore } from "@/lib/control/live-score-display";
import { goalSponsor, goalTickerFieldSettings, goalTickerForMatch, parseGoalTickerSnapshot } from "@/lib/live/goal-ticker";
import type { TournamentFieldRecord, TournamentMatchRecord } from "@/types/schedule";
import type { PublicPartner, TournamentSponsors } from "@/types/partner";

export type HallField = { field: TournamentFieldRecord; match: TournamentMatchRecord | null; nextMatch: TournamentMatchRecord | null };
export type HallProgress = { percent: number; tone: "green" | "yellow" | "red" };
export type HallClock = { label: string; value: string; running: boolean; shared: boolean; finalThirty: boolean; progress: HallProgress | null };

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
  if (!first) return { label: "Uhrzeit", value: new Date(now).toLocaleTimeString("de-DE", {timeZone:"Europe/Berlin",hour:"2-digit",minute:"2-digit",second:"2-digit"}), running: false, shared: false, finalThirty: false, progress: null };
  // Only advertise a shared clock if all live games have the same actual end
  // anchor, not merely the same rounded remaining seconds.
  const end = (m: TournamentMatchRecord) => Date.parse(m.actualStartedAt ?? "") + m.durationMinutes*60_000 + Math.max(0,m.pauseTotalSeconds ?? 0)*1000;
  const shared = clocks.length > 1 && clocks.length === fields.filter(f => f.match?.status === "live").length &&
    clocks.every(({match,clock}) => !clock.isPaused && clock.remainingSeconds > 0 && match.durationMinutes === first.match.durationMinutes && end(match) === end(first.match));
  const label = shared ? "Gemeinsame Restzeit" :
    first.field.name + (first.clock.isPaused ? " · Pause" : first.clock.remainingSeconds === 0 ? " · Spielende ausstehend" : " · Restzeit");
  return { label, value: formatRegulationClock(first.clock), running: !first.clock.isPaused && first.clock.remainingSeconds > 0, shared, finalThirty: first.clock.remainingSeconds <= 30, progress: hallProgress(first.clock, first.match.durationMinutes) };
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

export const HALL_GOAL_DURATION_MS = 6_000;
const HALL_GOAL_MAX_AGE_MS = 75_000;
export type HallGoal = { fieldId: string; matchId: string; eventId: number; home: number; away: number; sponsor: PublicPartner | null };
export type HallGoalWindow = HallGoal & { expiresAt: number };
/** A new goal replaces only its field. Other fields retain their own expiry. */
export function mergeHallGoalWindows(previous: HallGoalWindow[], events: readonly HallGoal[], now: number): HallGoalWindow[] {
  const active = previous.filter(goal=>goal.expiresAt>now && !events.some(event=>event.fieldId===goal.fieldId));
  if (!events.length && active.length===previous.length) return previous;
  return [...active,...events.map(goal=>({...goal,expiresAt:now+HALL_GOAL_DURATION_MS}))];
}

type HallGoalFeed = {
  generatedAt: string;
  sponsors: TournamentSponsors;
  data: { stage: { matches: readonly TournamentMatchRecord[] } | null; goalTicker?: unknown };
};

/**
 * Only newly recorded, score-consistent goals in the same running match.
 * No celebration on first load, a match switch, score correction, stale response,
 * disabled field or a shootout. Never infer goals from the score alone.
 */
export function hallGoalAnnouncements(previous: HallGoalFeed | null, next: HallGoalFeed, observedAt: number): HallGoal[] {
  const snapshotAt = Date.parse(next.generatedAt);
  if (!previous || !Number.isFinite(observedAt) || !Number.isFinite(snapshotAt) ||
      !(snapshotAt > Date.parse(previous.generatedAt)) ||
      observedAt - snapshotAt > HALL_GOAL_MAX_AGE_MS || snapshotAt - observedAt > 2000) return [];
  const ticker = parseGoalTickerSnapshot(next.data.goalTicker);
  if (!ticker?.settings.animation) return [];
  const beforeTicker = parseGoalTickerSnapshot(previous.data.goalTicker);
  const oldMatches = new Map((previous.data.stage?.matches ?? []).map(m => [m.id, m]));
  return (next.data.stage?.matches ?? []).flatMap(match => {
    const fieldId = match.fieldId;
    const before = oldMatches.get(match.id);
    if (!fieldId || !before || before.fieldId !== fieldId || match.status !== "live" || before.status !== "live" ||
        !match.actualStartedAt || before.actualStartedAt !== match.actualStartedAt ||
        displayPenaltyScore(match) || displayPenaltyScore(before) ||
        match.liveHomeScore == null || match.liveAwayScore == null ||
        before.liveHomeScore == null || before.liveAwayScore == null) return [];
    const goal = goalTickerForMatch(ticker, fieldId, match.id, match.liveHomeScore, match.liveAwayScore).at(-1);
    if (!goal || goal.id <= (beforeTicker?.matches[match.id]?.at(-1)?.id ?? 0)) return [];
    const recorded = Date.parse(goal.recordedAt);
    const started = Date.parse(match.actualStartedAt);
    if (!Number.isFinite(started) || recorded < started || recorded > snapshotAt + 2000 ||
        observedAt - recorded > HALL_GOAL_MAX_AGE_MS ||
        goal.home < before.liveHomeScore || goal.away < before.liveAwayScore ||
        (goal.side === "home" ? goal.home <= before.liveHomeScore : goal.away <= before.liveAwayScore)) return [];
    return [{ fieldId, matchId: match.id, eventId: goal.id, home: goal.home, away: goal.away,
      sponsor: goalSponsor(goalTickerFieldSettings(ticker, fieldId), next.sponsors, goal.home + goal.away - 1) }];
  });
}

type HallTeam = { id: string; label: string; clubName: string; teamName: string; logoUrl: string | null };
const normalizeClub = (value: string) => value.trim().replace(/\s+/g, " ").toLocaleLowerCase("de");
function explicitTeamNumber(team: HallTeam): string | null {
  const club = normalizeClub(team.clubName);
  for (const raw of [team.teamName, team.label]) {
    const name = normalizeClub(raw);
    if (!name || name === club) continue;
    const suffix = name.startsWith(club + " ") ? name.slice(club.length + 1) : name;
    // Do not mistake club founding years or age groups such as U12 for team numbers.
    const number = suffix.match(/(?:^|[\s\-/#])([1-9][0-9]?|i{1,3}|iv|v(?:i{0,3})|ix|x)$/i)?.[1];
    if (number) return number.toUpperCase();
  }
  return null;
}

/**
 * Distinguish teams sharing the same club crest, using only existing labels.
 * An absent/ambiguous number asks the view to show the full team name instead.
 * Map entries can have aliases, so count each team id only once.
 */
export function hallNextTeamBadges(teams: Iterable<HallTeam>): Map<string, string | null> {
  const groups = new Map<string, HallTeam[]>();
  for (const team of new Map([...teams].map(team => [team.id, team])).values()) {
    if (!team.logoUrl?.trim() || !team.clubName.trim()) continue;
    const key = JSON.stringify([normalizeClub(team.clubName), team.logoUrl.trim()]);
    groups.set(key, [...(groups.get(key) ?? []), team]);
  }
  const badges = new Map<string, string | null>();
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const numbers = group.map(explicitTeamNumber);
    group.forEach((team, index) => {
      const number = numbers[index];
      badges.set(team.id, number && numbers.filter(other => other === number).length === 1 ? number : null);
    });
  }
  return badges;
}
