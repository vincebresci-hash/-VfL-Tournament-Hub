"use client";

import { useState } from "react";
import { KnockoutBracket } from "@/components/tournaments/KnockoutBracket";
import {
  TournamentKnockoutRounds,
  type KnockoutPlacementView,
  type KnockoutRoundView,
} from "@/components/tournaments/TournamentKnockoutRounds";
import type { BracketRound } from "@/lib/schedule/knockout-bracket-view";
import { cn } from "@/lib/cn";

/**
 * CL Release 6.2 P1 — public knockout view with an optional toggle between the
 * graphical bracket and the compact list. Both are projections of the same
 * shared bracket model. Defaults to the graphical bracket; the list is the
 * mobile-friendly fallback.
 */
export function KnockoutBracketToggle({
  bracketRounds,
  listRounds,
  placements,
  numberEntries,
  heading = "K.-o.-Baum",
  description = null,
  notice = null,
  emptyState = null,
}: {
  bracketRounds: BracketRound[];
  listRounds: KnockoutRoundView[];
  placements: KnockoutPlacementView[];
  numberEntries: Array<[string, number]>;
  heading?: string;
  description?: string | null;
  notice?: string | null;
  emptyState?: string | null;
}) {
  const [view, setView] = useState<"bracket" | "liste">("bracket");
  const hasBracket = bracketRounds.length > 0;
  const numberById = new Map(numberEntries);

  if (!hasBracket) {
    return (
      <TournamentKnockoutRounds
        heading={heading}
        description={description}
        notice={notice}
        emptyState={emptyState}
        rounds={listRounds}
        placements={placements}
        showStatus
        logoFallback="initial"
        layout="stack"
      />
    );
  }

  return (
    <section className="mt-8 min-w-0 max-w-full" aria-labelledby="ko-baum-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="ko-baum-heading" className="font-display text-2xl font-bold tracking-wide text-ink uppercase">
          {heading}
        </h2>
        <div className="inline-flex overflow-hidden rounded-lg border border-line" role="group" aria-label="Darstellung">
          {(["bracket", "liste"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setView(option)}
              aria-pressed={view === option}
              className={cn(
                "h-9 px-4 text-[12px] font-semibold tracking-[0.06em] uppercase transition-colors",
                view === option ? "bg-navy text-white" : "bg-white text-ink hover:bg-surface",
              )}
            >
              {option === "bracket" ? "Turnierbaum" : "Liste"}
            </button>
          ))}
        </div>
      </div>
      {description ? <p className="mt-2 max-w-3xl text-[14px] leading-6 text-muted">{description}</p> : null}
      {notice ? (
        <p className="mt-4 rounded-[8px] border border-brand-blue/20 bg-[#f2f7ff] px-3.5 py-3 text-[13px] leading-5 text-ink">
          {notice}
        </p>
      ) : null}

      {view === "bracket" ? (
        <>
          <p className="mt-3 text-[12px] font-medium text-muted lg:hidden">
            Turnierbaum seitlich wischen, um alle Runden zu sehen – oder zur Liste wechseln.
          </p>
          <KnockoutBracket rounds={bracketRounds} numberById={numberById} />
          {placements.length > 0 ? (
            <TournamentKnockoutRounds
              heading="Platzierungen"
              rounds={[]}
              placements={placements}
            />
          ) : null}
        </>
      ) : (
        <TournamentKnockoutRounds
          heading="Alle Spiele"
          rounds={listRounds}
          placements={placements}
          showStatus
          logoFallback="initial"
          layout="stack"
        />
      )}
    </section>
  );
}
