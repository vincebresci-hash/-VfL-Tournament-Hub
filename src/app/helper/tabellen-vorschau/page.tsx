import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HelperTableLink } from "@/components/helper/HelperTableLink";
import { HelperTableView } from "@/components/helper/HelperTableView";
import { buildLiveQualificationModel } from "@/lib/live/live-qualification";
import type { HelperTableSnapshot } from "@/lib/db/helper-table-snapshot";
import type { LiveGroupSummary } from "@/lib/live/live-standings";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Helfertabelle · Designvorschau", robots: { index: false, follow: false }, referrer: "no-referrer" };

// Fictional data only, deliberately unavailable outside Vercel Preview.
export default async function HelperTableDesignPreview({ searchParams }: { searchParams: Promise<{ zustand?: string }> }) {
  if (process.env.VERCEL_ENV !== "preview") notFound();
  const { zustand } = await searchParams;
  const phase = zustand === "final" ? "official" : zustand === "vorstart" ? "planned" : "provisional";
  const makeGroup = (id: string, names: string[]): LiveGroupSummary => {
    const teams = names.map((label, index) => ({ id: id + index, label, clubName: label, teamName: "", logoUrl: null }));
    const stats = phase === "planned" ? names.map(() => [0,0,0,0,0]) :
      phase === "official" ? [[3,1,0,8,2],[2,1,1,6,3],[2,0,2,4,4],[1,1,2,3,6],[0,1,3,2,8]] :
        [[2,0,0,5,1],[1,1,0,3,1],[1,0,1,2,3],[0,1,1,1,2],[0,0,2,0,4]];
    return { id, name: "Gruppe " + id, teams, standings: teams.map((team, index) => {
      const [won, drawn, lost, goalsFor, goalsAgainst] = stats[index];
      return { rank: index + 1, team, won, drawn, lost, played: won + drawn + lost, goalsFor, goalsAgainst, goalDiff: goalsFor - goalsAgainst, points: 3 * won + drawn };
    }) };
  };
  const groups = [
    makeGroup("A", ["FC Eichenberg", "SV Sonnenfeld", "TSV Birkenau", "SpVgg Talheim", "FV Waldpark"]),
    makeGroup("B", ["SV Lindenau", "FC Höhenblick", "TSV Rotbach", "SG Wiesenfeld", "SC Morgenstern"]),
  ];
  const qualification = buildLiveQualificationModel({ mode: "classic-groups", cutoff: 2, standingsPlayed: groups.flatMap((g) => g.standings), phaseComplete: phase === "official" });
  const snapshot: HelperTableSnapshot = { tournamentId: "design-preview", tournamentName: "U8 – Beispielturnier", back: "#feld", generatedAt: "2026-12-27T13:20:00Z", groups, qualification, cl: false, scoring: true };
  return <main className="min-h-screen">
    <div id="feld" className="mx-auto max-w-3xl px-3 pt-4 sm:px-6">
      <div className="mb-3 rounded-xl border border-helper-line bg-helper-card p-4">
        <h2 className="font-bold">Helfer-Vorschau</h2>
        <p className="mt-1 text-sm text-helper-muted">Fiktive Mannschaften · keine Datenbank, keine Helfersitzung, keine Änderungen.</p>
        <nav className="mt-3 flex flex-wrap gap-2" aria-label="Vorschau-Zustand">
          {[["vorstart", "Vor Turnierstart"], ["laufend", "Laufende Gruppe"], ["final", "Abgeschlossen"]].map(([value, label]) => {
            const active = phase === (value === "vorstart" ? "planned" : value === "final" ? "official" : "provisional");
            return <a key={value} href={`?zustand=${value}#tabelle`} aria-current={active ? "page" : undefined} className={`rounded-lg border border-helper-line px-3 py-2 text-sm font-medium ${active ? "bg-brand-yellow text-navy" : "bg-helper-card text-helper-ink"}`}>{label}</a>;
          })}
        </nav>
      </div>
      <HelperTableLink href="#tabelle"/>
    </div>
    <HelperTableView snapshot={snapshot} preview/>
  </main>;
}
