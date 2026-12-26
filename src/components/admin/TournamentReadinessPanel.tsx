"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { adminStatusBadgeClass } from "@/components/admin/AdminPanel";
import {
  READINESS_STATUS_LABELS,
  readinessChipText,
  type TournamentReadinessResult,
} from "@/lib/admin/tournament-readiness";
import { cn } from "@/lib/cn";

function chipClass(overall: TournamentReadinessResult["overall"]): string {
  switch (overall) {
    case "ready":
      return "bg-[#e7f6ee] text-[#1b6b3a]";
    case "attention":
      return "bg-[#fff4d6] text-[#8a5a00]";
    case "blocked":
      return "bg-[#fde8e8] text-[#9a2b2b]";
    case "unknown":
      return "bg-surface text-muted";
    default: {
      const _exhaustive: never = overall;
      return _exhaustive;
    }
  }
}

function checkStatusClass(status: string): string {
  if (status === "blocked") return "text-[#9a2b2b]";
  if (status === "attention") return "text-[#8a5a00]";
  if (status === "ready") return "text-[#1b6b3a]";
  return "text-muted";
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
        className={`${adminStatusBadgeClass} bg-surface text-muted`}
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
        <p className="mt-1 text-[12px] text-muted">Readiness konnte nicht geprüft werden.</p>
      </div>
    );
  }

  const visibleIssues = result.issues;

  return (
    <div className="mt-2 min-w-0" data-testid="readiness-detail" data-tournament-id={result.tournamentId}>
      <div className="flex flex-wrap items-center gap-2">
        {showChip ? <TournamentReadinessChip result={result} /> : null}
        {compact ? (
          <button
            type="button"
            className="text-[12px] font-semibold text-brand-blue underline-offset-2 hover:underline"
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
          className="mt-2 max-h-64 overflow-y-auto overscroll-contain rounded-lg border border-line bg-white px-3 py-2"
        >
          {visibleIssues.length === 0 ? (
            <p className="text-[12px] text-muted">Keine offenen Punkte.</p>
          ) : (
            <ul className="grid gap-1.5">
              {visibleIssues.map((issue) => (
                <li key={issue.id} className="min-w-0 text-[12px] leading-5">
                  <span className={cn("font-semibold", checkStatusClass(issue.status))}>
                    {READINESS_STATUS_LABELS[issue.status]}
                  </span>
                  {" · "}
                  <span className="text-ink">{issue.message}</span>{" "}
                  <Link
                    href={issue.href}
                    className="font-semibold text-brand-blue underline-offset-2 hover:underline"
                  >
                    {issue.hrefLabel}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <ul className="mt-2 grid gap-1 border-t border-line/70 pt-2">
            {result.checks.map((item) => (
              <li key={item.id} className="flex min-w-0 flex-wrap items-baseline gap-x-2 text-[11px] text-muted">
                <span className="font-semibold text-ink">{item.label}</span>
                <span className={checkStatusClass(item.status)}>
                  {READINESS_STATUS_LABELS[item.status]}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
