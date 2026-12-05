"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MatchCountdown } from "@/components/control/MatchCountdown";
import {
  applyPredictedScheduleShiftsAction,
  type ApplyPredictedShiftsResult,
} from "@/lib/db/control-time-actions";
import { draftDelayMessageFromPrediction } from "@/lib/db/live-message-actions";
import { serverClockOffsetMs } from "@/lib/control/match-countdown";
import {
  buildTimePredictionModel,
  formatDelayLabel,
  formatPredictionClock,
  formatPredictionDateTime,
  proposePredictedScheduleShifts,
  type TimeMatchInput,
} from "@/lib/control/time-predictions";
import type { ScheduleShiftMode } from "@/lib/control/time-shift-apply";
import { cn } from "@/lib/cn";

/**
 * Release 7.1C — planned vs predicted vs actual time management.
 *
 * Everything shown here is derived from server timestamps. Nothing is written
 * unless an admin clicks an explicit button; rescheduling (scheduled_at) needs
 * an additional confirm dialog. Live/completed matches are never offered.
 */

type FieldOption = { id: string; name: string };

type ControlTimePanelProps = {
  tournamentId: string;
  matches: TimeMatchInput[];
  fields: FieldOption[];
  /** match id -> "Heim vs Gast" */
  matchLabels: Record<string, string>;
  /** Server timestamp at render time. */
  serverNowIso: string;
  locked?: boolean;
};

const button =
  "inline-flex h-11 items-center justify-center border px-4 text-[12px] font-semibold tracking-[0.08em] uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow disabled:cursor-not-allowed disabled:opacity-50";
const primary = `${button} border-navy bg-navy text-white hover:bg-navy-soft`;
const secondary = `${button} border-line bg-white text-ink hover:border-navy/25`;
const danger = `${button} border-red-300 bg-white text-red-800 hover:bg-red-50`;

function SummaryCard({
  label,
  value,
  hint,
  emphasize = false,
}: {
  label: string;
  value: string;
  hint?: string;
  emphasize?: boolean;
}) {
  return (
    <div
      className={
        emphasize
          ? "border border-brand-yellow bg-[#fff8e0] px-4 py-3"
          : "border border-line bg-white px-4 py-3"
      }
    >
      <p className="text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">
        {label}
      </p>
      <p className="mt-1 font-display text-2xl font-bold tracking-wide text-navy">
        {value}
      </p>
      {hint ? <p className="mt-1 text-[12px] text-muted">{hint}</p> : null}
    </div>
  );
}

