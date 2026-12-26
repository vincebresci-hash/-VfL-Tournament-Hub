"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { adminStatusBadgeClass } from "@/components/admin/AdminPanel";
import {
  READINESS_STATUS_LABELS,
  readinessChipText,
  type ReadinessCheckStatus,
  type TournamentReadinessResult,
} from "@/lib/admin/tournament-readiness";
import { cn } from "@/lib/cn";

function chipClass(overall: TournamentReadinessResult["overall"]): string {
  switch (overall) {
    case "ready":
      return "bg-[#e7f6ee] text-[#1b6b3a] dark:bg-[#163524] dark:text-[#8ee0ad]";
    case "attention":
      return "bg-[#fff4d6] text-[#8a5a00] dark:bg-[#3a2e10] dark:text-[#f0c14d]";
    case "blocked":
      return "bg-[#fde8e8] text-[#9a2b2b] dark:bg-[#3a1518] dark:text-[#f0a0a0]";
    case "unknown":
      return "bg-surface text-muted dark:bg-[#1a2230] dark:text-[#9aa3b2]";
    default: {
      const _exhaustive: never = overall;
      return _exhaustive;
    }
  }
}

function checkStatusClass(status: ReadinessCheckStatus | string): string {
  if (status === "blocked") return "text-[#9a2b2b] dark:text-[#f0a0a0]";
  if (status === "attention") return "text-[#8a5a00] dark:text-[#f0c14d]";
  if (status === "ready") return "text-[#1b6b3a] dark:text-[#8ee0ad]";
  return "text-muted dark:text-[#9aa3b2]";
}

function checkMark(status: ReadinessCheckStatus): string {
  if (status === "ready") return "✓";
  if (status === "attention") return "!";
  if (status === "blocked") return "×";
  return "·";
}

function progressClass(overall: TournamentReadinessResult["overall"]): string {
  switch (overall) {
    case "ready":
      return "bg-[#1b6b3a]";
    case "attention":
      return "bg-[#c48a00]";
    case "blocked":
      return "bg-[#9a2b2b]";
    case "unknown":
      return "bg-[#8b93a0]";
    default: {
      const _exhaustive: never = overall;
      return _exhaustive;
    }
  }
}

export function TournamentReadinessChip({
  result,
  fallbackUnknown = true,
}: {
  result?: TournamentReadinessResult | null;
  fallbackUnknown?: boolean;
}) {
  if (!result) {
    if (!fallbackUnknown) return null;
    return (
      <span
        className={`${adminStatusBadgeClass} bg-surface text-muted dark:bg-[#1a2230] dark:text-[#9aa3b2]`}
        data-readiness-code="unknown"
        title="Nicht geprüft"
      >
        Nicht geprüft
      </span>
    );
  }

  const blocked = result.overall === "blocked";
  return (
    <span
      className={cn(
        adminStatusBadgeClass,
        chipClass(result.overall),
        "max-w-full whitespace-normal text-left leading-4",
      )}
      data-readiness-code={result.overall}
      data-readiness-percent={result.percent == null ? "" : String(result.percent)}
      data-readiness-blocked={blocked ? "true" : "false"}
      title={
        blocked
          ? `${result.overallLabel} — kritische Punkte bleiben sichtbar, auch bei hohem Prozentwert.`
          : result.percent != null
            ? `${result.passedChecks} / ${result.countedChecks} bewertete Kriterien erfüllt.`
            : result.overallLabel
      }
    >
      {readinessChipText(result)}
    </span>
  );
}

