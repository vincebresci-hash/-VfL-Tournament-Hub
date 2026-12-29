import type { HelperFieldView } from "@/lib/db/helper-field-queries";

/** Only the first scheduled match on an idle, authorized field is eligible.
 * A cohort shares an exact scheduled kick-off and phase. Never silently
 * substitute a later fixture or a different round. The RPC rechecks all constraints.
 */
export function helperTogetherStartCandidate(views: readonly HelperFieldView[]) {
  const groups = new Map<string, {
    kickoff: string;
    phase: "group" | "knockout";
    matches: {fieldId: string;fieldName: string;matchId: string;expectedRowVersion: number;home: string;away: string}[];
  }>();
  for (const view of views) {
    if (view.matches.some(m => m.status === "live")) continue;
    const match = view.matches.find(m => m.status === "scheduled");
    if (!match?.scheduledAt || match.actualStartedAt || match.homeIsPlaceholder || match.awayIsPlaceholder) continue;
    const timestamp = Date.parse(match.scheduledAt);
    if (!Number.isFinite(timestamp)) continue;
    const kickoff = new Date(timestamp).toISOString();
    const key = match.phase + ":" + kickoff;
    const group = groups.get(key) ?? {kickoff,phase:match.phase,matches:[]};
    group.matches.push({
      fieldId:view.fieldId,fieldName:view.fieldName,matchId:match.id,expectedRowVersion:match.rowVersion,
      home:match.homeLabel,away:match.awayLabel,
    });
    groups.set(key,group);
  }
  // Start the earliest *next* cohort only, never reach ahead to a later slot.
  const sorted = [...groups.values()].sort((a,b) =>
    Number(a.phase === "knockout") - Number(b.phase === "knockout") || a.kickoff.localeCompare(b.kickoff));
  const cohort = sorted[0];
  return cohort && cohort.matches.length >= 2 && cohort.matches.length <= 12 ? cohort : null;
}
