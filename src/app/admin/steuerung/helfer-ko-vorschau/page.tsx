import { notFound } from "next/navigation";
import { requireTournamentsView } from "@/lib/rbac/action-access";
import { HelperKnockoutPreparationPanel } from "@/components/helper/HelperKnockoutPreparationPanel";
import type { HelperKnockoutPreparation } from "@/lib/control/helper-knockout-preparation";

export const dynamic = "force-dynamic";
export const metadata = { title: "Helfer-Vorschau · K.-o.-Vorbereitung", robots: { index: false, follow: false } };

/** Visual acceptance with synthetic data only. This route does not exist on Production. */
export default async function HelperKnockoutPreviewPage() {
  if (process.env.VERCEL_ENV !== "preview") notFound();
  const access = await requireTournamentsView();
  if (access.error) notFound();
  const now = new Date();
  const common = {
    cutoff: 8, roundLabel: "Viertelfinale", leagueComplete: true, leagueCompleted: 22,
    leagueExpected: 22, qualifiedCount: 8, assignedCount: 0,
    scopedSlotCount: 8, scopedAssignedCount: 0, canFillScoped: true,
    status: "ready", message: "Die Ligaphase ist abgeschlossen. Noch freie Qualifikationsplätze können übernommen werden.",
  } satisfies HelperKnockoutPreparation;
  const assigned: HelperKnockoutPreparation = {
    ...common, assignedCount: 8, scopedAssignedCount: 8, canFillScoped: false,
    status: "assigned", message: "Alle qualifizierten Mannschaften sind eingesetzt. Paarungen bei Bedarf prüfen.",
  };
  return (
    <div data-helper-theme="true" className="mx-auto max-w-3xl space-y-5 rounded-xl bg-helper-page-surface p-3 sm:p-5">
      <div className="rounded-xl border border-helper-line bg-helper-card p-4">
        <h1 className="font-display text-2xl font-bold text-helper-heading">Helfer-Vorschau · U15</h1>
        <p className="mt-1 text-[13px] text-helper-muted">Fiktive Testdaten zur Sichtabnahme. Kein Helfer-Token, kein Zugriff auf Turnierspiele und keine Schreibaktionen.</p>
      </div>
      <HelperKnockoutPreparationPanel model={common} writesEnabled previewReadOnly
        accessExpiresAt={new Date(now.getTime() + 2 * 60 * 60 * 1000).toISOString()}
        serverNowIso={now.toISOString()} pairingsHref="#beispiel-paarungen" />
      <HelperKnockoutPreparationPanel model={assigned} writesEnabled previewReadOnly
        accessExpiresAt={new Date(now.getTime() + 2 * 60 * 60 * 1000).toISOString()}
        serverNowIso={now.toISOString()} pairingsHref="#beispiel-paarungen" />
      <section id="beispiel-paarungen" className="rounded-xl border border-helper-line bg-helper-card p-4">
        <h2 className="font-display text-xl font-bold text-helper-heading">Beispielpaarungen</h2>
        <ul className="mt-3 grid gap-2 text-[14px] text-helper-ink">
          {[[1,8],[4,5],[2,7],[3,6]].map(([home, away], i) => <li key={home} className="rounded-xl border border-helper-line bg-helper-surface px-3 py-2">Viertelfinale {i + 1} · Platz {home} – Platz {away}</li>)}
        </ul>
        <p className="mt-3 text-[12px] text-helper-muted">Im echten Helfer-Link befinden sich die Bearbeitungsfelder direkt in den jeweiligen Spielkarten.</p>
      </section>
    </div>
  );
}
