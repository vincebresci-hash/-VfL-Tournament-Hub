"use client";

import { useEffect, useRef, useState } from "react";
import type { HelperTableSnapshot } from "@/lib/db/helper-table-snapshot";
import { liveRowQualification } from "@/lib/live/live-qualification";
import { spectatorRetryDelay } from "@/lib/live/spectator-refresh-policy";

const INTERVAL_MS = 30_000;
const MIN_REQUEST_GAP_MS = 3_000;
type Status = "ready" | "loading" | "offline" | "failed" | "expired";

export function HelperTableClient({ initial }: { initial: HelperTableSnapshot }) {
  const [snapshot, setSnapshot] = useState(initial);
  const [status, setStatus] = useState<Status>("ready");
  const refreshRef = useRef<() => void>(() => {});
  const { tournamentName, back, groups, qualification, cl, scoring } = snapshot;
  const tournamentId = initial.tournamentId;

  useEffect(() => {
    let disposed = false;
    let expired = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | undefined;
    let nextAllowed = 0;
    let failures = 0;
    const visible = () => document.visibilityState === "visible";
    const eligible = () => !disposed && !expired && visible() && navigator.onLine;
    const clearTimer = () => { if (timer !== undefined) clearTimeout(timer); timer = undefined; };

    function schedule(delay = INTERVAL_MS) {
      clearTimer();
      if (!eligible() || controller) return;
      timer = setTimeout(() => { void refresh(); }, Math.max(delay, nextAllowed - Date.now(), 0));
    }

    async function refresh() {
      if (!eligible() || controller) return;
      if (Date.now() < nextAllowed) { schedule(0); return; }
      clearTimer();
      const request = new AbortController();
      controller = request;
      const timeout = setTimeout(() => request.abort(), 12_000);
      nextAllowed = Date.now() + MIN_REQUEST_GAP_MS;
      setStatus("loading");
      try {
        const response = await fetch("/helper/tabelle/daten", {
          method: "GET", credentials: "same-origin", cache: "no-store", signal: request.signal,
          headers: { Accept: "application/json" },
        });
        if (disposed) return;
        if (response.status === 401) {
          const body = await response.json();
          if (disposed) return;
          if (body.error === "invalid_access") {
            expired = true;
            setStatus("expired");
            return;
          }
        }
        if (!response.ok) {
          failures++;
          nextAllowed = Date.now() + spectatorRetryDelay(failures, response.headers.get("Retry-After"), Date.now());
          setStatus(navigator.onLine ? "failed" : "offline");
          return;
        }
        const data = await response.json() as HelperTableSnapshot;
        if (disposed) return;
        if (data.tournamentId !== tournamentId) {
          expired = true;
          setStatus("expired");
          return;
        }
        if (!Array.isArray(data.groups) || !data.qualification || !Number.isFinite(Date.parse(data.generatedAt))) {
          throw new Error("Invalid table response");
        }
        failures = 0;
        setSnapshot(data);
        setStatus(navigator.onLine ? "ready" : "offline");
      } catch {
        if (disposed) return;
        failures++;
        nextAllowed = Date.now() + spectatorRetryDelay(failures, null, Date.now());
        setStatus(navigator.onLine ? "failed" : "offline");
      } finally {
        clearTimeout(timeout);
        controller = undefined;
        schedule(failures ? 0 : INTERVAL_MS);
      }
    }

    function onVisibility() {
      if (!visible()) { clearTimer(); return; }
      if (!expired) void refresh();
    }
    function onOffline() {
      clearTimer();
      if (!expired) setStatus("offline");
    }
    function onOnline() {
      if (!expired) void refresh();
    }
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) onVisibility();
    }
    refreshRef.current = () => { void refresh(); };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    window.addEventListener("pageshow", onPageShow);
    if (!navigator.onLine) queueMicrotask(() => { if (!disposed && !navigator.onLine) setStatus("offline"); });
    schedule();
    return () => {
      disposed = true;
      clearTimer();
      controller?.abort();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("pageshow", onPageShow);
      refreshRef.current = () => {};
    };
  }, [tournamentId]);

  return (
    <main className="min-h-screen bg-helper-page-bg p-3 text-helper-ink sm:p-6">
      <div className="mx-auto max-w-3xl space-y-4">
        <a href={back} className="inline-block border border-helper-line bg-helper-card px-4 py-3 font-semibold">← Feldsteuerung</a>
        <h1 className="font-display text-2xl font-bold text-helper-heading">{tournamentName} · Tabelle</h1>
        {status === "expired" ? <p role="alert">Helfer-Zugang ungültig oder abgelaufen. Bitte den gültigen QR-Code öffnen.</p> : <>
        <p className="text-sm" data-helper-table-generated-at={snapshot.generatedAt}>Nur offiziell beendete Spiele zählen. Stand: {new Date(snapshot.generatedAt).toLocaleTimeString("de-DE", { timeZone: "Europe/Berlin" })} Uhr.</p>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={status === "loading" || status === "offline"} onClick={() => refreshRef.current()} className="inline-block border border-helper-line bg-helper-card px-4 py-3 font-semibold disabled:opacity-60">Tabelle aktualisieren</button>
          <p aria-live="polite" className="text-xs">{status === "loading" ? "Aktualisiere…" : status === "offline" ? "Offline – letzter Tabellenstand bleibt sichtbar." : status === "failed" ? "Aktualisierung verzögert – letzter Tabellenstand bleibt sichtbar." : "Automatische Aktualisierung alle 30 Sek."}</p>
        </div>
        {!scoring ? <p>Dieses Turnier wird ohne Wertung gespielt.</p> : !groups.length ? <p>Noch keine Tabelle vorhanden.</p> : null}
        {qualification.legend ? <p className="text-sm">{qualification.legend}</p> : null}
        {groups.map((group) => (
          <section key={group.id} className="rounded-xl border border-helper-line bg-helper-card p-3">
            <h2 className="font-bold">{cl ? "Ligaphase" : group.name}</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs tabular-nums">
                <thead><tr>{["Pl", "Team", "Sp", "Tore", "TD", "Pkt"].map((head) => <th key={head} className="p-1">{head}</th>)}</tr></thead>
                <tbody>{group.standings.map((row) => {
                  const mark = liveRowQualification({ rank: row.rank, model: qualification });
                  return <tr key={row.team.id} className="border-t border-helper-line">
                    <td className="p-1 font-bold">{row.rank}</td>
                    <td className="p-1 break-words">{row.team.label}
                      {mark === "qualified" || mark === "provisional" ? <span className="block text-[10px] font-semibold text-helper-accent">{mark === "qualified" ? "Qualifiziert" : "Vorläufig"}</span> : null}
                      <details className="text-[10px]"><summary>S/U/N</summary>{row.won}/{row.drawn}/{row.lost}</details>
                    </td>
                    <td className="p-1">{row.played}</td><td className="p-1 whitespace-nowrap">{row.goalsFor}:{row.goalsAgainst}</td><td className="p-1">{row.goalDiff > 0 ? "+" : ""}{row.goalDiff}</td><td className="p-1 font-bold">{row.points}</td>
                  </tr>;
                })}</tbody>
              </table>
            </div>
          </section>
        ))}
        </>}
      </div>
    </main>
  );
}
