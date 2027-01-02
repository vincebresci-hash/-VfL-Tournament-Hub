import type { HelperFieldView, HelperMatchView } from "@/lib/db/helper-field-queries";

type Selection = {
  fieldId: string; fieldName: string; matchId: string;
  expectedRowVersion: number; home: string; away: string;
};
type Plan = {
  kickoff: string | null;
  matches: Selection[];
  waiting: { fieldId: string; fieldName: string; reason: string }[];
};
const time = (m: HelperMatchView) => m.scheduledAt ? Date.parse(m.scheduledAt) : NaN;
const compare = (a: HelperMatchView, b: HelperMatchView) =>
  Number(a.phase === "knockout") - Number(b.phase === "knockout") ||
  ((Number.isFinite(time(a)) ? time(a) : Infinity) - (Number.isFinite(time(b)) ? time(b) : Infinity)) ||
  a.sortOrder - b.sortOrder || a.id.localeCompare(b.id);

/**
 * Derive the planned cohort before checking readiness. An unavailable field,
 * unfinished previous match or empty KO pairing must never shrink a batch.
 * A deliberately smaller slot is allowed; a one-field slot uses manual start.
 * The guarded RPC independently revalidates the full authorized cohort.
 */
export function helperTogetherStartPlan(views: readonly HelperFieldView[], expectedFieldIds: readonly string[]): Plan | null {
  const scoped = views.filter(view => expectedFieldIds.includes(view.fieldId));
  const missing = expectedFieldIds.filter(id => !scoped.some(view => view.fieldId === id));
  if (missing.length) {
    return { kickoff: null, matches: [], waiting: missing.map((id) => ({
      fieldId: id,
      fieldName: scoped[0]?.grantedFields.find(field => field.id === id)?.name ?? "Feld " + (expectedFieldIds.indexOf(id) + 1),
      reason: "Felddaten nicht geladen",
    })) };
  }
  const next = scoped.flatMap(view => view.matches.filter(m => m.status === "scheduled")).sort(compare)[0];
  if (!next || !Number.isFinite(time(next))) return null;
  const slot = time(next);
  const kickoff = new Date(slot).toISOString();
  const matches: Selection[] = [];
  const waiting: Plan["waiting"] = [];
  let planned = 0;
  for (const view of scoped) {
    const cohort = view.matches.filter(m => m.status !== "cancelled" && m.phase === next.phase && time(m) === slot);
    if (!cohort.length) continue;
    planned += cohort.length;
    const match = cohort[0]!;
    const first = view.matches.filter(m => m.status === "scheduled").sort(compare)[0];
    const reason = cohort.length !== 1 ? "Mehrere Partien im gleichen Zeitfenster"
      : match.status !== "scheduled" || match.actualStartedAt ? "Partie bereits gestartet oder beendet"
      : view.matches.some(m => m.status === "live") ? "Vorheriges Spiel noch nicht beendet"
      : first?.id !== match.id ? "Vorherige Partie noch offen"
      : match.homeIsPlaceholder || match.awayIsPlaceholder ? "Paarung noch nicht vollständig"
      : null;
    if (reason) waiting.push({ fieldId: view.fieldId, fieldName: view.fieldName, reason });
    else matches.push({fieldId: view.fieldId,fieldName: view.fieldName,matchId: match.id,expectedRowVersion: match.rowVersion,home: match.homeLabel,away: match.awayLabel});
  }
  if (planned < 2 || planned > 12) return null;
  return {kickoff,matches,waiting};
}
