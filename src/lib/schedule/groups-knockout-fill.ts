/**
 * Module F — fill empty groups-KO first-round placeholders after the group
 * stage is complete. Pure: never invents a new bracket, never overwrites a
 * filled slot or a match with a result.
 */

import {
  buildKnockoutQualificationPreview,
  type KnockoutPreviewMatch,
} from "@/lib/schedule/knockout-preview";
import type { KnockoutOptions, KnockoutRound } from "@/lib/schedule/knockout";
import { matchSideParticipantId } from "@/lib/schedule/admin";
import type { KnockoutSlot, TournamentMatchRecord } from "@/types/schedule";

export type GroupsKnockoutFillAssignment = {
  id: string;
  slot: KnockoutSlot;
  participantId: string;
};

export function inferGroupsKnockoutOptions(
  knockoutMatches: readonly Pick<TournamentMatchRecord, "round">[],
): KnockoutOptions | null {
  const rounds = new Set(knockoutMatches.map((match) => match.round).filter(Boolean));
  const format = rounds.has("round-of-16") ? 16 : rounds.has("quarterfinal") ? 8 : rounds.has("semifinal") || rounds.has("final") ? 4 : null;
  if (!format) {
    return null;
  }
  return {
    format,
    includeThirdPlace: rounds.has("third-place"),
    includePlacement5: rounds.has("placement-5"),
    includePlacement7: rounds.has("placement-7"),
  };
}

function firstRoundName(format: 4 | 8 | 16): KnockoutRound {
  if (format === 16) return "round-of-16";
  if (format === 8) return "quarterfinal";
  return "semifinal";
}

export function planGroupsKnockoutQualifierFill(input: {
  groups: Array<{ id: string }>;
  memberIdsByGroupId: Record<string, string[]>;
  matches: readonly KnockoutPreviewMatch[];
  knockoutMatches: readonly TournamentMatchRecord[];
}): { assignments: GroupsKnockoutFillAssignment[]; error: string | null; skipped: string | null } {
  if (input.knockoutMatches.length === 0) {
    return { assignments: [], error: null, skipped: "no-knockout" };
  }
  const options = inferGroupsKnockoutOptions(input.knockoutMatches);
  if (!options) {
    return { assignments: [], error: null, skipped: "unknown-bracket" };
  }
  const preview = buildKnockoutQualificationPreview({
    groups: input.groups,
    memberIdsByGroupId: input.memberIdsByGroupId,
    matches: input.matches,
    options,
  });
  if (!preview.progress.complete) {
    return { assignments: [], error: null, skipped: "groups-incomplete" };
  }
  if (preview.plan.error) {
    return { assignments: [], error: preview.plan.error, skipped: null };
  }

  const firstRound = firstRoundName(options.format);
  const planned = preview.plan.matches
    .filter((match) => match.round === firstRound)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const existing = input.knockoutMatches
    .filter((match) => match.round === firstRound)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));

  if (planned.length === 0 || existing.length !== planned.length) {
    return {
      assignments: [],
      error: "Die vorhandene KO-Runde passt nicht zur Gruppenqualifikation. Es wurde nichts eingesetzt.",
      skipped: null,
    };
  }

  const assignments: GroupsKnockoutFillAssignment[] = [];
  for (let index = 0; index < existing.length; index += 1) {
    const current = existing[index]!;
    const plan = planned[index]!;
    if (current.status === "completed" || current.homeScore != null || current.awayScore != null) {
      continue;
    }
    const sides: Array<[KnockoutSlot, string | null, string | null]> = [
      ["home", matchSideParticipantId(current, "home"), plan.homeId],
      ["away", matchSideParticipantId(current, "away"), plan.awayId],
    ];
    for (const [slot, occupied, plannedId] of sides) {
      if (occupied || !plannedId) {
        continue;
      }
      assignments.push({ id: current.id, slot, participantId: plannedId });
    }
  }
  return { assignments, error: null, skipped: null };
}
