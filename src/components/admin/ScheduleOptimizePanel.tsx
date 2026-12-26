"use client";

import { useState } from "react";
import {
  AdminCard,
  adminPrimaryButtonClass,
  adminSecondaryButtonClass,
} from "@/components/admin/AdminPanel";
import { previewScheduleOptimizeAction } from "@/lib/db/schedule-optimize-actions";
import { formatBerlinClock } from "@/lib/schedule/datetime";
import type { OptimizerPreview, OptimizerVariantId } from "@/lib/schedule/optimize/types";
import type { TournamentFieldRecord } from "@/types/schedule";

type ScheduleOptimizePanelProps = {
  tournamentId: string;
  fields: TournamentFieldRecord[];
  teamLabels: Record<string, string>;
  canScheduleManage: boolean;
  matchCount: number;
};

function teamName(teamLabels: Record<string, string>, teamId: string | null) {
  if (!teamId) {
    return "offen";
  }
  return teamLabels[teamId] ?? teamLabels[`application:${teamId}`] ?? teamLabels[`external:${teamId}`] ?? teamId;
}

function fieldName(fields: TournamentFieldRecord[], fieldId: string | null) {
  if (!fieldId) {
    return "ohne Feld";
  }
  return fields.find((field) => field.id === fieldId)?.name ?? fieldId;
}

