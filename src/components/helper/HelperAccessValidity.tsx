"use client";

import { useEffect, useState } from "react";
import {
  formatHelperCountdown,
  formatHelperExpiresBerlin,
  helperAccessProgressRatio,
  helperAccessRemainingMs,
  helperAccessStatusLabel,
  helperAccessUrgency,
  type HelperAccessUrgency,
} from "@/lib/control/helper-access-lifetime";
import { cn } from "@/lib/cn";

type HelperAccessValidityProps = {
  createdAt: string;
  expiresAt: string;
  serverNowIso: string;
  online: boolean;
};

const urgencyStyles: Record<
  HelperAccessUrgency,
  { bar: string; chip: string; label: string }
> = {
  ok: {
    bar: "bg-brand-yellow",
    chip: "border-brand-yellow/40 bg-brand-yellow/15 text-brand-yellow",
    label: "text-helper-panel-muted",
  },
  warn: {
    bar: "bg-orange-400",
    chip: "border-orange-400/50 bg-orange-400/15 text-orange-200",
    label: "text-orange-200",
  },
  critical: {
    bar: "bg-red-500",
    chip: "border-red-400/60 bg-red-500/20 text-red-200",
    label: "text-red-200",
  },
  expired: {
    bar: "bg-red-700",
    chip: "border-red-500 bg-red-950/80 text-red-100",
    label: "text-red-100",
  },
};

export function HelperAccessValidity({
  createdAt,
  expiresAt,
  serverNowIso,
  online,
}: HelperAccessValidityProps) {
  // Keep Date.now() out of render (react-hooks/purity). Seed from server clock once.
  const [nowMs, setNowMs] = useState(() => {
    const parsed = Date.parse(serverNowIso);
    return Number.isFinite(parsed) ? parsed : 0;
  });

  useEffect(() => {
    const serverParsed = Date.parse(serverNowIso);
    const offsetMs = Number.isFinite(serverParsed)
      ? serverParsed - Date.now()
      : 0;
    const tick = () => setNowMs(Date.now() + offsetMs);
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [serverNowIso, createdAt, expiresAt]);

  const remainingMs = helperAccessRemainingMs(expiresAt, nowMs);
  const urgency = helperAccessUrgency(remainingMs);
  const styles = urgencyStyles[urgency];
  const progress = helperAccessProgressRatio(createdAt, expiresAt, nowMs);

  return (
    <div
      className="flex min-w-0 flex-1 flex-col gap-2"
      data-helper-access-validity="true"
      data-helper-access-urgency={urgency}
      aria-live="polite"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={cn(
            "inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-[0.08em] uppercase",
            styles.chip,
          )}
        >
          {helperAccessStatusLabel(urgency)}
        </span>
        <span
          className={cn(
            "inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-[0.08em] uppercase",
            online
              ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-200"
              : "border-helper-danger-border bg-helper-danger-bg text-helper-danger-ink",
          )}
          data-helper-connection={online ? "online" : "offline"}
        >
          {online ? "Live verbunden" : "Offline"}
        </span>
      </div>
      <p className={cn("text-[13px] font-semibold tabular-nums", styles.label)}>
        Verbleibende Gültigkeit:{" "}
        <span className="font-display text-[18px] tracking-wide text-helper-panel-ink">
          {formatHelperCountdown(remainingMs)}
        </span>
      </p>
      <p className="text-[12px] text-helper-panel-muted">
        Gültig bis: {formatHelperExpiresBerlin(expiresAt)} Uhr
      </p>
      <div
        className="h-1.5 overflow-hidden rounded-full bg-white/10"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
        aria-label="Verbleibende Zugangsgültigkeit"
      >
        <div
          className={cn("h-full rounded-full transition-[width] duration-1000 ease-linear", styles.bar)}
          style={{ width: `${Math.round(progress * 100)}%` }}
        />
      </div>
      {urgency === "expired" ? (
        <p className="text-[13px] font-semibold text-red-100">
          Schreibzugriff gesperrt. Bitte einen neuen Helfer-Zugang von der Turnierleitung anfordern.
          Laufende Spiele werden nicht automatisch beendet oder zurückgesetzt.
        </p>
      ) : null}
    </div>
  );
}
