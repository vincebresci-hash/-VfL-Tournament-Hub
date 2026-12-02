"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Props = {
  enabled: boolean;
  tournamentId?: string | null;
  intervalMs?: number;
};

type ConnectionState = "connecting" | "live" | "fallback";

/** One filtered Realtime channel per spectator, with conservative polling fallback. */
export function LiveAutoRefresh({ enabled, tournamentId = null, intervalMs = 45_000 }: Props) {
  const router = useRouter();
  const [manualPending, setManualPending] = useState(false);
  const [connection, setConnection] = useState<ConnectionState>(() => tournamentId ? "connecting" : "fallback");
  const [lastRefresh, setLastRefresh] = useState<Date>(() => new Date());

  const refresh = useCallback(() => {
    router.refresh();
    setLastRefresh(new Date());
  }, [router]);

  useEffect(() => {
    if (!enabled) return;
    const pollId = window.setInterval(refresh, intervalMs);
    if (!tournamentId) {
      return () => window.clearInterval(pollId);
    }

    const supabase = createClient();
    const channel = supabase
      .channel(`live-tournament-${tournamentId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tournament_matches", filter: `tournament_id=eq.${tournamentId}` },
        refresh,
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "tournaments", filter: `id=eq.${tournamentId}` },
        refresh,
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") setConnection("live");
        else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          setConnection("fallback");
        }
      });

    return () => {
      window.clearInterval(pollId);
      void supabase.removeChannel(channel);
    };
  }, [enabled, intervalMs, refresh, tournamentId]);

  if (!enabled) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 sm:gap-3" aria-live="polite">
      <div className="text-[12px] leading-5 text-muted sm:text-[13px]">
        <p>{connection === "live" ? "Live verbunden" : connection === "connecting" ? "Live-Verbindung wird aufgebaut…" : `Fallback: Aktualisierung alle ${Math.round(intervalMs / 1000)} Sek.`}</p>
        <p>Letzter Abruf {lastRefresh.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</p>
      </div>
      <button
        type="button"
        disabled={manualPending}
        onClick={() => {
          setManualPending(true);
          refresh();
          window.setTimeout(() => setManualPending(false), 800);
        }}
        className="inline-flex h-10 shrink-0 items-center border border-line bg-white px-3.5 text-[12px] font-semibold tracking-[0.08em] text-ink uppercase transition-colors hover:border-navy/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow disabled:opacity-60"
      >
        {manualPending ? "Aktualisiere…" : "Jetzt aktualisieren"}
      </button>
    </div>
  );
}
