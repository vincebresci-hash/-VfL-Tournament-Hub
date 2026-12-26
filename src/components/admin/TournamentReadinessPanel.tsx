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

function checkStatusClass(status: ReadinessCheckStatus | string): string {
  if (status === "blocked") return "text-[color:var(--readiness-blocked)]";
  if (status === "attention") return "text-[color:var(--readiness-attention)]";
  if (status === "ready") return "text-[color:var(--readiness-ready)]";
  return "text-[color:var(--readiness-unknown)]";
}

function checkMarkClass(status: ReadinessCheckStatus): string {
  if (status === "ready") {
    return "bg-[color:var(--readiness-ready-bg)] text-[color:var(--readiness-ready)]";
  }
  if (status === "attention") {
    return "bg-[color:var(--readiness-attention-bg)] text-[color:var(--readiness-attention)]";
  }
  if (status === "blocked") {
    return "bg-[color:var(--readiness-blocked-bg)] text-[color:var(--readiness-blocked)]";
  }
  return "bg-[color:var(--readiness-unknown-bg)] text-[color:var(--readiness-unknown)]";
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
      return "bg-[color:var(--readiness-ready)]";
    case "attention":
      return "bg-[color:var(--readiness-attention)]";
    case "blocked":
      return "bg-[color:var(--readiness-blocked)]";
    case "unknown":
      return "bg-[color:var(--readiness-unknown)]";
    default: {
      const _exhaustive: never = overall;
      return _exhaustive;
    }
  }
}

function ReadinessDeepLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-8 max-w-full items-center break-words font-semibold text-[color:var(--readiness-accent)] underline-offset-2 hover:underline"
    >
      {label}
    </Link>
  );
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
        <p className="mt-1 text-[13px] text-muted">Readiness konnte nicht geprüft werden.</p>
      </div>
    );
  }

  const openTasks = result.issues;
  const percent = result.percent ?? 0;
  const excludedNa = result.checks.filter((item) => item.status === "na").length;
  const excludedUnknown = result.checks.filter((item) => item.status === "unknown").length;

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
            className="min-h-8 text-[13px] font-semibold text-brand-blue underline-offset-2 hover:underline"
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
          className="mt-2 max-h-[min(28rem,70vh)] overflow-y-auto overscroll-contain rounded-lg border px-3.5 py-3 sm:px-4"
          style={{
            background: "var(--readiness-card)",
            borderColor: "var(--readiness-line)",
            color: "var(--readiness-ink)",
          }}
        >
          <div className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:items-baseline sm:justify-between">
            <p className="text-[15px] font-semibold leading-6 text-[color:var(--readiness-ink)]">
              {result.percent == null ? "Prozent nicht berechenbar" : `${result.percent}%`}
            </p>
            <p className="text-[12px] leading-5 text-[color:var(--readiness-muted)]">
              {result.passedChecks} / {result.countedChecks} bewertete Kriterien erfüllt
              {excludedNa > 0 ? ` · ${excludedNa} nicht zutreffend ausgeschlossen` : ""}
              {excludedUnknown > 0 ? ` · ${excludedUnknown} nicht geprüft nicht gewertet` : ""}
            </p>
          </div>
          <div
            className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[color:var(--readiness-surface)]"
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

          <div className="mt-4">
            <p className="text-[12px] font-semibold tracking-wide text-[color:var(--readiness-ink)] uppercase">
              Offene Punkte
            </p>
            {openTasks.length === 0 ? (
              <p className="mt-1.5 text-[13px] leading-5 text-[color:var(--readiness-muted)]">
                Keine offenen Punkte.
              </p>
            ) : (
              <ul className="mt-2 grid gap-2.5">
                {openTasks.map((issue) => (
                  <li key={issue.id} className="min-w-0 text-[13px] leading-5">
                    <p>
                      <span className={cn("font-semibold", checkStatusClass(issue.status))}>
                        {READINESS_STATUS_LABELS[issue.status]}
                      </span>
                      {" · "}
                      <span className="break-words text-[color:var(--readiness-ink)]">
                        {issue.message}
                      </span>
                    </p>
                    <ReadinessDeepLink href={issue.href} label={issue.hrefLabel} />
                  </li>
                ))}
              </ul>
            )}
          </div>

          <ul className="mt-3 grid gap-2 border-t pt-3" style={{ borderColor: "var(--readiness-line)" }}>
            {result.checks.map((item) => {
              const showLink = item.status !== "ready" || item.id === "info_sent";
              return (
                <li
                  key={item.id}
                  className={cn(
                    "grid min-w-0 grid-cols-[1.25rem_minmax(0,1fr)] gap-x-2.5 gap-y-0.5 rounded-md px-1 py-1.5",
                    item.id === "info_sent" ? "bg-[color:var(--readiness-surface)]" : "",
                  )}
                  data-readiness-check={item.id}
                  data-readiness-check-status={item.status}
                >
                  <span
                    className={cn(
                      "mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold",
                      checkMarkClass(item.status),
                    )}
                    aria-hidden="true"
                  >
                    {checkMark(item.status)}
                  </span>
                  <div className="min-w-0">
                    <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="text-[13px] font-semibold text-[color:var(--readiness-ink)]">
                        {item.label}
                      </span>
                      <span className={cn("text-[12px] font-semibold", checkStatusClass(item.status))}>
                        {READINESS_STATUS_LABELS[item.status]}
                      </span>
                    </div>
                    <p className="mt-0.5 break-words text-[12px] leading-5 text-[color:var(--readiness-muted)]">
                      {item.detail}
                    </p>
                    {showLink ? (
                      <ReadinessDeepLink href={item.href} label={item.hrefLabel} />
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
