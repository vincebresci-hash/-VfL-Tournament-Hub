// Deliberately limited to the one-field U16/U17 pilot, including a hard expiry.
export const PILOT_TOURNAMENT_ID = "77199b57-7b98-402a-ae66-229a1f93dc76";
export const PILOT_EXPIRES_AT = "2026-12-30T19:30:00Z";
export const MATCH_CENTER_KINDS = ["chance","big_chance","corner","free_kick"] as const;
export type MatchCenterKind = typeof MATCH_CENTER_KINDS[number];
export type MatchCenterSide = "home" | "away";
export type MatchCenterEvent = { id: string; kind: MatchCenterKind; side: MatchCenterSide; recordedAt: string };
export type MatchCenterSnapshot = { enabled: boolean; fieldId: string; matchId: string | null; startedAt: string | null; events: MatchCenterEvent[] };
export const MATCH_CENTER_LABELS: Record<MatchCenterKind,string> = { chance:"Chance", big_chance:"Großchance", corner:"Ecke", free_kick:"Freistoß" };
const weights: Record<MatchCenterKind,number> = { chance:2,big_chance:4,corner:1,free_kick:1 };
export function isPilotTournament(id: string, now = Date.now()) {
  return id === PILOT_TOURNAMENT_ID && now < Date.parse(PILOT_EXPIRES_AT);
}
export function parseMatchCenter(value: unknown): MatchCenterSnapshot | null {
  if (!value || typeof value !== "object") return null;
  const x = value as Record<string,unknown>;
  if (typeof x.enabled !== "boolean" || typeof x.fieldId !== "string" ||
      !(x.matchId === null || typeof x.matchId === "string") || !(x.startedAt === null || (typeof x.startedAt === "string" && Number.isFinite(Date.parse(x.startedAt)))) || !Array.isArray(x.events) || x.events.length > 80) return null;
  const events: MatchCenterEvent[] = [];
  for (const raw of x.events) {
    if (!raw || typeof raw !== "object") return null;
    const e = raw as Record<string,unknown>;
    if (typeof e.id !== "string" || !MATCH_CENTER_KINDS.includes(e.kind as MatchCenterKind) ||
        (e.side !== "home" && e.side !== "away") || typeof e.recordedAt !== "string" || !Number.isFinite(Date.parse(e.recordedAt))) return null;
    events.push({id:e.id,kind:e.kind as MatchCenterKind,side:e.side,recordedAt:e.recordedAt});
  }
  return {enabled:x.enabled,fieldId:x.fieldId,matchId:x.matchId,startedAt:x.startedAt,events};
}
export function matchCenterTrend(events: readonly MatchCenterEvent[], now: number) {
  const recent = events.filter(e => { const age = now-Date.parse(e.recordedAt); return age >= 0 && age <= 120_000; });
  if (recent.length < 2) return {side:null,homeShare:50,count:recent.length} as const;
  const home=recent.filter(e=>e.side==="home").reduce((n,e)=>n+weights[e.kind],0);
  const away=recent.filter(e=>e.side==="away").reduce((n,e)=>n+weights[e.kind],0);
  const share=Math.round(100*home/(home+away));
  return {side:share>=65?"home" as const:share<=35?"away" as const:null,homeShare:share,count:recent.length};
}
