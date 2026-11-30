/**
 * CL Release 6.1 §E — knockout persistence helpers (pure).
 *
 * Two concerns, both independent of the database:
 *   1. buildChampionsLeagueKnockoutSeedPlan — the full bracket as persistable
 *      rows BEFORE qualification. First-round slots carry the league rank they
 *      will be filled from (homeSeed / awaySeed); later rounds carry no seeds
 *      and rely on the winner/loser links. No fake teams are produced.
 *   2. fillKnockoutSeeds — once the league table is final, which real team goes
 *      into which still-empty seeded slot. Idempotent: never fills a slot that
 *      already has a team, never touches a match that already has a result, and
 *      only ever sets participants (kick-off time, field and links are left to
 *      the caller to preserve).
 */

import {
  type KnockoutOptions,
  type KnockoutRound,
  type KnockoutSlot,
} from "@/lib/schedule/knockout";
import { buildLeagueKnockoutPlan } from "@/lib/schedule/league-phase";

export type KnockoutSeedPlanRow = {
  key: string;
  round: KnockoutRound;
  /** League rank filling the home slot (first round only), else null. */
  homeSeed: number | null;
  awaySeed: number | null;
  nextKey: string | null;
  nextSlot: KnockoutSlot | null;
  loserNextKey: string | null;
  loserNextSlot: KnockoutSlot | null;
  sortOrder: number;
};

function seedOf(id: string | null): number | null {
  if (id == null) return null;
  const match = /^seed-(\d+)$/.exec(id);
  return match ? Number(match[1]) : null;
}

/**
 * Full bracket for a cutoff/options combination as persistable rows, using the
 * authoritative seeding. The format must match the stored knockout cutoff.
 */
export function buildChampionsLeagueKnockoutSeedPlan(
  options: KnockoutOptions,
): { rows: KnockoutSeedPlanRow[]; error: string | null } {
  const ranked = Array.from({ length: options.format }, (_unused, index) => ({
    participantId: `seed-${index + 1}`,
    rank: index + 1,
  }));
  const plan = buildLeagueKnockoutPlan(options, ranked);
  if (plan.error) {
    return { rows: [], error: plan.error };
  }
  const rows = plan.matches.map((match) => ({
    key: match.key,
    round: match.round,
    homeSeed: seedOf(match.homeId),
    awaySeed: seedOf(match.awayId),
    nextKey: match.nextKey,
    nextSlot: match.nextSlot,
    loserNextKey: match.loserNextKey,
    loserNextSlot: match.loserNextSlot,
    sortOrder: match.sortOrder,
  }));
  return { rows, error: null };
}

export type KnockoutSeedMatch = {
  id: string;
  homeSeed: number | null;
  awaySeed: number | null;
  /** Current participant in each slot (null = still a placeholder). */
  homeParticipantId: string | null;
  awayParticipantId: string | null;
  /** True once this knockout match already has a recorded result. */
  hasResult: boolean;
};

export type KnockoutSeedFillAssignment = {
  id: string;
  slot: KnockoutSlot;
  participantId: string;
  seed: number;
};

/**
 * Which real teams fill the still-empty seeded slots once the league table is
 * final. `standings` must be the complete final table (rank -> participant).
 * Returns an error if a referenced seed has no team (table not final / too few
 * teams) so the caller never writes a half-filled bracket.
 */
export function fillKnockoutSeeds(input: {
  standings: readonly { rank: number; participantId: string }[];
  matches: readonly KnockoutSeedMatch[];
}): { assignments: KnockoutSeedFillAssignment[]; error: string | null } {
  const teamByRank = new Map<number, string>();
  for (const row of input.standings) {
    if (!teamByRank.has(row.rank)) {
      teamByRank.set(row.rank, row.participantId);
    }
  }

  const assignments: KnockoutSeedFillAssignment[] = [];
  for (const match of input.matches) {
    if (match.hasResult) {
      // A played knockout match is never re-seeded.
      continue;
    }
    const slots: [KnockoutSlot, number | null, string | null][] = [
      ["home", match.homeSeed, match.homeParticipantId],
      ["away", match.awaySeed, match.awayParticipantId],
    ];
    for (const [slot, seed, current] of slots) {
      if (seed == null || current != null) {
        // Not a seeded placeholder, or already filled → leave untouched.
        continue;
      }
      const participantId = teamByRank.get(seed);
      if (!participantId) {
        return {
          assignments: [],
          error: `Für Platz ${seed} ist noch keine Mannschaft in der Endtabelle vorhanden.`,
        };
      }
      assignments.push({ id: match.id, slot, participantId, seed });
    }
  }
  return { assignments, error: null };
}
