"use client";

import type { HelperTableSnapshot } from "@/lib/db/helper-table-snapshot";
import { liveRowQualification, qualificationRowClassName } from "@/lib/live/live-qualification";

export type HelperTableStatus = "ready" | "loading" | "offline" | "failed" | "expired";

export function HelperTableView({ snapshot, status = "ready", onRefresh, preview = false }: {
  snapshot: HelperTableSnapshot; status?: HelperTableStatus; onRefresh?: () => void; preview?: boolean;
}) {
  const { tournamentName, back, groups, qualification, cl, scoring } = snapshot;
  const unavailable = status === "offline" || status === "failed";
  const statusLabel = preview ? "Designvorschau" : unavailable ? "Letzter Datenstand" : status === "loading" ? "Aktualisiere…" : "Aktuell";
  const phaseLabel = qualification.phase === "official" ? "Qualifiziert" :
    qualification.phase === "provisional" ? "Vorläufige Qualifikationsplätze" :
    qualification.phase === "planned" ? "Qualifikation geplant" : null;
  return (
    <div id={preview ? "tabelle" : "inhalt"} className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(11,74,160,0.12),_transparent_34%),linear-gradient(180deg,var(--helper-page-bg),var(--helper-page-surface))] px-3 py-4 text-helper-ink sm:px-6 sm:py-8">
      <div className="mx-auto max-w-3xl space-y-4">
        <header className="overflow-hidden rounded-2xl bg-helper-panel p-4 text-helper-panel-ink shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-semibold tracking-[0.13em] text-brand-yellow uppercase">VfL Tournament Hub · Helfer</p>
            {status !== "expired" && <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${unavailable ? "border-amber-400/40 text-amber-200" : "border-emerald-400/35 text-emerald-200"}`}>
              <span aria-hidden="true" className="size-1.5 rounded-full bg-current"/>{statusLabel}
            </span>}
          </div>
          <h1 className="mt-3 font-display text-2xl font-bold leading-tight tracking-wide text-helper-panel-ink sm:text-3xl">{tournamentName} · Tabelle</h1>
          {status !== "expired" && <p className="mt-2 text-sm text-helper-panel-muted" data-helper-table-generated-at={snapshot.generatedAt}>
            Stand: {new Date(snapshot.generatedAt).toLocaleTimeString("de-DE", { timeZone: "Europe/Berlin" })} Uhr · Nur offiziell beendete Spiele zählen.
          </p>}
          <div className={`mt-4 grid gap-2 ${status === "expired" ? "" : "grid-cols-2"}`}>
            <a href={back} className="flex min-h-12 items-center justify-center gap-1.5 rounded-lg border border-white/25 px-2 py-2 text-center text-xs font-semibold text-helper-panel-ink hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-brand-yellow sm:text-sm">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4 shrink-0"><path d="M19 12H5m7-7-7 7 7 7"/></svg>
              Feldsteuerung
            </a>
            {status !== "expired" && <button type="button" disabled={preview || status === "loading" || status === "offline"} onClick={onRefresh} className="flex min-h-12 items-center justify-center gap-1.5 rounded-lg bg-brand-yellow px-2 py-2 text-center text-xs font-semibold text-navy hover:bg-[#ffe066] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow disabled:opacity-65 sm:text-sm">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4 shrink-0"><path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/></svg>
              Tabelle aktualisieren
            </button>}
          </div>
          {status !== "expired" && <p aria-live="polite" className="mt-3 text-xs text-helper-panel-muted">{preview ? "Fiktive Beispieldaten · keine Abrufe oder Änderungen." : status === "loading" ? "Aktualisiere…" : status === "offline" ? "Offline – letzter Tabellenstand bleibt sichtbar." : status === "failed" ? "Aktualisierung verzögert – letzter Tabellenstand bleibt sichtbar." : "Automatische Aktualisierung alle 30 Sek."}</p>}
        </header>
        {status === "expired" ? <p role="alert" className="rounded-xl border border-helper-danger-border bg-helper-danger-bg p-4 text-sm text-helper-danger-ink">Helfer-Zugang ungültig oder abgelaufen. Bitte den gültigen QR-Code öffnen.</p> : <>
          {!scoring ? <p className="rounded-xl bg-helper-card p-4">Dieses Turnier wird ohne Wertung gespielt.</p> : !groups.length ? <p className="rounded-xl bg-helper-card p-4">Noch keine Tabelle vorhanden.</p> : null}
          {scoring && qualification.legend && <div className="rounded-xl border border-helper-line bg-helper-card p-3.5" data-helper-qualification-phase={qualification.phase}>
            {phaseLabel && <p className={`flex items-center gap-2 text-sm font-semibold ${qualification.showMarks ? "text-emerald-800 dark:text-emerald-300" : "text-helper-ink"}`}>
              <span aria-hidden="true" className={`size-2.5 rounded-full ${qualification.showMarks ? "bg-emerald-600 dark:bg-emerald-400" : "bg-helper-muted"}`}/>{phaseLabel}
            </p>}
            <p className="mt-1 text-xs leading-5 text-helper-muted">{qualification.legend}</p>
          </div>}
          {scoring && groups.map((group) => (
            <section key={group.id} className="overflow-hidden rounded-xl border border-helper-line bg-helper-card shadow-sm" aria-label={cl ? "Ligaphase" : group.name}>
              <div className="flex items-center justify-between border-b border-helper-line px-3.5 py-3.5 sm:px-5">
                <h2 className="font-display text-lg font-bold tracking-wide uppercase">{cl ? "Ligaphase" : group.name}</h2>
                <span className="text-xs text-helper-muted">{group.standings.length} Teams</span>
              </div>
              <div className="overflow-x-auto px-2 pb-2 sm:px-5">
                <table className="w-full table-fixed text-left text-[12px] tabular-nums sm:text-sm">
                  <colgroup><col className="w-7 sm:w-10"/><col/><col className="w-7 sm:w-10"/><col className="w-11 sm:w-16"/><col className="w-8 sm:w-12"/><col className="w-9 sm:w-12"/></colgroup>
                  <thead><tr className="text-[10px] font-semibold tracking-wide text-helper-muted uppercase sm:text-xs">
                    {["Pl", "Team", "Sp", "Tore", "TD", "Pkt"].map((head, index) => <th scope="col" key={head} className={`px-1 py-3 ${index > 1 ? "text-center" : ""}`}>{head}</th>)}
                  </tr></thead>
                  <tbody>{group.standings.map((row) => {
                    const mark = liveRowQualification({ rank: row.rank, model: qualification });
                    const marked = mark === "qualified" || mark === "provisional";
                    const boundary = marked && row.rank === qualification.cutoff;
                    return <tr key={row.team.id} data-helper-qualification-mark={mark} data-helper-qualification-boundary={boundary ? "true" : undefined} className={`${qualificationRowClassName(mark, boundary)} ${marked ? "dark:bg-emerald-950/45" : ""} ${boundary ? "dark:border-emerald-500" : "border-helper-line"}`}>
                      <td className="px-1 py-3 font-bold">{row.rank}</td>
                      <td className="min-w-0 px-1 py-3">
                        <div className="break-words font-medium leading-4 sm:leading-5">{row.team.label}</div>
                        {marked && <span className="mt-1 block text-[10px] font-semibold text-emerald-800 dark:text-emerald-300">{mark === "qualified" ? "Qualifiziert" : "Vorläufig"}</span>}
                        <details className="mt-1 text-[10px] text-helper-muted"><summary className="cursor-pointer">S/U/N</summary>{row.won}/{row.drawn}/{row.lost}</details>
                      </td>
                      <td className="px-1 text-center">{row.played}</td>
                      <td className="px-1 text-center whitespace-nowrap">{row.goalsFor}:{row.goalsAgainst}</td>
                      <td className="px-1 text-center">{row.goalDiff > 0 ? "+" : ""}{row.goalDiff}</td>
                      <td className="px-1 text-center font-bold">{row.points}</td>
                    </tr>;
                  })}</tbody>
                </table>
              </div>
            </section>
          ))}
        </>}
      </div>
    </div>
  );
}