export function ScheduleOptimizePanel({
  tournamentId,
  fields,
  teamLabels,
  canScheduleManage,
  matchCount,
}: ScheduleOptimizePanelProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<OptimizerPreview | null>(null);
  const [variantId, setVariantId] = useState<OptimizerVariantId>("fairness");

  const selected = preview?.variants.find((variant) => variant.id === variantId) ?? preview?.variants[0] ?? null;

  async function runPreview() {
    setPending(true);
    setError(null);
    const result = await previewScheduleOptimizeAction(tournamentId);
    setPending(false);
    if (result.error || !result.preview) {
      setPreview(null);
      setError(result.error ?? "Die Optimierungsvorschau konnte nicht erstellt werden.");
      return;
    }
    setPreview(result.preview);
    const firstSolvable = result.preview.variants.find((variant) => variant.solvable);
    setVariantId(firstSolvable?.id ?? "fairness");
  }

  if (!canScheduleManage) {
    return null;
  }

  return (
    <div data-optimize-panel="true" className="schedule-optimize-panel">
      <AdminCard title="Spielplan optimieren">
        <p className="text-[13px] leading-relaxed text-[color:var(--optimize-muted)]">
          Nur Vorschau: Anstoßzeiten und Felder werden berechnet, der gespeicherte Spielplan bleibt unverändert.
          Übernehmen ist in dieser Phase nicht möglich.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            className={adminPrimaryButtonClass}
            disabled={pending || matchCount === 0}
            aria-busy={pending}
            data-testid="schedule-optimize-button"
            onClick={() => void runPreview()}
          >
            {pending ? "Optimierung wird berechnet…" : "Spielplan optimieren"}
          </button>
        </div>
        {matchCount === 0 ? (
          <p className="mt-2 text-[13px] text-[color:var(--optimize-muted)]">
            Zuerst einen Spielplan erzeugen, danach kann die Vorschau laufen.
          </p>
        ) : null}
        {error ? (
          <p className="mt-3 text-[13px] text-[color:var(--optimize-blocked)]" role="alert">
            {error}
          </p>
        ) : null}

        {preview ? (
          <div className="mt-5 space-y-4" data-testid="schedule-optimize-preview">
            <div className="flex flex-wrap gap-2">
              {preview.variants.map((variant) => (
                <button
                  key={variant.id}
                  type="button"
                  className={variant.id === selected?.id ? adminPrimaryButtonClass : adminSecondaryButtonClass}
                  onClick={() => setVariantId(variant.id)}
                  data-testid={`schedule-optimize-variant-${variant.id}`}
                >
                  {variant.label}
                </button>
              ))}
            </div>

            {!preview.solvable ? (
              <div
                className="rounded-lg border border-[color:var(--optimize-line)] bg-[color:var(--optimize-blocked-bg)] px-4 py-3 text-[13px] text-[color:var(--optimize-blocked)]"
                data-testid="schedule-optimize-unsolvable"
              >
                <p className="font-semibold">Keine zulässige Optimierung</p>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {preview.unsolvableReasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {selected ? (
              <>
                <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-[13px]">
                  <div>
                    <dt className="text-[color:var(--optimize-muted)]">Änderungen</dt>
                    <dd className="font-semibold text-[color:var(--optimize-ink)]">{selected.metrics.changeCount}</dd>
                  </div>
                  <div>
                    <dt className="text-[color:var(--optimize-muted)]">Konflikte vorher / nachher</dt>
                    <dd className="font-semibold text-[color:var(--optimize-ink)]">
                      {selected.conflictsBefore.criticalCount} / {selected.conflictsAfter.criticalCount}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[color:var(--optimize-muted)]">Pausenstreuung</dt>
                    <dd className="font-semibold text-[color:var(--optimize-ink)]">{selected.metrics.restVariance}</dd>
                  </div>
                  <div>
                    <dt className="text-[color:var(--optimize-muted)]">Turnierende</dt>
                    <dd className="font-semibold text-[color:var(--optimize-ink)]">
                      {selected.metrics.endIso ? formatBerlinClock(selected.metrics.endIso) : "—"}
                    </dd>
                  </div>
                </dl>

                <div>
                  <p className="text-[13px] font-semibold text-[color:var(--optimize-ink)]">Begründung</p>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-[13px] text-[color:var(--optimize-muted)]">
                    {selected.rationale.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>

                {!selected.solvable ? (
                  <ul className="list-disc space-y-1 pl-5 text-[13px] text-[color:var(--optimize-blocked)]">
                    {selected.unsolvableReasons.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                ) : null}

                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-[color:var(--optimize-line)] text-[color:var(--optimize-muted)]">
                        <th className="py-2 pr-3 font-semibold">Spiel</th>
                        <th className="py-2 pr-3 font-semibold">Original</th>
                        <th className="py-2 pr-3 font-semibold">Optimiert</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(selected.changedMatches.length > 0
                        ? selected.changedMatches
                        : selected.assignments.slice(0, 8).map((row) => ({
                            matchId: row.matchId,
                            homeId: row.homeId,
                            awayId: row.awayId,
                            fromFieldId: row.fieldId,
                            toFieldId: row.fieldId,
                            fromScheduledAt: row.scheduledAt,
                            toScheduledAt: row.scheduledAt,
                            homeAwaySwapped: false,
                          }))
                      ).map((row) => (
                        <tr key={row.matchId} className="border-b border-[color:var(--optimize-line)]">
                          <td className="py-2 pr-3 text-[color:var(--optimize-ink)]">
                            {teamName(teamLabels, row.homeId)} – {teamName(teamLabels, row.awayId)}
                          </td>
                          <td className="py-2 pr-3 text-[color:var(--optimize-muted)]">
                            {formatBerlinClock(row.fromScheduledAt)} · {fieldName(fields, row.fromFieldId)}
                          </td>
                          <td className="py-2 pr-3 text-[color:var(--optimize-ink)]">
                            {formatBerlinClock(row.toScheduledAt)} · {fieldName(fields, row.toFieldId)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {selected.changedMatches.length === 0 && selected.solvable ? (
                  <p className="text-[13px] text-[color:var(--optimize-muted)]">
                    Keine Änderungen nötig. Original und Optimierung sind gleich.
                  </p>
                ) : null}

                <div>
                  <p className="text-[13px] font-semibold text-[color:var(--optimize-ink)]">Pausen je Mannschaft</p>
                  <ul className="mt-2 grid gap-1 text-[13px] sm:grid-cols-2">
                    {selected.teamRests.map((row) => (
                      <li key={row.teamId} className="text-[color:var(--optimize-muted)]">
                        <span className="font-medium text-[color:var(--optimize-ink)]">{teamName(teamLabels, row.teamId)}</span>
                        {": "}
                        {row.restsMinutes.length > 0 ? `${row.restsMinutes.join(" / ")} Min.` : "keine Folgespiele"}
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            ) : null}
          </div>
        ) : null}
      </AdminCard>
    </div>
  );
}
