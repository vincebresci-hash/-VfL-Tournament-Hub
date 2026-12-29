// Local-only design model. No database or helper session is used by this preview.
export const SPONSOR_DISPLAY_MS = 8_000;
export const MANUAL_COOLDOWN_MS = 15_000;
export const DEMO_MATCH_SECONDS = 9 * 60;

export type SponsorMode = "main" | "schuler" | "jako" | "attinger";
export type SponsorTrigger = "manual" | "kickoff" | "half" | "break";
export type SponsorSettings = { enabled: boolean; autoStart: boolean; autoHalf: boolean; autoBreak: boolean; sponsor: SponsorMode };
export type DemoField = {
  id: string;
  matchNumber: number;
  elapsed: number;
  phase: "playing" | "paused" | "break";
  kickoffSeen: boolean;
  halfSeen: boolean;
  breakSeen: boolean;
  settings: SponsorSettings;
  lastManualAt: number | null;
  banner: { trigger: SponsorTrigger; sponsorId: Exclude<SponsorMode, "main">; startsAt: number; endsAt: number } | null;
};

export function createDemoField(id: string, now?: number): DemoField {
  const field: DemoField = {
    id, matchNumber: 1, elapsed: 0, phase: "playing", kickoffSeen: false, halfSeen: false, breakSeen: false,
    settings: { enabled: true, autoStart: true, autoHalf: true, autoBreak: true, sponsor: "main" },
    lastManualAt: null, banner: null,
  };
  return now === undefined ? field : presentKickoff(field, now);
}

export function visibleSponsor(field: DemoField, now: number) {
  return field.settings.enabled && field.banner && now < field.banner.endsAt ? field.banner : null;
}

function announce(field: DemoField, trigger: SponsorTrigger, now: number): DemoField {
  // An automatic match boundary replaces an earlier banner instead of stacking it.
  // Manual requests remain blocked while a banner is visible.
  if (!field.settings.enabled || (trigger === "manual" && visibleSponsor(field, now))) return field;
  return { ...field, banner: {
    trigger, sponsorId: field.settings.sponsor === "main" ? "schuler" : field.settings.sponsor,
    startsAt: now, endsAt: now + SPONSOR_DISPLAY_MS,
  } };
}

export function presentKickoff(field: DemoField, now: number): DemoField {
  if (field.kickoffSeen || field.phase !== "playing" || field.elapsed !== 0) return field;
  const started = { ...field, kickoffSeen: true };
  return started.settings.autoStart ? announce(started, "kickoff", now) : started;
}

export function manualWaitSeconds(field: DemoField, now: number) {
  return Math.max(0, Math.ceil(Math.max(
    field.lastManualAt === null ? 0 : field.lastManualAt + MANUAL_COOLDOWN_MS - now,
    visibleSponsor(field, now) ? field.banner!.endsAt - now : 0,
  ) / 1000));
}

export function presentSponsor(field: DemoField, now: number): DemoField {
  if (!field.settings.enabled || manualWaitSeconds(field, now)) return field;
  return announce({ ...field, lastManualAt: now }, "manual", now);
}

export function advanceDemoField(field: DemoField, seconds: number, now: number): DemoField {
  if (field.phase !== "playing" || !Number.isFinite(seconds) || seconds <= 0) return field;
  const elapsed = Math.min(DEMO_MATCH_SECONDS, field.elapsed + Math.floor(seconds));
  let next = { ...field, elapsed };
  if (!field.halfSeen && field.elapsed < DEMO_MATCH_SECONDS / 2 && elapsed >= DEMO_MATCH_SECONDS / 2) {
    next = { ...next, halfSeen: true };
    if (elapsed < DEMO_MATCH_SECONDS && next.settings.autoHalf) next = announce(next, "half", now);
  }
  if (elapsed >= DEMO_MATCH_SECONDS) {
    next = { ...next, phase: "break" };
    if (!next.breakSeen) {
      next = { ...next, breakSeen: true };
      if (next.settings.autoBreak) next = announce(next, "break", now);
    }
  }
  return next;
}

export function updateSponsorSettings(field: DemoField, patch: Partial<SponsorSettings>): DemoField {
  const settings = { ...field.settings, ...patch };
  return { ...field, settings, banner: settings.enabled ? field.banner : null };
}

export function nextDemoMatch(field: DemoField, now: number): DemoField {
  return presentKickoff({ ...field, matchNumber: field.matchNumber + 1, elapsed: 0, phase: "playing", kickoffSeen: false, halfSeen: false, breakSeen: false, banner: null }, now);
}
