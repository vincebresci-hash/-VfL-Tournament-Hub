/**
 * CL Release 6.1 §B — tournament-scoped automatic team numbering.
 *
 * When two or more teams belong to the same club, their display names are
 * numbered consistently: "VfL Kirchheim I" + "VfL Kirchheim" become
 * "VfL Kirchheim 1" + "VfL Kirchheim 2" (three teams → 1, 2, 3). Rules:
 *   - stable, deterministic numbering (independent of input order);
 *   - an existing unique number (roman or arabic) on a team is respected;
 *   - roman numerals are normalised to arabic;
 *   - an explicit manual display-name override is never renumbered;
 *   - leading club-name parts such as "1. CfR Pforzheim" are not team numbers;
 *   - single-team clubs are left exactly as the display helper renders them;
 *   - source values and participant ids are never changed.
 *
 * Pure: no DB, no React, no mutation of the source data.
 */

import { resolveTournamentClubIdentities } from "@/lib/schedule/club-identity";
import { deriveTeamDisplayName } from "@/lib/schedule/team-display-name";

export type TeamNumberingInput = {
  participantId: string;
  clubId?: string | null;
  clubName?: string | null;
  teamName?: string | null;
  /** Explicit admin-maintained display name, if the caller has one. */
  override?: string | null;
};

const ROMAN_VALUES: Record<string, number> = { i: 1, v: 5, x: 10 };

/** Parse a small roman numeral (I..XXXIX). Returns null if not a clean roman. */
function romanToInt(token: string): number | null {
  const lower = token.toLowerCase();
  if (!/^[ivx]+$/.test(lower)) return null;
  let total = 0;
  let prev = 0;
  for (let i = lower.length - 1; i >= 0; i -= 1) {
    const value = ROMAN_VALUES[lower[i] as "i" | "v" | "x"];
    if (value < prev) {
      total -= value;
    } else {
      total += value;
      prev = value;
    }
  }
  // Round-trip guard so "iiii"/"vx" style junk is rejected.
  return intToRoman(total) === lower ? total : null;
}

function intToRoman(value: number): string {
  if (value <= 0 || value >= 40) return "";
  const table: [number, string][] = [
    [10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"],
  ];
  let remaining = value;
  let out = "";
  for (const [amount, symbol] of table) {
    while (remaining >= amount) {
      out += symbol;
      remaining -= amount;
    }
  }
  return out;
}

type ParsedName = { base: string; number: number | null };

/** Split a display name into its base and a trailing team number (if any). */
function parseTrailingNumber(displayName: string): ParsedName {
  const match = displayName.match(/^(.*\S)\s+([0-9]{1,2}|[ivxIVX]+)$/);
  if (!match) {
    return { base: displayName, number: null };
  }
  const token = match[2];
  const arabic = /^[0-9]{1,2}$/.test(token) ? Number(token) : romanToInt(token);
  if (arabic == null || arabic <= 0) {
    return { base: displayName, number: null };
  }
  return { base: match[1], number: arabic };
}

/**
 * Display name per participant, with same-club teams numbered. Distinct clubs
 * and single-team clubs are returned exactly as deriveTeamDisplayName renders
 * them.
 */
export function assignTeamDisplayNames(
  participants: readonly TeamNumberingInput[],
): Record<string, string> {
  const identities = resolveTournamentClubIdentities(
    participants.map((participant) => ({
      participantId: participant.participantId,
      clubId: participant.clubId ?? null,
      teamName: participant.teamName ?? null,
      clubName: participant.clubName ?? null,
    })),
  );
  const identityByParticipant = identities.identityByParticipant;

  const byId = new Map(participants.map((participant) => [participant.participantId, participant]));
  const baseDisplay = new Map<string, string>();
  for (const participant of participants) {
    baseDisplay.set(
      participant.participantId,
      deriveTeamDisplayName({
        clubName: participant.clubName,
        teamName: participant.teamName,
        override: participant.override,
      }),
    );
  }

  // Group participant ids by resolved club identity, keeping input order.
  const membersByIdentity = new Map<string, string[]>();
  for (const participant of participants) {
    const identity = identityByParticipant[participant.participantId];
    const members = membersByIdentity.get(identity);
    if (members) {
      members.push(participant.participantId);
    } else {
      membersByIdentity.set(identity, [participant.participantId]);
    }
  }

  const result: Record<string, string> = {};
  for (const [, memberIds] of membersByIdentity) {
    // A club counts as "multi-team" only across its non-overridden members.
    const numberable = memberIds.filter((id) => !norm(byId.get(id)?.override));
    if (numberable.length < 2) {
      for (const id of memberIds) {
        result[id] = baseDisplay.get(id) ?? "Team";
      }
      continue;
    }

    // Shared base label: the shortest parsed base among numberable members.
    const parsed = new Map<string, ParsedName>();
    for (const id of numberable) {
      parsed.set(id, parseTrailingNumber(baseDisplay.get(id) ?? ""));
    }
    const groupBase = numberable
      .map((id) => parsed.get(id)!.base)
      .reduce((shortest, candidate) => (candidate.length < shortest.length ? candidate : shortest));

    // Deterministic order: by participant id.
    const ordered = [...numberable].sort((a, b) => a.localeCompare(b));
    const used = new Set<number>();
    const assigned = new Map<string, number>();

    // First pass: honour an existing, non-colliding number.
    for (const id of ordered) {
      const existing = parsed.get(id)!.number;
      if (existing != null && !used.has(existing)) {
        used.add(existing);
        assigned.set(id, existing);
      }
    }
    // Second pass: fill the remaining members with the smallest free numbers.
    let next = 1;
    for (const id of ordered) {
      if (assigned.has(id)) continue;
      while (used.has(next)) next += 1;
      used.add(next);
      assigned.set(id, next);
    }

    for (const id of memberIds) {
      const override = norm(byId.get(id)?.override);
      if (override) {
        result[id] = override;
        continue;
      }
      result[id] = `${groupBase} ${assigned.get(id)}`;
    }
  }

  return result;
}

function norm(value: string | null | undefined): string {
  return (value ?? "").replace(/\s+/g, " ").trim();
}
