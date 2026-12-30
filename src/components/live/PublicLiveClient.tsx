"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LivePageView } from "@/components/live/LivePageView";
import { LiveMessagesBanner } from "@/components/live/LiveMessagesBanner";
import { PublicLiveAvailability } from "@/components/live/PublicLiveAvailability";
import { hydratePublicLiveWire, isPublicLiveWire, type PublicLiveWireSnapshot } from "@/lib/live/public-live-wire";
import { spectatorRefreshAllowed, spectatorRetryDelay, spectatorPollingDelay, spectatorShouldIdle, SPECTATOR_IDLE_MS } from "@/lib/live/spectator-refresh-policy";

import { isPilotTournament } from "@/lib/live/smart-match-center";

type Props = {
  initial: PublicLiveWireSnapshot;
  snapshotId: string;
  serverNowIso: string;
  canonicalSiteUrl: string;
  buildSha: string | null;
};

const clockLabel = (iso: string) => new Date(iso).toLocaleTimeString("de-DE", { timeZone: "Europe/Berlin" });

export function PublicLiveClient({ initial, snapshotId, serverNowIso, canonicalSiteUrl, buildSha }: Props) {
  const [snapshot, setSnapshot] = useState(initial);
  const [viewClock, setViewClock] = useState(serverNowIso);
  const [visible, setVisible] = useState(true);
  const [online, setOnline] = useState(true);
  const [idle, setIdle] = useState(false);
  const [hall, setHall] = useState(false);
  const [pending, setPending] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [retryAt, setRetryAt] = useState<number | null>(null);
  const pilot = !!snapshot.data.primary && isPilotTournament(snapshot.data.primary.id, Date.parse(viewClock));
  const fastPilot = pilot && snapshotId !== "overview" && isPilotTournament(snapshotId, Date.parse(viewClock));
  const inFlight = useRef<AbortController | null>(null);
  const lastRequestAt = useRef(0);
  const failures = useRef(0);
  const nextRetryAt = useRef(0);
  const mounted = useRef(false);
  const removed = useRef(false);

  const request = useCallback(async () => {
    const now = Date.now();
    if (removed.current || inFlight.current || now < nextRetryAt.current ||
        !spectatorRefreshAllowed(now, lastRequestAt.current, document.visibilityState === "visible", navigator.onLine, fastPilot)) return;
    const controller = new AbortController();
    inFlight.current = controller;
    lastRequestAt.current = now;
    setPending(true);
    const timeout = window.setTimeout(() => controller.abort(), 18_000);
    let retryAfter: string | null = null;
    try {
      const response = await fetch(`/live/snapshot/${encodeURIComponent(snapshotId)}`, {
        method: "GET", headers: { Accept: "application/json" },
        credentials: buildSha ? "same-origin" : "omit",
        signal: controller.signal,
      });
      if (response.status === 404 || response.status === 410) {
        removed.current = true;
        if (mounted.current) setUnavailable(true);
        return;
      }
      retryAfter = response.headers.get("Retry-After");
      if (!response.ok) throw new Error("snapshot unavailable");
      const next: unknown = await response.json();
      if (!isPublicLiveWire(next) || (snapshotId !== "overview" && next.data.primary?.id !== snapshotId)) {
        throw new Error("invalid snapshot");
      }
      if (!mounted.current) return;
      const responseDate = Date.parse(response.headers.get("Date") ?? "");
      const age = Math.max(0, Number(response.headers.get("Age") ?? 0) || 0);
      setViewClock(new Date(Number.isFinite(responseDate) ? responseDate + age * 1000 : Date.now()).toISOString());
      setSnapshot(previous => Date.parse(next.generatedAt) >= Date.parse(previous.generatedAt) ? next : previous);
      failures.current = 0;
      nextRetryAt.current = 0;
      setRetryAt(null);
    } catch {
      if (!mounted.current) return;
      failures.current += 1;
      nextRetryAt.current = Date.now() + spectatorRetryDelay(failures.current, retryAfter, Date.now());
      setRetryAt(nextRetryAt.current);
    } finally {
      window.clearTimeout(timeout);
      if (inFlight.current === controller) inFlight.current = null;
      if (mounted.current) setPending(false);
    }
  }, [snapshotId, buildSha, fastPilot]);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; inFlight.current?.abort(); };
  }, []);

  useEffect(() => {
    let idleTimer: number | undefined;
    let resumeTimer: number | undefined;
    let isIdle = false;
    const scheduleResume = () => {
      window.clearTimeout(resumeTimer);
      if (document.visibilityState === "visible" && navigator.onLine) {
        resumeTimer = window.setTimeout(() => void request(), Math.floor(Math.random() * 5000));
      }
    };
    const activity = () => {
      if (document.visibilityState !== "visible") return;
      if (isIdle) scheduleResume();
      isIdle = false;
      setIdle(false);
      window.clearTimeout(idleTimer);
      if (spectatorShouldIdle(hall, pilot)) idleTimer = window.setTimeout(() => { isIdle = true; setIdle(true); }, SPECTATOR_IDLE_MS);
    };
    const visibility = () => {
      const shown = document.visibilityState === "visible";
      setVisible(shown);
      if (!shown) {
        isIdle = true;
        setIdle(true);
        window.clearTimeout(idleTimer);
        window.clearTimeout(resumeTimer);
      } else {
        activity();
        scheduleResume();
      }
    };
    const connectivity = () => {
      setOnline(navigator.onLine);
      if (navigator.onLine) scheduleResume();
    };
    const syncInitial = () => {
      setVisible(document.visibilityState === "visible");
      setOnline(navigator.onLine);
      activity();
    };
    syncInitial();
    const events = ["pointerdown", "keydown", "touchstart", "scroll"] as const;
    for (const event of events) window.addEventListener(event, activity, { passive: true });
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("focus", visibility);
    window.addEventListener("online", connectivity);
    window.addEventListener("offline", connectivity);
    return () => {
      window.clearTimeout(idleTimer);
      window.clearTimeout(resumeTimer);
      for (const event of events) window.removeEventListener(event, activity);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("focus", visibility);
      window.removeEventListener("online", connectivity);
      window.removeEventListener("offline", connectivity);
    };
  }, [hall, pilot, request]);

  const data = useMemo(() => hydratePublicLiveWire(snapshot), [snapshot]);
  const matches = data.stage?.matches ?? [];
  const finished = snapshotId !== "overview" && matches.some(m => m.status === "completed") &&
    !matches.some(m => m.status === "scheduled" || m.status === "live");
  useEffect(() => {
    if (!visible || !online || idle || unavailable || finished) return;
    let disposed = false;
    let timer: number | undefined;
    const schedule = () => {
      if (disposed) return;
      const delay = Math.min(2_147_000_000, Math.max(spectatorPollingDelay(pilot, Math.random(), fastPilot), nextRetryAt.current - Date.now()));
      timer = window.setTimeout(async () => { await request(); schedule(); }, delay);
    };
    schedule();
    return () => { disposed = true; window.clearTimeout(timer); };
  }, [visible, online, idle, unavailable, finished, pilot, fastPilot, request, retryAt]);

  if (unavailable) return (
    <div className="mx-auto max-w-xl p-5">
      <h1 className="font-bold">Live-Anzeige nicht mehr verfügbar</h1>
      <p>Die Turnieranzeige wurde nicht gefunden oder ist nicht mehr veröffentlicht.</p>
      {/* Full HTML navigation: unlike a Next.js RSC navigation, this is usable
          even when the incident firewall blocks uncached RSC requests. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a className="underline" href="/live">Zur Turnierübersicht</a>
    </div>
  );

  const stale = retryAt != null || !online || idle || !visible;
  const control = <div className="flex flex-wrap items-center gap-2 text-xs" aria-live="polite" data-live-transport="snapshot" data-live-online={online ? "yes" : "no"}>
    <div className="text-muted">
      <p>{!online ? "Offline – letzter Datenstand" : retryAt != null ? `Abruf verzögert – nächster Versuch frühestens ${clockLabel(new Date(retryAt).toISOString())}` : idle ? "Pausiert – zum Fortsetzen tippen" : finished ? "Turnier beendet" : fastPilot ? "Abruf etwa alle 3 Sekunden" : pilot ? "Abruf etwa alle 15–20 Sekunden" : "Aktualisierung etwa alle 60 Sekunden"}</p>
      <p>Letzter Datenstand {clockLabel(snapshot.generatedAt)} Uhr</p>
    </div>
    <button type="button" disabled={pending || !online} onClick={() => void request()}
      className="min-h-10 border border-line bg-white px-3 font-semibold text-ink disabled:opacity-60">
      {pending ? "Aktualisiere…" : "Jetzt aktualisieren"}
    </button>
    <button type="button" aria-pressed={hall} onClick={() => setHall(v => !v)}
      className="min-h-10 border border-line bg-white px-3 text-ink">
      {hall ? "Hallenanzeige aktiv" : "Hallenanzeige"}
    </button>
  </div>;

  return <>
    <PublicLiveAvailability generatedAt={snapshot.generatedAt} href="/live" />
    {stale ? <p role="status" className="mx-auto max-w-7xl px-4 py-2 text-sm font-semibold text-amber-900 bg-amber-50">
      {!online || retryAt != null ? "Verbindung gestört – letzter erfolgreicher Datenstand bleibt sichtbar. Ergebnisse können inzwischen abweichen." : "Aktualisierung pausiert – Ergebnisse können inzwischen abweichen."}
    </p> : null}
    <LiveMessagesBanner messages={snapshot.liveMessages.filter(message => !message.expiresAt || Date.parse(message.expiresAt) > Date.parse(viewClock))} />
    {!data.primary ? <div className="mx-auto max-w-7xl px-4 py-2">{control}</div> : null}
    <LivePageView data={data} sponsors={snapshot.sponsors} refreshSlot={control}
      viewNowIso={viewClock} snapshotGeneratedAt={snapshot.generatedAt} canonicalSiteUrl={canonicalSiteUrl} buildSha={buildSha} staleClock={stale} />
  </>;
}
