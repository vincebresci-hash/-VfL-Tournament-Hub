"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { SPECTATOR_IDLE_MS, spectatorRefreshAllowed } from "@/lib/live/spectator-refresh-policy";

type Props = {
  enabled: boolean;
  tournamentId?: string | null;
  intervalMs?: number;
  pollOnly?: boolean;
  /** Release 7.1E: also refresh when public live messages change (opt-in). */
  watchMessages?: boolean;
  /**
   * Unique Realtime channel suffix. Required when two LiveAutoRefresh
   * instances could mount for the same tournament (never share one topic).
   */
  channelKey?: string;
};


type ConnectionState = "connecting" | "live" | "fallback";

/** One filtered Realtime channel per spectator, with conservative polling fallback. */
export function LiveAutoRefresh({
  enabled,
  tournamentId = null,
  intervalMs = 45_000,
  pollOnly = false,
  watchMessages = false,
  channelKey = "main",
}: Props) {
  const router = useRouter();
  const [manualPending, setManualPending] = useState(false);
  const [connection, setConnection] = useState<ConnectionState>(() => tournamentId ? "connecting" : "fallback");
  const [lastRefresh, setLastRefresh] = useState<Date>(() => new Date());
  const [pageVisible, setPageVisible] = useState(true);
  const [spectatorIdle, setSpectatorIdle] = useState(false);
  const lastRequestAt = useRef(0);
  const manualTimer = useRef<number | undefined>(undefined);
  const [browserOnline, setBrowserOnline] = useState(true);
  const displayConnection: ConnectionState = browserOnline && tournamentId && !pollOnly ? connection : "fallback";

  const refresh = useCallback(() => {
    const now = Date.now();
    if (pollOnly && !spectatorRefreshAllowed(now, lastRequestAt.current, document.visibilityState === "visible", navigator.onLine)) return;
    lastRequestAt.current = now;
    router.refresh();
    setLastRefresh(new Date(now));
  }, [pollOnly, router]);

  useEffect(() => {
    function syncVisibility() {
      setPageVisible(document.visibilityState === "visible");
    }
    function syncOnline() {
      const online = navigator.onLine;
      setBrowserOnline(online);
      if (!online) setConnection("fallback");
    }
    syncVisibility();
    syncOnline();
    document.addEventListener("visibilitychange", syncVisibility);
    window.addEventListener("online", syncOnline);
    window.addEventListener("offline", syncOnline);
    return () => {
      document.removeEventListener("visibilitychange", syncVisibility);
      window.removeEventListener("online", syncOnline);
      window.removeEventListener("offline", syncOnline);
    };
  }, []);

  // Spectators who leave the tab open stop making requests. Returning to the
  // page or interacting resumes updates; helpers/admin are explicitly excluded.
  useEffect(() => {
    if (!pollOnly || !enabled) return;
    let idleTimer: number | undefined;
    let resumeTimer: number | undefined;
    let wasIdle = false;
    const clearIdle = () => window.clearTimeout(idleTimer);
    const scheduleResume = () => {
      window.clearTimeout(resumeTimer);
      if (document.visibilityState === "visible" && navigator.onLine) {
        resumeTimer = window.setTimeout(refresh, Math.floor(Math.random() * 3000));
      }
    };
    const activity = () => {
      if (document.visibilityState !== "visible") return;
      if (wasIdle) scheduleResume();
      wasIdle = false;
      setSpectatorIdle(false);
      clearIdle();
      idleTimer = window.setTimeout(() => {
        wasIdle = true;
        setSpectatorIdle(true);
      }, SPECTATOR_IDLE_MS);
    };
    const resume = () => {
      if (document.visibilityState !== "visible") {
        clearIdle();
        window.clearTimeout(resumeTimer);
        wasIdle = true;
        setSpectatorIdle(true);
        return;
      }
      activity();
      scheduleResume();
    };
    activity();
    const events = ["pointerdown", "keydown", "touchstart", "scroll"] as const;
    for (const event of events) window.addEventListener(event, activity, { passive: true });
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("focus", resume);
    window.addEventListener("online", resume);
    return () => {
      clearIdle();
      window.clearTimeout(resumeTimer);
      for (const event of events) window.removeEventListener(event, activity);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("focus", resume);
      window.removeEventListener("online", resume);
    };
  }, [enabled, pollOnly, refresh]);

  useEffect(() => () => window.clearTimeout(manualTimer.current), []);

  useEffect(() => {
    if (!enabled || !pageVisible || pollOnly) return;
    if (!tournamentId || !browserOnline) return;

    let disposed = false;
    queueMicrotask(() => {
      if (!disposed) setConnection("connecting");
    });
    const supabase = createClient();
    const subscribeTimeout = window.setTimeout(() => {
      if (!disposed) setConnection((current) => current === "connecting" ? "fallback" : current);
    }, 10_000);
    const topic = `live-tournament-${tournamentId}-${channelKey}`;
    const baseChannel = supabase
      .channel(topic)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tournament_matches", filter: `tournament_id=eq.${tournamentId}` },
        refresh,
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "tournaments", filter: `id=eq.${tournamentId}` },
        refresh,
      );
    // Release 7.1E: RLS applies to realtime, so anon only ever receives public+published rows.
    const channel = (watchMessages
      ? baseChannel.on(
          "postgres_changes",
          { event: "*", schema: "public", table: "tournament_live_messages", filter: `tournament_id=eq.${tournamentId}` },
          refresh,
        )
      : baseChannel
    ).subscribe((status) => {
        if (disposed) return;
        if (status === "SUBSCRIBED") {
          window.clearTimeout(subscribeTimeout);
          setConnection("live");
        }
        else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          setConnection("fallback");
        }
      });

    return () => {
      disposed = true;
      window.clearTimeout(subscribeTimeout);
      void supabase.removeChannel(channel);
    };
  }, [browserOnline, channelKey, enabled, pageVisible, pollOnly, refresh, tournamentId, watchMessages]);

  useEffect(() => {
    if (!browserOnline || !enabled || !pageVisible || (pollOnly && spectatorIdle) || displayConnection !== "fallback") return;
    // Spread spectator requests across the interval, avoiding synchronized bursts.
    let pollId: number | undefined;
    const first = window.setTimeout(() => {
      refresh();
      pollId = window.setInterval(refresh, intervalMs);
    }, pollOnly ? intervalMs + Math.floor(Math.random() * 15_000) : intervalMs);
    return () => { window.clearTimeout(first); if (pollId !== undefined) window.clearInterval(pollId); };
  }, [browserOnline, displayConnection, enabled, intervalMs, pageVisible, pollOnly, refresh, spectatorIdle]);

  if (!enabled) return null;
  return (
    <div
      className="flex flex-wrap items-center gap-2 sm:gap-3"
      aria-live="polite"
      data-live-transport={pollOnly ? "polling" : displayConnection}
      data-live-online={browserOnline ? "yes" : "no"}
    >
      <div className="text-[12px] leading-5 text-muted sm:text-[13px]">
        <p>{displayConnection === "live" ? "Live verbunden" : displayConnection === "connecting" ? "Live-Verbindung wird aufgebaut…" : pollOnly && spectatorIdle ? "Aktualisierung pausiert – durch Tippen fortsetzen." : pollOnly ? `Aktualisierung etwa alle ${Math.round(intervalMs / 1000)} Sek.` : `Fallback: Aktualisierung alle ${Math.round(intervalMs / 1000)} Sek.`}</p>
        <p>{pollOnly ? "Letzter Aktualisierungsversuch" : "Letzter Abruf"} {lastRefresh.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</p>
      </div>
      <button
        type="button"
        disabled={manualPending || !browserOnline}
        onClick={() => {
          setManualPending(true);
          refresh();
          window.clearTimeout(manualTimer.current);
          manualTimer.current = window.setTimeout(() => setManualPending(false), pollOnly ? 10_000 : 800);
        }}
        className="inline-flex h-10 shrink-0 items-center border border-line bg-white px-3.5 text-[12px] font-semibold tracking-[0.08em] text-ink uppercase transition-colors hover:border-navy/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow disabled:opacity-60"
      >
        {manualPending ? "Aktualisiere…" : "Jetzt aktualisieren"}
      </button>
    </div>
  );
}
