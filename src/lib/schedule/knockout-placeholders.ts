/**
 * CL Release 6.1 §E — full knockout bracket with placeholders, before any team
 * has qualified. Every round is described with the slot it will be filled from:
 *   - first round: "Platz 1" … "Platz N" (seeded by the stored cutoff);
 *   - later rounds: "Sieger VF 1", "Sieger HF 2" (winner of a prior match);
 *   - third place: "Verlierer HF 1" / "Verlierer HF 2".
 *
 * This lets the whole final round be planned and shown before the league phase
 * finishes. The real qualified teams are inserted into these slots afterwards
 * (that persistence step is handled by the knockout apply path). Pure: reuses
 * the authoritative bracket structure, derives only labels.
 */

import {
  knockoutRoundLabel,
  type KnockoutOptions,
  type KnockoutPlanMatch,
  type KnockoutRound,
  type KnockoutSlot,
} from "@/lib/schedule/knockout";
import { buildLeagueKnockoutPlan } from "@/lib/schedule/league-phase";

const ROUND_ABBREV: Partial<Record<KnockoutRound, string>> = {
  "round-of-16": "AF",
  quarterfinal: "VF",
  semifinal: "HF",
  final: "Finale",
};

function roundAbbrev(round: KnockoutRound): string {
  return ROUND_ABBREV[round] ?? knockoutRoundLabel[round];
}

export type KnockoutBracketSlot = {
  key: string;
  round: KnockoutRound;
  roundLabel: string;
  homeLabel: string;
  awayLabel: string;
  sortOrder: number;
};

export type KnockoutPlaceholderBracket = {
  matches: KnockoutBracketSlot[];
  error: string | null;
};

/**
 * Build the complete bracket for a cutoff/options combination using synthetic
 * seeds, so it can be shown and planned before qualification. Labels only — no
 * real participant ids are involved.
 */
export function buildKnockoutPlaceholderBracket(
  options: KnockoutOptions,
): KnockoutPlaceholderBracket {
  const ranked = Array.from({ length: options.format }, (_unused, index) => ({
    participantId: `seed-${index + 1}`,
    rank: index + 1,
  }));
  const plan = buildLeagueKnockoutPlan(options, ranked);
  if (plan.error) {
    return { matches: [], error: plan.error };
  }

  const sorted = [...plan.matches].sort((left, right) => left.sortOrder - right.sortOrder);

  // 1-based index of each match within its round, for "VF 1", "HF 2" labels.
  const indexByKey = new Map<string, number>();
  const seenPerRound = new Map<KnockoutRound, number>();
  for (const match of sorted) {
    const next = (seenPerRound.get(match.round) ?? 0) + 1;
    seenPerRound.set(match.round, next);
    indexByKey.set(match.key, next);
  }

  const feederLabel = (targetKey: string, slot: KnockoutSlot): string => {
    for (const match of plan.matches) {
      if (match.nextKey === targetKey && match.nextSlot === slot) {
        return `Sieger ${roundAbbrev(match.round)} ${indexByKey.get(match.key)}`;
      }
      if (match.loserNextKey === targetKey && match.loserNextSlot === slot) {
        return `Verlierer ${roundAbbrev(match.round)} ${indexByKey.get(match.key)}`;
      }
    }
    return "offen";
  };

  const slotLabel = (match: KnockoutPlanMatch, slot: KnockoutSlot): string => {
    const id = slot === "home" ? match.homeId : match.awayId;
    if (id && id.startsWith("seed-")) {
      return `Platz ${id.slice("seed-".length)}`;
    }
    if (id == null) {
      return feederLabel(match.key, slot);
    }
    return id;
  };

  return {
    matches: sorted.map((match) => ({
      key: match.key,
      round: match.round,
      roundLabel: knockoutRoundLabel[match.round],
      homeLabel: slotLabel(match, "home"),
      awayLabel: slotLabel(match, "away"),
      sortOrder: match.sortOrder,
    })),
    error: null,
  };
}
