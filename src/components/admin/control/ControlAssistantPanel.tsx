"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  applyAssistantSolutionAction,
  previewAssistantSolutionAction,
  type AssistantApplyResult,
} from "@/lib/db/control-assistant-actions";
import { formatPredictionDateTime } from "@/lib/control/time-predictions";
import {
  CONFLICT_SEVERITIES,
  type ConflictIssue,
  type ConflictSeverity,
  type ImpactEntry,
  type SolutionProposal,
} from "@/lib/control/conflicts/types";
import { cn } from "@/lib/cn";

/**
 * Release 7.1D — rule-based Smart Assistant (no paid AI).
 *
 * Lists detected conflicts by severity. Expanding a proposal fetches a FRESH,
 * server-revalidated preview. Nothing is written without the explicit confirm
 * checkbox + the apply button. Information-only proposals ("Manuell prüfen")
 * have no apply button.
 */

type FieldOption = { id: string; name: string };

type ControlAssistantPanelProps = {
  tournamentId: string;
  issues: ConflictIssue[];
  proposals: SolutionProposal[];
  fields: FieldOption[];
  /** match id -> "Heim vs Gast" */
  matchLabels: Record<string, string>;
  locked?: boolean;
};

const SEVERITY_LABEL: Record<ConflictSeverity, string> = {
  critical: "Kritisch",
  warning: "Warnung",
  hint: "Hinweis",
};

const SEVERITY_STYLE: Record<ConflictSeverity, string> = {
  critical: "border-red-300 bg-red-50 text-red-900",
  warning: "border-brand-yellow bg-[#fff8e0] text-navy",
  hint: "border-line bg-surface text-navy",
};

const button =
  "inline-flex h-11 items-center justify-center border px-4 text-[12px] font-semibold tracking-[0.08em] uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow disabled:cursor-not-allowed disabled:opacity-50";
const primary = `${button} border-navy bg-navy text-white hover:bg-navy-soft`;
const secondary = `${button} border-line bg-white text-ink hover:border-navy/25`;

