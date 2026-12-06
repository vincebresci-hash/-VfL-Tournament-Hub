/**
 * Release 7.1H — ONE central live-qualification projection for CL, classic,
 * tables, bracket marks and My Team. Interim live scores never influence this
 * module (callers must pass official completed standings only).
 */

import {
  championsLeagueQualificationState,
  championsLeagueRowQualification,
  type ChampionsLeagueQualificationState,
  type ChampionsLeagueRowQualification,
} from "@/lib/tournaments/champions-league-public";

export type LiveQualificationMode = "champions-league" | "classic-groups" | "none";

/** planned = no games yet; provisional = in progress; official = phase complete / KO fixed. */
export type LiveQualificationPhase = "planned" | "provisional" | "official" | "none";

export type LiveRowQualification = "qualified" | "provisional" | "planned" | "none";

export type LiveQualificationInput = {
  mode: LiveQualificationMode;
  /** CL Top 4/8/16 from stored KO config. Classic uses per-group top N (default 2). */
  cutoff: number;
  standingsPlayed: readonly { played: number }[];
  phaseComplete: boolean;
  /** When KO bracket already has real results, marks become official even mid-display. */
  knockoutFixed?: boolean;
};

export type LiveQualificationModel = {
  mode: LiveQualificationMode;
  phase: LiveQualificationPhase;
  cutoff: number;
  tableTitle: string;
  legend: string | null;
  showMarks: boolean;
};

function mapClState(state: ChampionsLeagueQualificationState): LiveQualificationPhase {
  switch (state) {
    case "final":
      return "official";
    case "provisional":
      return "provisional";
    case "none":
    default:
      return "planned";
  }
}

function mapClRow(mark: ChampionsLeagueRowQualification): LiveRowQualification {
  switch (mark) {
    case "qualified":
      return "qualified";
    case "provisional":
      return "provisional";
    case "none":
    default:
      return "none";
  }
}

export function buildLiveQualificationModel(
  input: LiveQualificationInput,
): LiveQualificationModel {
  if (input.mode === "none" || input.cutoff < 1) {
    return {
      mode: "none",
      phase: "none",
      cutoff: 0,
      tableTitle: "Tabelle",
      legend: null,
      showMarks: false,
    };
  }

  if (input.mode === "champions-league") {
    const clState = championsLeagueQualificationState({
      complete: input.phaseComplete || Boolean(input.knockoutFixed),
      standings: input.standingsPlayed,
    });
    const phase =
      input.knockoutFixed && clState !== "none" ? "official" : mapClState(clState);
    const cutoff = input.cutoff as 4 | 8 | 16;
    return {
      mode: "champions-league",
      phase,
      cutoff,
      tableTitle: "Gesamttabelle – Ligaphase",
      legend:
        phase === "official"
          ? `Platz 1–${cutoff}: für die K.-o.-Runde qualifiziert`
          : phase === "provisional"
            ? `Platz 1–${cutoff}: aktueller (vorläufiger) K.-o.-Qualifikationsplatz`
            : `Die besten ${cutoff} Plätze sind für die K.-o.-Runde vorgesehen`,
      showMarks: phase !== "planned" && phase !== "none",
    };
  }

  // Classic groups: dynamic top-N (existing generate uses Top 2).
  const anyPlayed = input.standingsPlayed.some((row) => row.played > 0);
  const phase: LiveQualificationPhase = input.knockoutFixed
    ? "official"
    : input.phaseComplete
      ? "official"
      : anyPlayed
        ? "provisional"
        : "planned";

  return {
    mode: "classic-groups",
    phase,
    cutoff: input.cutoff,
    tableTitle: "Gruppen & Tabellen",
    legend:
      phase === "official"
        ? `Platz 1–${input.cutoff}: für die K.-o.-Runde qualifiziert`
        : phase === "provisional"
          ? `Platz 1–${input.cutoff}: aktueller (vorläufiger) K.-o.-Qualifikationsplatz`
          : `Die besten ${input.cutoff} je Gruppe sind für die K.-o.-Runde vorgesehen`,
    showMarks: phase === "provisional" || phase === "official",
  };
}

export function liveRowQualification(input: {
  rank: number;
  model: LiveQualificationModel;
}): LiveRowQualification {
  if (!input.model.showMarks || input.model.mode === "none") {
    return "none";
  }
  if (input.rank < 1 || input.rank > input.model.cutoff) {
    return "none";
  }
  if (input.model.mode === "champions-league") {
    const cl = championsLeagueRowQualification({
      rank: input.rank,
      state:
        input.model.phase === "official"
          ? "final"
          : input.model.phase === "provisional"
            ? "provisional"
            : "none",
      knockoutCutoff: input.model.cutoff as 4 | 8 | 16,
    });
    return mapClRow(cl);
  }
  if (input.model.phase === "official") return "qualified";
  if (input.model.phase === "provisional") return "provisional";
  if (input.model.phase === "planned") return "planned";
  return "none";
}

export function qualificationRowClassName(mark: LiveRowQualification, isBoundary: boolean) {
  const base = isBoundary ? "border-b-[3px] border-emerald-700" : "border-t border-line";
  if (mark === "qualified") {
    return `${base} bg-emerald-50`;
  }
  if (mark === "provisional") {
    return `${base} bg-emerald-50/60`;
  }
  if (mark === "planned") {
    return `${base} bg-surface/60`;
  }
  return base;
}

export function inferClassicCutoffFromKnockoutSize(firstRoundMatchCount: number): number {
  // Two teams per first-round match, distributed across groups → per-group top-N
  // is typically 2 (qualifyTopTwo). Keep dynamic if bracket size implies otherwise.
  if (firstRoundMatchCount <= 0) return 2;
  return 2;
}
