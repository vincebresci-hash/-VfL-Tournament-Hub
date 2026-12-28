import type { TournamentSponsors, PublicPartner } from "@/types/partner";

export type GoalSponsorMode = "main" | "fixed" | "rotate" | "none";
export type GoalTickerSettings = { animation: boolean; history: boolean; sponsor_mode: GoalSponsorMode; sponsor_ids: string[] };
export type GoalEvent = { id: number; side: "home" | "away"; home: number; away: number; recordedAt: string; elapsedSeconds: number };
export type GoalSponsorOverride = Pick<GoalTickerSettings,"sponsor_mode"|"sponsor_ids">;
export type GoalTickerSnapshot = { fieldOverrides?: Record<string,GoalSponsorOverride>; settings: GoalTickerSettings; disabledFieldIds: string[]; matches: Record<string, GoalEvent[]> };
export const DEFAULT_GOAL_TICKER: GoalTickerSettings = { animation: false, history: false, sponsor_mode: "main", sponsor_ids: [] };
const isMode = (v: unknown): v is GoalSponsorMode => v === "main" || v === "fixed" || v === "rotate" || v === "none";
export function parseGoalTickerSettings(value: unknown): GoalTickerSettings | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Partial<GoalTickerSettings>;
  if (typeof v.animation !== "boolean" || typeof v.history !== "boolean" || !isMode(v.sponsor_mode) ||
      !Array.isArray(v.sponsor_ids) || !v.sponsor_ids.every(id => typeof id === "string")) return null;
  return { animation: v.animation, history: v.history, sponsor_mode: v.sponsor_mode, sponsor_ids: [...new Set(v.sponsor_ids)].slice(0,32) };
}
function isGoal(value: unknown): value is GoalEvent {
  if (!value || typeof value !== "object") return false;
  const v = value as GoalEvent;
  return Number.isSafeInteger(v.id) && v.id > 0 && (v.side === "home" || v.side === "away") &&
    Number.isInteger(v.home) && v.home >= 0 && Number.isInteger(v.away) && v.away >= 0 &&
    typeof v.recordedAt === "string" && Number.isFinite(Date.parse(v.recordedAt)) &&
    Number.isInteger(v.elapsedSeconds) && v.elapsedSeconds >= 0;
}
export function parseGoalTickerSnapshot(value: unknown): GoalTickerSnapshot | null {
  if (!value || typeof value !== "object") return null;
  const v = value as GoalTickerSnapshot;
  const settings = parseGoalTickerSettings(v.settings);
  if (!settings || !(settings.animation || settings.history) || !Array.isArray(v.disabledFieldIds) ||
      !v.disabledFieldIds.every(id=>typeof id==="string") || !v.matches || typeof v.matches !== "object" || Array.isArray(v.matches)) return null;
  const matches = Object.fromEntries(Object.entries(v.matches).filter(([,events]) => Array.isArray(events) && events.every(isGoal)));
  const fieldOverrides = Object.fromEntries(Object.entries(v.fieldOverrides ?? {}).flatMap(([field,override])=>{
    const parsed=parseGoalTickerSettings({...override,animation:settings.animation,history:settings.history});
    return parsed?[[field,{sponsor_mode:parsed.sponsor_mode,sponsor_ids:parsed.sponsor_ids}] as const]:[];
  }));
  return { settings, disabledFieldIds: v.disabledFieldIds, matches, fieldOverrides };
}
export function goalTickerForMatch(snapshot: GoalTickerSnapshot | null | undefined, fieldId: string | null, matchId: string, home: number | null, away: number | null): GoalEvent[] {
  if (!snapshot || !fieldId || snapshot.disabledFieldIds.includes(fieldId)) return [];
  const events = snapshot.matches[matchId] ?? [];
  const last = events.at(-1);
  // A snapshot read may straddle a score change; never render inconsistent goals.
  return last && last.home === home && last.away === away ? events : [];
}
export function goalSponsor(settings: GoalTickerSettings, sponsors: TournamentSponsors, ordinal: number): PublicPartner | null {
  if (settings.sponsor_mode === "none") return null;
  if (settings.sponsor_mode === "main") return sponsors.mainSponsor;
  const assigned = [sponsors.mainSponsor, ...sponsors.partners].filter((p): p is PublicPartner => !!p);
  const selected = settings.sponsor_ids.map(id => assigned.find(p=>p.id===id)).filter((p): p is PublicPartner=>!!p);
  return selected.length ? selected[settings.sponsor_mode==="rotate" ? Math.max(0,ordinal)%selected.length : 0] : null;
}

export function goalTickerFieldSettings(snapshot: GoalTickerSnapshot, fieldId: string): GoalTickerSettings {
  return {...snapshot.settings,...snapshot.fieldOverrides?.[fieldId]};
}