export function ControlAssistantPanel({
  tournamentId,
  issues,
  proposals,
  fields,
  matchLabels,
  locked = false,
}: ControlAssistantPanelProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [openSolutionId, setOpenSolutionId] = useState<string | null>(null);
  const [fresh, setFresh] = useState<SolutionProposal | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const fieldName = (id: string | null) =>
    id == null
      ? "Ohne Feld"
      : (fields.find((field) => field.id === id)?.name ?? "Feld");
  const label = (matchId: string) => matchLabels[matchId] ?? "Spiel";

  function describeImpact(entry: ImpactEntry) {
    if (entry.kind === "field") {
      return `${fieldName(entry.from)} → ${fieldName(entry.to)}`;
    }
    return `${formatPredictionDateTime(entry.from)} → ${formatPredictionDateTime(entry.to)}`;
  }

  function openSolution(solution: SolutionProposal) {
    setError(null);
    setNotice(null);
    setConfirmed(false);
    setFresh(null);
    if (openSolutionId === solution.id) {
      setOpenSolutionId(null);
      return;
    }
    setOpenSolutionId(solution.id);
    if (!solution.applicable) return;
    startTransition(async () => {
      // Revalidated server-side; the client never trusts its own snapshot.
      const outcome = await previewAssistantSolutionAction(tournamentId, solution.id);
      if (outcome.error || !outcome.solution) {
        setError(outcome.error ?? "Vorschau nicht verfügbar.");
        router.refresh();
        return;
      }
      setFresh(outcome.solution);
    });
  }

  function apply(solution: SolutionProposal) {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const outcome: AssistantApplyResult = await applyAssistantSolutionAction(
        tournamentId,
        solution.id,
        solution.fingerprint,
        confirmed,
      );
      setConfirmed(false);
      if (outcome.error) {
        setError(outcome.error);
        setFresh(null);
        router.refresh();
        return;
      }
      setNotice(`${outcome.applied} Spiel(e) angepasst. Änderung wurde protokolliert.`);
      setOpenSolutionId(null);
      setFresh(null);
      router.refresh();
    });
  }

  const bySeverity = CONFLICT_SEVERITIES.map((severity) => ({
    severity,
    items: issues.filter((issue) => issue.severity === severity),
  }));

  return (
    <section
      className="grid gap-4 border border-line bg-white p-4 sm:p-5"
      data-control-assistant="true"
      aria-label="Smart Assistant"
    >
      <header>
        <p className="text-[10px] font-semibold tracking-[0.14em] text-brand-blue uppercase">
          Release 7.1 · Smart Assistant
        </p>
        <h2 className="mt-1 font-display text-2xl font-bold tracking-wide text-navy uppercase">
          Konflikte &amp; Vorschläge
        </h2>
        <p className="mt-2 max-w-2xl text-[14px] leading-6 text-muted">
          Regelbasierte Prüfung ohne KI. Vorschläge ändern nie Paarungen,
          Ergebnisse oder laufende/beendete Spiele und werden erst nach deiner
          Bestätigung angewendet.
        </p>
      </header>

      {locked ? (
        <p className="text-[13px] font-semibold text-navy">
          Das Turnier ist abgeschlossen. Änderungen sind gesperrt.
        </p>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="border border-red-300 bg-red-50 px-4 py-3 text-[14px] font-semibold text-red-800"
          data-assistant-error="true"
        >
          {error}
        </p>
      ) : null}
      {notice ? (
        <p
          role="status"
          className="border border-line bg-surface px-4 py-3 text-[14px] font-semibold text-navy"
          data-assistant-success="true"
        >
          {notice}
        </p>
      ) : null}

      {issues.length === 0 ? (
        <p className="text-[14px] text-muted" data-assistant-empty="true">
          Keine Konflikte erkannt.
        </p>
      ) : (
        bySeverity
          .filter((group) => group.items.length > 0)
          .map((group) => (
            <div
              key={group.severity}
              className="grid gap-2"
              data-assistant-severity={group.severity}
            >
              <p className="text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">
                {SEVERITY_LABEL[group.severity]} ({group.items.length})
              </p>
              <ul className="grid gap-2">
                {group.items.map((issue) => {
                  const issueProposals = proposals.filter(
                    (proposal) => proposal.issueId === issue.id,
                  );
                  return (
                    <li
                      key={issue.id}
                      className={cn("border p-3", SEVERITY_STYLE[issue.severity])}
                      data-assistant-issue={issue.id}
                    >
                      <p className="text-[14px] font-semibold">{issue.title}</p>
                      <p className="mt-1 text-[13px]">{issue.detail}</p>
                      <p className="mt-1 text-[12px] opacity-80">
                        {issue.matchIds.map(label).join(" · ")}
                      </p>

                      {issueProposals.length > 0 ? (
                        <ul className="mt-3 grid gap-2">
                          {issueProposals.map((solution) => {
                            const open = openSolutionId === solution.id;
                            const view =
                              open && fresh?.id === solution.id ? fresh : solution;
                            return (
                              <li
                                key={solution.id}
                                className="border border-line bg-white p-3 text-ink"
                              >
                                <button
                                  type="button"
                                  className="flex w-full items-center justify-between gap-3 text-left text-[13px] font-semibold text-navy"
                                  aria-expanded={open}
                                  onClick={() => openSolution(solution)}
                                  disabled={pending}
                                >
                                  <span>{solution.title}</span>
                                  <span aria-hidden="true">{open ? "−" : "+"}</span>
                                </button>

                                {open ? (
                                  <div className="mt-3 grid gap-3 text-[13px]">
                                    <p className="text-muted">{view.description}</p>

                                    {view.impact.entries.length > 0 ? (
                                      <ul
                                        className="grid gap-1"
                                        aria-label="Auswirkungen"
                                        data-assistant-impact="true"
                                      >
                                        {view.impact.entries.map((entry) => (
                                          <li
                                            key={`${entry.matchId}-${entry.kind}`}
                                            className="flex flex-wrap justify-between gap-2 border border-line px-3 py-2"
                                          >
                                            <span className="min-w-0 truncate">
                                              {label(entry.matchId)}
                                            </span>
                                            <span className="tabular-nums font-semibold text-navy">
                                              {describeImpact(entry)}
                                            </span>
                                          </li>
                                        ))}
                                      </ul>
                                    ) : (
                                      <p className="text-muted">
                                        Keine automatische Änderung – nur zur Kenntnis.
                                      </p>
                                    )}

                                    {solution.applicable ? (
                                      <>
                                        <label className="flex items-start gap-2">
                                          <input
                                            type="checkbox"
                                            className="mt-1 h-4 w-4"
                                            checked={confirmed}
                                            onChange={(event) =>
                                              setConfirmed(event.target.checked)
                                            }
                                            disabled={pending || locked || !fresh}
                                            data-assistant-confirm="true"
                                          />
                                          <span>
                                            Ich habe die Auswirkungen geprüft und
                                            bestätige die Änderung.
                                          </span>
                                        </label>
                                        <div className="flex flex-wrap gap-3">
                                          <button
                                            type="button"
                                            className={primary}
                                            disabled={
                                              pending || locked || !confirmed || !fresh
                                            }
                                            onClick={() => fresh && apply(fresh)}
                                            data-assistant-action="apply"
                                          >
                                            Änderung anwenden
                                          </button>
                                          <button
                                            type="button"
                                            className={secondary}
                                            disabled={pending}
                                            onClick={() => openSolution(solution)}
                                          >
                                            Schließen
                                          </button>
                                        </div>
                                      </>
                                    ) : null}
                                  </div>
                                ) : null}
                              </li>
                            );
                          })}
                        </ul>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
      )}
    </section>
  );
}
