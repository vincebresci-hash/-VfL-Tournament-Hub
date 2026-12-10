import type { CompetitionFormat } from "@/lib/schedule/competition-config";

/**
 * Central league/group-phase label by configured competition mode.
 * Display-only — does not change tournament data or schedule logic.
 */
export function leaguePhaseDisplayLabel(
  competitionFormat: CompetitionFormat | null | undefined,
): string {
  if (competitionFormat === "champions-league") return "Ligaphase";
  return "Gruppenphase";
}

/**
 * Match badge / meta phase label for helper + public surfaces.
 * Knockout uses the round label; league/group phase follows competition mode.
 */
export function matchPhaseDisplayLabel(input: {
  phase: "group" | "knockout" | string | null | undefined;
  competitionFormat?: CompetitionFormat | null;
  roundLabel?: string | null;
  /** Classic multi-group: optional concrete group name on public cards. */
  groupName?: string | null;
  preferGroupName?: boolean;
}): string {
  if (input.phase === "knockout") {
    return input.roundLabel?.trim() || "K.-o.-Runde";
  }
  if (input.competitionFormat === "champions-league") {
    return "Ligaphase";
  }
  if (input.preferGroupName) {
    const group = input.groupName?.trim();
    if (group) return group;
  }
  return leaguePhaseDisplayLabel(input.competitionFormat);
}
