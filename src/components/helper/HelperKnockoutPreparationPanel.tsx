"use client";

import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { helperFillKnockoutQualifiersAction } from "@/lib/db/helper-live-actions";
import type { HelperKnockoutPreparation } from "@/lib/control/helper-knockout-preparation";
import { serverClockOffsetMs } from "@/lib/control/match-countdown";

function subscribeOnline(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

export function HelperKnockoutPreparationPanel({
  model, writesEnabled, previewReadOnly, accessExpiresAt, serverNowIso, pairingsHref, onOpenPairings,
}: {
  model: HelperKnockoutPreparation;
  writesEnabled: boolean;
  previewReadOnly: boolean;
  accessExpiresAt: string;
  serverNowIso: string;
  pairingsHref?: string;
  onOpenPairings?: () => void;
}) {
  const router = useRouter();
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const [now, setNow] = useState(() => Date.parse(serverNowIso));
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    const offset = serverClockOffsetMs(serverNowIso, Date.now());
    const tick = () => setNow(Date.now() + offset);
    const first = window.setTimeout(tick, 0);
    const interval = window.setInterval(tick, 15_000);
    return () => { window.clearTimeout(first); window.clearInterval(interval); };
  }, [serverNowIso]);
  const expiresMs = Date.parse(accessExpiresAt);
  const expired = !Number.isFinite(expiresMs) || now >= expiresMs;
  const assigned = model.status === "assigned";
  const scopedComplete = model.scopedSlotCount > 0 && model.scopedAssignedCount === model.scopedSlotCount;
  const disabled = pending || !online || expired || previewReadOnly || !writesEnabled || !model.canFillScoped;
  function onFill() {
    if (disabled) return;
    setError(null);
    setNotice(null);
    startTransition(async () => {
      try {
        const result = await helperFillKnockoutQualifiersAction();
        setError(result.error);
        setNotice(result.notice);
      } catch {
        setError("Die Übernahme konnte nicht bestätigt werden. Bitte aktualisieren und die Paarungen prüfen.");
      } finally {
        router.refresh();
      }
    });
  }

  return (
    <section className="min-w-0 overflow-hidden rounded-[1.25rem] border border-helper-line border-l-4 border-l-brand-yellow bg-helper-card p-4 sm:p-5"
      aria-label="K.-o.-Phase vorbereiten" data-helper-ko-preparation={model.status}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-xl font-bold tracking-wide text-helper-heading">K.-o.-Phase vorbereiten</h2>
          <p className="mt-1 text-[13px] text-helper-muted">Top {model.cutoff} · {model.roundLabel}</p>
        </div>
        {assigned ? <span className="rounded-full border border-helper-line bg-helper-surface px-3 py-1 text-[12px] font-semibold text-helper-accent">Übernommen</span> : null}
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-xl border border-helper-line bg-helper-surface px-3 py-2.5">
          <dt className="text-[11px] leading-4 text-helper-muted">Ligaphase</dt>
          <dd className="mt-1 text-[14px] font-semibold tabular-nums text-helper-ink">{model.leagueComplete ? "Abgeschlossen" : `${model.leagueCompleted}/${model.leagueExpected} Spiele`}</dd>
        </div>
        <div className="rounded-xl border border-helper-line bg-helper-surface px-3 py-2.5">
          <dt className="text-[11px] leading-4 text-helper-muted">Qualifiziert</dt>
          <dd className="mt-1 text-[14px] font-semibold tabular-nums text-helper-ink">{model.qualifiedCount}/{model.cutoff}</dd>
        </div>
        <div className="rounded-xl border border-helper-line bg-helper-surface px-3 py-2.5">
          <dt className="text-[11px] leading-4 text-helper-muted">Belegte Plätze gesamt</dt>
          <dd className="mt-1 text-[14px] font-semibold tabular-nums text-helper-ink">{model.assignedCount}/{model.cutoff}</dd>
        </div>
        <div className="rounded-xl border border-helper-line bg-helper-surface px-3 py-2.5">
          <dt className="text-[11px] leading-4 text-helper-muted">Auf meinen Feldern</dt>
          <dd className="mt-1 text-[14px] font-semibold tabular-nums text-helper-ink">{model.scopedSlotCount > 0 ? `${model.scopedAssignedCount}/${model.scopedSlotCount}` : "Keine Plätze"}</dd>
        </div>
      </dl>
      <p className="mt-3 text-[13px] leading-5 text-helper-muted">{model.status === "missing_plan"
        ? "Die Endrunde ist noch nicht vorgeplant. Bitte die Turnierleitung informieren."
        : model.message.replace("im K.-o.-Cockpit", "mit der Turnierleitung")}</p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <button type="button" disabled={disabled} onClick={onFill}
          data-helper-ko-fill="true"
          className="inline-flex min-h-12 items-center justify-center rounded-xl border border-helper-line bg-brand-yellow px-4 py-2 text-center text-[14px] font-semibold text-navy disabled:cursor-not-allowed disabled:opacity-50">
          {pending ? "Wird übernommen…" : assigned ? "Qualifizierte bereits übernommen" : scopedComplete ? "Meine Felder sind belegt" : model.scopedSlotCount !== model.cutoff ? "Qualifizierte auf meinen Feldern übernehmen" : "Qualifizierte Mannschaften übernehmen"}
        </button>
        {pairingsHref ? (
          <a href={pairingsHref} onClick={onOpenPairings}
            className="inline-flex min-h-12 items-center justify-center rounded-xl border border-helper-line bg-helper-surface px-4 py-2 text-center text-[14px] font-semibold text-helper-ink">
            Paarungen prüfen und manuell bearbeiten
          </a>
        ) : null}
      </div>
      <p className="mt-3 text-[12px] leading-5 text-helper-muted">Nur freigegebene Felder; Spielzeiten und Spielfelder bleiben unverändert.</p>
      {previewReadOnly ? <p className="mt-1 text-[12px] text-helper-muted">Testvorschau: keine Datenänderungen.</p> : expired ? <p className="mt-1 text-[12px] text-helper-muted">Helfer-Zugang abgelaufen.</p> : !online ? <p className="mt-1 text-[12px] text-helper-muted">Keine Internetverbindung.</p> : !writesEnabled ? <p className="mt-1 text-[12px] text-helper-muted">Manuelle Übernahme nicht freigegeben.</p> : null}
      {error ? <p role="alert" className="mt-3 rounded-xl border border-helper-danger-border bg-helper-danger-bg p-3 text-[13px] text-helper-danger-ink">{error}</p> : null}
      {notice ? <p role="status" className="mt-3 rounded-xl border border-helper-line bg-helper-surface p-3 text-[13px] font-semibold text-helper-ink">{notice}</p> : null}
    </section>
  );
}
