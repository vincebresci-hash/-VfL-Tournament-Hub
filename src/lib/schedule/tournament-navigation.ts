/**
 * CL Release 6.2 §B — one source of truth for mode-dependent navigation, used
 * by BOTH the admin chrome and the public stage so the two never diverge.
 *
 * The stored competition mode is authoritative. "Bambini/Funino ohne Wertung"
 * is not a stored format; it is derived from the age group or a no-scoring play
 * format (the same signal the PDF uses for its schedule-only layout).
 *
 * Only ONE knockout entry is ever shown; what it loads is decided by the mode.
 */

import type { CompetitionFormat } from "@/lib/schedule/competition-config";

export type TournamentMode =
  | "champions-league"
  | "groups-knockout"
  | "round-robin"
  | "bambini-no-scoring";

const BAMBINI_AGE = /\bbambini\b|\bg-?jugend\b|\bminis?\b/i;
const BAMBINI_FORMAT = /\bbambini\b|\bkinderfestival\b|\bfunino\b|\bohne\s+(?:ergebnisse?|wertung|tabelle)\b/i;

/** A tournament counts as "ohne Wertung" by an explicit age group or play format. */
export function isBambiniWithoutScoring(input: {
  ageGroup?: string | null;
  playFormat?: string | null;
}): boolean {
  return Boolean(
    (input.ageGroup && BAMBINI_AGE.test(input.ageGroup)) ||
      (input.playFormat && BAMBINI_FORMAT.test(input.playFormat)),
  );
}

/** Authoritative scoring gate for admin/helper/result mutations. */
export function tournamentScoringEnabled(input: {
  competitionFormat?: CompetitionFormat | null;
  groupCount?: number;
  ageGroup?: string | null;
  playFormat?: string | null;
}): boolean {
  return (
    resolveTournamentMode({
      competitionFormat: input.competitionFormat ?? null,
      groupCount: input.groupCount ?? 0,
      ageGroup: input.ageGroup,
      playFormat: input.playFormat,
    }) !== "bambini-no-scoring"
  );
}

/**
 * Resolve the effective display mode.
 * 1) Explicit stored Bambini
 * 2) Explicit Champions League (never demoted by Bambini text)
 * 3) Legacy ageGroup/playFormat Bambini inference
 * 4) Classic groups / round-robin
 */
export function resolveTournamentMode(input: {
  competitionFormat: CompetitionFormat | null;
  groupCount: number;
  ageGroup?: string | null;
  playFormat?: string | null;
}): TournamentMode {
  if (input.competitionFormat === "bambini") {
    return "bambini-no-scoring";
  }
  if (input.competitionFormat === "champions-league") {
    return "champions-league";
  }
  if (isBambiniWithoutScoring(input)) {
    return "bambini-no-scoring";
  }
  if (input.competitionFormat === "groups-knockout" || input.groupCount > 0) {
    return "groups-knockout";
  }
  return "round-robin";
}

export type TournamentNavModel = {
  mode: TournamentMode;
  /** The standings area (Ligatabelle / group tables / Gesamttabelle). */
  showTable: boolean;
  /** Group management/display (admin groups page, public Gruppen tab). */
  showGroups: boolean;
  /** Champions-League single league table (vs. classic group tables). */
  singleLeagueTable: boolean;
  showSchedule: boolean;
  /** The single knockout entry. */
  showKnockout: boolean;
  /** Result entry / tables exist at all (false for a no-scoring festival). */
  showResults: boolean;
  showLive: boolean;
  /** Label for the standings/groups preparation entry. */
  tableLabel: string;
  groupsLabel: string;
};

/**
 * The navigation model for a mode. `hasKnockout` reflects whether a knockout is
 * actually planned/stored — round robin shows the knockout entry only when an
 * end round exists; the other modes decide it purely from the mode.
 */
export function tournamentNavigationModel(input: {
  mode: TournamentMode;
  hasKnockout?: boolean;
}): TournamentNavModel {
  const hasKnockout = input.hasKnockout ?? false;
  switch (input.mode) {
    case "champions-league":
      return {
        mode: input.mode,
        showTable: true,
        showGroups: false,
        singleLeagueTable: true,
        showSchedule: true,
        showKnockout: true,
        showResults: true,
        showLive: true,
        tableLabel: "Ligatabelle",
        groupsLabel: "Ligaphase",
      };
    case "groups-knockout":
      return {
        mode: input.mode,
        showTable: true,
        showGroups: true,
        singleLeagueTable: false,
        showSchedule: true,
        showKnockout: true,
        showResults: true,
        showLive: true,
        tableLabel: "Tabelle",
        groupsLabel: "Gruppen",
      };
    case "round-robin":
      return {
        mode: input.mode,
        showTable: true,
        showGroups: false,
        singleLeagueTable: false,
        showSchedule: true,
        // No knockout unless an end round is actually planned.
        showKnockout: hasKnockout,
        showResults: true,
        showLive: true,
        tableLabel: "Gesamttabelle",
        groupsLabel: "Gruppen",
      };
    case "bambini-no-scoring":
    default:
      return {
        mode: "bambini-no-scoring",
        showTable: false,
        showGroups: true,
        singleLeagueTable: false,
        showSchedule: true,
        showKnockout: false,
        showResults: false,
        showLive: true,
        tableLabel: "Tabelle",
        groupsLabel: "Gruppen",
      };
  }
}
