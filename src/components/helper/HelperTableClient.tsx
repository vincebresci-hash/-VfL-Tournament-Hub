"use client";

import { useEffect, useRef, useState } from "react";
import type { HelperTableSnapshot } from "@/lib/db/helper-table-snapshot";
import { HelperTableView, type HelperTableStatus } from "@/components/helper/HelperTableView";
import { spectatorRetryDelay } from "@/lib/live/spectator-refresh-policy";

const INTERVAL_MS = 30_000;
const MIN_REQUEST_GAP_MS = 3_000;

export function HelperTableClient({ initial }: { initial: HelperTableSnapshot }) {
  const [snapshot, setSnapshot] = useState(initial);
  const [status, setStatus] = useState<HelperTableStatus>("ready");
  const refreshRef = useRef<() => void>(() => {});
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

  return <HelperTableView snapshot={snapshot} status={status} onRefresh={() => refreshRef.current()} />;
}
