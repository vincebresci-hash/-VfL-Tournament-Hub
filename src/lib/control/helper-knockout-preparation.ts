import type { AdminTournamentStage } from "@/lib/db/schedule-queries";
import type { StoredLeagueScheduleConfig } from "@/lib/db/league-config-read";
import type { QualifierFillAssignment } from "@/lib/db/knockout-qualifier-fill";
import {
  buildControlKnockoutPreparation,
  type ControlKnockoutPreparation,
} from "@/lib/control/control-knockout-preparation";
import { helperCanAccessField } from "@/lib/control/helper-field-access";

export type HelperKnockoutPreparation = ControlKnockoutPreparation & {
  scopedSlotCount: number;
  scopedAssignedCount: number;
  canFillScoped: boolean;
};

type Stage = Pick<AdminTournamentStage, "ready" | "groups" | "memberIdsByGroupId" | "matches">;

function firstRound(cutoff: 4 | 8 | 16) {
  return cutoff === 4 ? "semifinal" : cutoff === 8 ? "quarterfinal" : "round-of-16";
}

export function buildHelperKnockoutPreparation(input: {
  stage: Stage;
  config: StoredLeagueScheduleConfig;
  locked: boolean;
  tournamentId: string;
  grantedFieldIds: readonly string[];
}): HelperKnockoutPreparation | null {
  const model = buildControlKnockoutPreparation(input);
  if (!model) return null;
  const matches = input.stage.matches.filter((match) =>
    match.tournamentId === input.tournamentId &&
    match.phase === "knockout" && match.round === firstRound(model.cutoff) &&
    match.fieldId != null && helperCanAccessField(input.grantedFieldIds, match.fieldId),
  );
  const scopedSlotCount = matches.length * 2;
  const scopedAssignedCount = matches.reduce((count, match) => count +
    Number(match.homeApplicationId != null || match.homeExternalTeamId != null) +
    Number(match.awayApplicationId != null || match.awayExternalTeamId != null), 0);
  return {
    ...model, scopedSlotCount, scopedAssignedCount,
    canFillScoped: model.status === "ready" && scopedAssignedCount < scopedSlotCount,
  };
}

/**
 * Restrict the existing final-table assignment plan to empty slots in this
 * authenticated helper's first-round matches. Never trust a client field or
 * participant id. The existing per-match helper RPC validates scope again.
 */
export function scopeHelperQualifierAssignments(input: {
  stage: Pick<Stage, "matches">;
  assignments: readonly QualifierFillAssignment[];
  cutoff: 4 | 8 | 16;
  tournamentId: string;
  grantedFieldIds: readonly string[];
}): QualifierFillAssignment[] {
  const byId = new Map(input.stage.matches.map((match) => [match.id, match]));
  return input.assignments.filter((assignment) => {
    const match = byId.get(assignment.id);
    if (!match || match.tournamentId !== input.tournamentId || match.fieldId == null ||
        !helperCanAccessField(input.grantedFieldIds, match.fieldId) ||
        match.phase !== "knockout" || match.round !== firstRound(input.cutoff) ||
        match.status !== "scheduled" || match.homeScore != null || match.awayScore != null ||
        match.pausedAt != null) return false;
    return assignment.slot === "home"
      ? match.homeSeed != null && match.homeApplicationId == null && match.homeExternalTeamId == null
      : match.awaySeed != null && match.awayApplicationId == null && match.awayExternalTeamId == null;
  });
}