export function ControlTimePanel({
  tournamentId,
  matches,
  fields,
  matchLabels,
  serverNowIso,
  locked = false,
}: ControlTimePanelProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [recomputeNowMs, setRecomputeNowMs] = useState<number | null>(null);
  const [deselected, setDeselected] = useState<Set<string>>(new Set());
  const [confirmReschedule, setConfirmReschedule] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Predictions use the newest of: server timestamp, last manual recompute.
  const modelNowIso = new Date(
    Math.max(Date.parse(serverNowIso), recomputeNowMs ?? 0),
  ).toISOString();

  const model = useMemo(
    () => buildTimePredictionModel(matches, { now: modelNowIso }),
    [matches, modelNowIso],
  );
  const proposals = useMemo(() => proposePredictedScheduleShifts(model), [model]);

  const selected = proposals.filter((p) => !deselected.has(p.matchId));
  const versions = Object.fromEntries(
    selected.map((p) => [p.matchId, p.rowVersion]),
  );
  const liveMatches = matches.filter((m) => m.status === "live");
  const fieldName = (id: string | null) =>
    id == null
      ? "Ohne Feld"
      : (fields.find((field) => field.id === id)?.name ?? "Feld");

  function recompute() {
    setError(null);
    setNotice(null);
    const offset = serverClockOffsetMs(serverNowIso, Date.now());
    setRecomputeNowMs(Date.now() + offset);
    router.refresh();
  }

  // Release 7.1E: creates a DRAFT only. Publishing stays an explicit click in the messages panel.
  function draftDelayNotice() {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const outcome = await draftDelayMessageFromPrediction(tournamentId);
      if (outcome.error) {
        setError(outcome.error);
        return;
      }
      setNotice(
        "Entwurf für den Verspätungs-Hinweis erstellt. Er ist noch NICHT veröffentlicht – bitte unter „Hinweise & Meldungen“ prüfen und veröffentlichen.",
      );
      router.refresh();
    });
  }

  function toggle(matchId: string) {
    setDeselected((current) => {
      const next = new Set(current);
      if (next.has(matchId)) next.delete(matchId);
      else next.add(matchId);
      return next;
    });
  }

  function apply(mode: ScheduleShiftMode) {
    if (selected.length === 0) return;
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const outcome: ApplyPredictedShiftsResult =
        await applyPredictedScheduleShiftsAction(
          tournamentId,
          selected.map((p) => p.matchId),
          versions,
          mode,
        );
      setConfirmReschedule(false);
      if (outcome.error) {
        setError(outcome.error);
        if (outcome.code === "conflict") router.refresh();
        return;
      }
      setNotice(
        mode === "confirm-reschedule"
          ? `${outcome.applied} Spiel(e) im Spielplan verschoben.`
          : `${outcome.applied} Vorhersage(n) übernommen. Der geplante Spielplan blieb unverändert.`,
      );
      router.refresh();
    });
  }

  const { summary } = model;
  const delayed = summary.tournamentDelayMinutes !== 0;

  return (
    <section
      className="grid gap-4 border border-line bg-white p-4 sm:p-5"
      data-control-time="true"
      aria-label="Zeitmanagement"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.14em] text-brand-blue uppercase">
            Release 7.1 · Zeitmanagement
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-wide text-navy uppercase">
            Geplant · Prognose · Tatsächlich
          </h2>
          <p className="mt-2 max-w-2xl text-[14px] leading-6 text-muted">
            Der geplante Spielplan bleibt unverändert. Prognosen entstehen aus den
            tatsächlichen Anstoßzeiten; laufende und beendete Spiele werden nie
            verschoben.
          </p>
        </div>
        <button
          type="button"
          onClick={recompute}
          disabled={pending}
          className={secondary}
          data-time-action="recompute"
        >
          Vorhersagen aktualisieren
        </button>
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryCard
          label="Geplantes Ende"
          value={formatPredictionClock(summary.plannedTournamentEnd)}
        />
        <SummaryCard
          label="Prognose Turnierende"
          value={formatPredictionClock(summary.predictedTournamentEnd)}
          hint={`Europe/Berlin · ${formatDelayLabel(summary.tournamentDelayMinutes)}`}
          emphasize={delayed}
        />
        <SummaryCard
          label="Tatsächlich"
          value={`${summary.completedCount} beendet`}
          hint={`${summary.liveCount} live · ${summary.scheduledCount} offen`}
        />
        <SummaryCard
          label="Max. Verzug"
          value={formatDelayLabel(summary.maxDelayMinutes)}
          hint={`${summary.delayedScheduledCount} Spiel(e) verschoben prognostiziert`}
          emphasize={summary.maxDelayMinutes > 0}
        />
      </div>

      {liveMatches.length > 0 ? (
        <div className="grid gap-2" aria-label="Laufende Spiele">
          <p className="text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">
            Live-Countdown
          </p>
          <ul className="grid gap-2 md:grid-cols-2">
            {liveMatches.map((match) => (
              <li
                key={match.id}
                className="flex flex-col gap-2 border border-brand-yellow bg-[#fff8e0] p-3"
              >
                <p className="text-[13px] font-semibold text-navy">
                  {fieldName(match.fieldId)} · {matchLabels[match.id] ?? "Spiel"}
                </p>
                {match.actualStartedAt ? (
                  <MatchCountdown
                    actualStartedAt={match.actualStartedAt}
                    durationMinutes={match.durationMinutes}
                    pauseTotalSeconds={match.pauseTotalSeconds}
                    pausedAt={match.pausedAt}
                    serverNowIso={serverNowIso}
                  />
                ) : (
                  <p className="text-[12px] text-muted">
                    Kein Startzeitpunkt erfasst – kein Countdown.
                  </p>
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] border-collapse text-left text-[13px]">
          <caption className="sr-only">Verzug und nächster Anstoß pro Feld</caption>
          <thead>
            <tr className="border-b border-line text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">
              <th className="py-2 pr-3">Feld</th>
              <th className="py-2 pr-3">Verzug</th>
              <th className="py-2 pr-3">Nächster Anstoß geplant</th>
              <th className="py-2 pr-3">Nächster Anstoß Prognose</th>
              <th className="py-2">Feldende (Prognose)</th>
            </tr>
          </thead>
          <tbody>
            {model.fields.map((field) => (
              <tr
                key={field.fieldId ?? "unassigned"}
                className="border-b border-line/60"
                data-time-field={field.fieldId ?? "unassigned"}
              >
                <td className="py-2 pr-3 font-semibold text-navy">
                  {fieldName(field.fieldId)}
                </td>
                <td
                  className={cn(
                    "py-2 pr-3 font-semibold",
                    field.delayMinutes > 0 ? "text-red-800" : "text-ink",
                  )}
                >
                  {formatDelayLabel(field.delayMinutes)}
                </td>
                <td className="py-2 pr-3">
                  {formatPredictionClock(field.nextPlannedKickoff)}
                </td>
                <td className="py-2 pr-3 font-semibold">
                  {formatPredictionClock(field.nextPredictedKickoff)}
                </td>
                <td className="py-2">
                  {formatPredictionClock(field.predictedFieldEnd)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-3 border-t border-line pt-4">
        <p className="text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">
          Vorgeschlagene Verschiebungen (nur geplante Spiele)
        </p>
        {proposals.length === 0 ? (
          <p className="text-[13px] text-muted">
            Keine Abweichung zum Spielplan – nichts zu übernehmen.
          </p>
        ) : (
          <ul className="grid gap-1">
            {proposals.map((proposal) => (
              <li key={proposal.matchId}>
                <label className="flex cursor-pointer flex-wrap items-center gap-3 border border-line px-3 py-2 text-[13px]">
                  <input
                    type="checkbox"
                    checked={!deselected.has(proposal.matchId)}
                    onChange={() => toggle(proposal.matchId)}
                    disabled={pending || locked}
                    className="h-4 w-4"
                  />
                  <span className="min-w-0 flex-1 truncate">
                    {fieldName(proposal.fieldId)} ·{" "}
                    {matchLabels[proposal.matchId] ?? "Spiel"}
                  </span>
                  <span className="tabular-nums text-muted">
                    {formatPredictionDateTime(proposal.fromScheduledAt)} →{" "}
                    <span className="font-semibold text-navy">
                      {formatPredictionDateTime(proposal.toPredictedKickoffAt)}
                    </span>{" "}
                    ({formatDelayLabel(proposal.delayMinutes)})
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}

        {locked ? (
          <p className="text-[13px] font-semibold text-navy">
            Das Turnier ist abgeschlossen. Zeitänderungen sind gesperrt.
          </p>
        ) : null}

        {error ? (
          <p
            role="alert"
            className="border border-red-300 bg-red-50 px-4 py-3 text-[14px] font-semibold text-red-800"
          >
            {error}
          </p>
        ) : null}
        {notice ? (
          <p
            role="status"
            className="border border-line bg-surface px-4 py-3 text-[14px] font-semibold text-navy"
          >
            {notice}
          </p>
        ) : null}

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className={primary}
            disabled={pending || locked || selected.length === 0}
            onClick={() => apply("predict-only")}
            data-time-action="apply-predict-only"
          >
            Vorhersagen übernehmen
          </button>
          <button
            type="button"
            className={danger}
            disabled={pending || locked || selected.length === 0}
            onClick={() => setConfirmReschedule(true)}
            data-time-action="open-reschedule-confirm"
          >
            Spielplan verschieben…
          </button>
          <button
            type="button"
            className={secondary}
            disabled={pending || locked || !delayed}
            onClick={draftDelayNotice}
            data-time-action="draft-delay-message"
            title="Erstellt nur einen Entwurf – nichts wird automatisch veröffentlicht."
          >
            Draft Verspätungs-Hinweis
          </button>
        </div>
        <p className="text-[12px] text-muted">
          „Vorhersagen übernehmen“ speichert nur die Prognose; der geplante Spielplan
          bleibt erhalten. „Spielplan verschieben“ ändert die geplanten Anstoßzeiten
          und braucht eine zusätzliche Bestätigung.
        </p>
      </div>

      {confirmReschedule ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4"
          data-reschedule-dialog="true"
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="reschedule-title"
            aria-describedby="reschedule-desc"
            className="w-full max-w-md border border-line bg-white p-5"
          >
            <h3
              id="reschedule-title"
              className="font-display text-xl font-bold tracking-wide text-navy uppercase"
            >
              Spielplan wirklich verschieben?
            </h3>
            <p id="reschedule-desc" className="mt-3 text-[14px] leading-6 text-ink">
              Die geplanten Anstoßzeiten von {selected.length} Spiel(en) werden
              überschrieben. Laufende und beendete Spiele bleiben unverändert. Der
              ursprüngliche Plan geht dabei verloren (Änderung wird protokolliert).
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                className={danger}
                disabled={pending}
                onClick={() => apply("confirm-reschedule")}
                data-time-action="confirm-reschedule"
              >
                Ja, Spielplan verschieben
              </button>
              <button
                type="button"
                className={secondary}
                disabled={pending}
                onClick={() => setConfirmReschedule(false)}
              >
                Abbrechen
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
