"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { ControlKnockoutPreparation } from "@/lib/control/control-knockout-preparation";
import { fillControlKnockoutQualifiersAction } from "@/lib/db/control-knockout-preparation-actions";

export type ControlKnockoutPreparationProps = {
  tournamentId: string;
  ageGroup: string | null;
  model: ControlKnockoutPreparation;
  canManage: boolean;
  previewReadOnly: boolean;
};

export function ControlKnockoutPreparationPanel({
  tournamentId, ageGroup, model, canManage, previewReadOnly,
}: ControlKnockoutPreparationProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const disabled = pending || !canManage || previewReadOnly || model.status !== "ready";
  const assigned = model.status === "assigned";
  function onFill() {
    if (disabled) return;
    setError(null);
    setNotice(null);
    startTransition(async () => {
      try {
        const result = await fillControlKnockoutQualifiersAction(tournamentId);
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
    <section className="min-w-0 border border-line border-l-4 border-l-brand-yellow bg-white px-4 py-4 sm:px-5"
      aria-label="K.-o.-Phase vorbereiten" data-control-ko-preparation={model.status}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-xl font-bold tracking-wide text-navy">K.-o.-Phase vorbereiten</h3>
          <p className="mt-1 text-[13px] text-muted">{[ageGroup, `Top ${model.cutoff}`, model.roundLabel].filter(Boolean).join(" · ")}</p>
        </div>
        {assigned ? (
          <span className="shrink-0 border border-emerald-200 bg-emerald-50 px-3 py-1 text-[12px] font-semibold text-emerald-900">Übernommen</span>
        ) : null}
      </div>
      <dl className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <div className="border border-line bg-surface px-3 py-2.5">
          <dt className="text-[12px] text-muted">Ligaphase</dt>
          <dd className="mt-1 font-semibold text-ink">{model.leagueComplete ? "Abgeschlossen" : `${model.leagueCompleted}/${model.leagueExpected} Spiele`}</dd>
        </div>
        <div className="border border-line bg-surface px-3 py-2.5">
          <dt className="text-[12px] text-muted">Qualifizierte Mannschaften</dt>
          <dd className="mt-1 font-semibold text-ink tabular-nums">{model.qualifiedCount}/{model.cutoff}</dd>
        </div>
        <div className="border border-line bg-surface px-3 py-2.5">
          <dt className="text-[12px] text-muted">Belegte Plätze · {model.roundLabel}</dt>
          <dd className="mt-1 font-semibold text-ink tabular-nums">{model.assignedCount}/{model.cutoff}</dd>
        </div>
      </dl>
      <p className={`mt-3 text-[13px] leading-5 ${model.status === "review" ? "font-semibold text-amber-900" : "text-muted"}`}>{model.message}</p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <button type="button" disabled={disabled} onClick={onFill}
          className="inline-flex min-h-11 items-center justify-center border border-navy bg-navy px-4 py-2 text-[13px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          data-control-ko-fill="true">
          {pending ? "Wird übernommen…" : assigned ? "Qualifizierte bereits übernommen" : "Qualifizierte Mannschaften übernehmen"}
        </button>
        <Link href={`/admin/turniere/${tournamentId}/ko-runde`}
          className="inline-flex min-h-11 items-center justify-center border border-line bg-white px-4 py-2 text-[13px] font-semibold text-navy hover:bg-surface">
          {model.status === "missing_plan" ? "Endrunde planen" : "Paarungen prüfen und manuell bearbeiten"}
        </Link>
      </div>
      <p className="mt-3 text-[12px] text-muted">Spielzeiten und Spielfelder bleiben bei der Übernahme unverändert.</p>
      {previewReadOnly ? <p className="mt-1 text-[12px] text-muted">Testvorschau: Übernahme ist zum Schutz produktiver Daten gesperrt.</p> : !canManage ? <p className="mt-1 text-[12px] text-muted">Für die Übernahme fehlt die Ergebnis-Berechtigung.</p> : null}
      {error ? <p role="alert" className="mt-3 border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-900">{error}</p> : null}
      {notice ? <p role="status" className="mt-3 border border-emerald-200 bg-emerald-50 px-3 py-2 text-[13px] text-emerald-900">{notice}</p> : null}
    </section>
  );
}