export function TournamentReadinessDetail({
  result,
  compact = false,
  showChip = false,
}: {
  result?: TournamentReadinessResult | null;
  compact?: boolean;
  showChip?: boolean;
}) {
  const panelId = useId();
  const [open, setOpen] = useState(!compact);

  if (!result) {
    return (
      <div className="mt-2 min-w-0" data-testid="readiness-detail">
        {showChip ? <TournamentReadinessChip result={null} /> : null}
        <p className="mt-1 text-[12px] text-muted dark:text-[#9aa3b2]">
          Readiness konnte nicht geprüft werden.
        </p>
      </div>
    );
  }

  const openTasks = result.issues;
  const percent = result.percent ?? 0;

  return (
    <div
      className="mt-2 min-w-0"
      data-testid="readiness-detail"
      data-tournament-id={result.tournamentId}
      data-readiness-panel="true"
    >
      <div className="flex flex-wrap items-center gap-2">
        {showChip ? <TournamentReadinessChip result={result} /> : null}
        {compact ? (
          <button
            type="button"
            className="text-[12px] font-semibold text-brand-blue underline-offset-2 hover:underline dark:text-[#7db2ff]"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? "Details ausblenden" : "Details anzeigen"}
          </button>
        ) : null}
      </div>
      {open ? (
        <div
          id={panelId}
          className="mt-2 max-h-80 overflow-y-auto overscroll-contain rounded-lg border border-line bg-white px-3 py-2 dark:border-[#2a3446] dark:bg-[#121926]"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-[12px] font-semibold text-ink dark:text-[#f5f7fb]">
              {result.percent == null ? "Prozent nicht berechenbar" : `${result.percent}%`}
            </p>
            <p className="text-[11px] text-muted dark:text-[#9aa3b2]">
              {result.passedChecks} / {result.countedChecks} bewertete Kriterien
              {result.checks.some((item) => item.status === "na")
                ? " · Nicht zutreffend ausgeschlossen"
                : ""}
              {result.checks.some((item) => item.status === "unknown")
                ? " · Nicht geprüft nicht gewertet"
                : ""}
            </p>
          </div>
          <div
            className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-surface dark:bg-[#1a2230]"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={result.percent ?? 0}
            aria-label="Turnier-Readiness"
          >
            <div
              className={cn("h-full rounded-full", progressClass(result.overall))}
              style={{ width: `${percent}%` }}
            />
          </div>

          <div className="mt-3">
            <p className="text-[11px] font-semibold tracking-wide text-ink uppercase dark:text-[#f5f7fb]">
              Offene Punkte
            </p>
            {openTasks.length === 0 ? (
              <p className="mt-1 text-[12px] text-muted dark:text-[#9aa3b2]">Keine offenen Punkte.</p>
            ) : (
              <ul className="mt-1 grid gap-1.5">
                {openTasks.map((issue) => (
                  <li key={issue.id} className="min-w-0 text-[12px] leading-5">
                    <span className={cn("font-semibold", checkStatusClass(issue.status))}>
                      {READINESS_STATUS_LABELS[issue.status]}
                    </span>
                    {" · "}
                    <span className="text-ink dark:text-[#f5f7fb]">{issue.message}</span>{" "}
                    <Link
                      href={issue.href}
                      className="font-semibold text-brand-blue underline-offset-2 hover:underline dark:text-[#7db2ff]"
                    >
                      {issue.hrefLabel}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <ul className="mt-2 grid gap-1 border-t border-line/70 pt-2 dark:border-[#2a3446]">
            {result.checks.map((item) => (
              <li
                key={item.id}
                className="flex min-w-0 flex-wrap items-baseline gap-x-2 text-[11px]"
                data-readiness-check={item.id}
                data-readiness-check-status={item.status}
              >
                <span
                  className={cn(
                    "inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold",
                    item.status === "ready"
                      ? "bg-[#e7f6ee] text-[#1b6b3a] dark:bg-[#163524] dark:text-[#8ee0ad]"
                      : item.status === "attention"
                        ? "bg-[#fff4d6] text-[#8a5a00] dark:bg-[#3a2e10] dark:text-[#f0c14d]"
                        : item.status === "blocked"
                          ? "bg-[#fde8e8] text-[#9a2b2b] dark:bg-[#3a1518] dark:text-[#f0a0a0]"
                          : "bg-surface text-muted dark:bg-[#1a2230] dark:text-[#9aa3b2]",
                  )}
                  aria-hidden="true"
                >
                  {checkMark(item.status)}
                </span>
                <span className="font-semibold text-ink dark:text-[#f5f7fb]">{item.label}</span>
                <span className={checkStatusClass(item.status)}>
                  {READINESS_STATUS_LABELS[item.status]}
                </span>
                <span className="min-w-0 text-muted dark:text-[#9aa3b2]">{item.detail}</span>
                {item.status !== "ready" ? (
                  <Link
                    href={item.href}
                    className="font-semibold text-brand-blue underline-offset-2 hover:underline dark:text-[#7db2ff]"
                  >
                    {item.hrefLabel}
                  </Link>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
