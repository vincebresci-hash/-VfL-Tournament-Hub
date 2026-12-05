/**
 * CL Release 6.1 §A / Release 7.0.2 — tournament-scoped club identity WITHOUT a
 * mandatory club_id.
 *
 * The same-club protection must no longer block only because a team has no
 * club_id, and it must stay correct when club_id and name evidence are mixed.
 * Each participant emits identity *signals*:
 *   - `club:<club_id>`  when a stored club id is present;
 *   - `name:<key>`      a conservative, variant-stripped, normalised name key
 *                       (so "VfL Kirchheim", "VfL Kirchheim I" and "…II" match).
 *
 * Union rules (Release 7.0.2 hardening):
 *   - shared `club_id` always unions;
 *   - shared name key unions when it does not bridge two *different* club_ids
 *     (transitively). A wrong denormalized name must never merge Normannia into
 *     Kirchheim when both rows already carry distinct valid club_ids;
 *   - club_id + name-only teammate with the same key still unions;
 *   - two name-only teams with the same key still union.
 *
 * A team with no usable signal at all (empty / unusable name, no club_id) is
 * `ambiguous`: it becomes its own singleton identity — never merged into
 * another club — and is surfaced for clarification.
 *
 * Pure: no DB, no React, no mutation of the source data.
 */

import { clubCanonicalKey } from "@/lib/schedule/club-assignment-suggest";

export type ParticipantIdentityInput = {
  participantId: string;
  clubId: string | null;
  teamName?: string | null;
  /** Optional club-name hint carried on the team (preferred over teamName). */
  clubName?: string | null;
};

export type ClubIdentityGroup = {
  /** Stable identity shared by every participant in this club. */
  identity: string;
  /** Human label for the club (shortest member name), for the compact UI. */
  label: string;
  /** Participant ids in this club, in input order. */
  participantIds: string[];
  /** True when at least one member carries a stored club_id. */
  hasClubId: boolean;
  /** True when no member had any usable identity signal. */
  ambiguous: boolean;
};

export type TournamentClubIdentities = {
  /** participantId -> stable club identity (every participant has one). */
  identityByParticipant: Record<string, string>;
  /** All clubs (including single-team clubs), sorted by identity. */
  groups: ClubIdentityGroup[];
  /** Only clubs with two or more teams — the detected multi-entries. */
  multiTeamGroups: ClubIdentityGroup[];
  /** Participant ids with no usable identity signal (need clarification). */
  ambiguous: string[];
};

/** A name must carry at least one distinctive token to be a usable signal. */
function nameSignal(input: ParticipantIdentityInput): string | null {
  const key = clubCanonicalKey(input.clubName?.trim() || input.teamName?.trim() || "");
  if (!key || key.replace(/[^a-z0-9]/g, "").length < 2) {
    return null;
  }
  return `name:${key}`;
}

function clubSignal(input: ParticipantIdentityInput): string | null {
  const clubId = input.clubId?.trim();
  return clubId ? `club:${clubId}` : null;
}

function displayLabel(input: ParticipantIdentityInput): string {
  return (input.clubName?.trim() || input.teamName?.trim() || "Unbenanntes Team");
}

/** Minimal union-find over participant indices. */
class UnionFind {
  private readonly parent: number[];
  constructor(size: number) {
    this.parent = Array.from({ length: size }, (_unused, i) => i);
  }
  find(x: number): number {
    let root = x;
    while (this.parent[root] !== root) {
      root = this.parent[root];
    }
    // Path compression.
    let node = x;
    while (this.parent[node] !== root) {
      const next = this.parent[node];
      this.parent[node] = root;
      node = next;
    }
    return root;
  }
  union(a: number, b: number): void {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) {
      // Keep the lower index as the root for determinism.
      if (ra < rb) {
        this.parent[rb] = ra;
      } else {
        this.parent[ra] = rb;
      }
    }
  }
}

function clubIdsInComponent(
  uf: UnionFind,
  participants: readonly ParticipantIdentityInput[],
  index: number,
): Set<string> {
  const root = uf.find(index);
  const ids = new Set<string>();
  participants.forEach((participant, i) => {
    if (uf.find(i) !== root) return;
    const clubId = clubSignal(participant);
    if (clubId) ids.add(clubId);
  });
  return ids;
}

export function resolveTournamentClubIdentities(
  participants: readonly ParticipantIdentityInput[],
): TournamentClubIdentities {
  const n = participants.length;
  const uf = new UnionFind(n);
  const hasSignal: boolean[] = new Array(n).fill(false);

  // Pass 1: hard partitions by club_id.
  const clubOwner = new Map<string, number>();
  participants.forEach((participant, index) => {
    const club = clubSignal(participant);
    const name = nameSignal(participant);
    if (club || name) {
      hasSignal[index] = true;
    }
    if (!club) return;
    const owner = clubOwner.get(club);
    if (owner === undefined) {
      clubOwner.set(club, index);
    } else {
      uf.union(owner, index);
    }
  });

  // Pass 2: name keys may attach name-only teams or expand a single club_id
  // component, but must never merge two distinct club_id components.
  const nameOwner = new Map<string, number>();
  participants.forEach((participant, index) => {
    const name = nameSignal(participant);
    if (!name) return;
    const owner = nameOwner.get(name);
    if (owner === undefined) {
      nameOwner.set(name, index);
      return;
    }
    const left = clubIdsInComponent(uf, participants, owner);
    const right = clubIdsInComponent(uf, participants, index);
    const bridgesDistinctClubIds =
      left.size > 0 &&
      right.size > 0 &&
      [...left].every((id) => !right.has(id));
    if (bridgesDistinctClubIds) {
      return;
    }
    uf.union(owner, index);
  });

  // Build components keyed by root index.
  const membersByRoot = new Map<number, number[]>();
  participants.forEach((_participant, index) => {
    const root = uf.find(index);
    const members = membersByRoot.get(root);
    if (members) {
      members.push(index);
    } else {
      membersByRoot.set(root, [index]);
    }
  });

  const identityByParticipant: Record<string, string> = {};
  const groups: ClubIdentityGroup[] = [];
  const ambiguous: string[] = [];

  for (const [root, memberIndices] of membersByRoot) {
    const rootParticipant = participants[root];
    // Identity is derived from the deterministic root participant id so it is
    // stable across runs and independent of output ordering.
    const groupAmbiguous = memberIndices.every((i) => !hasSignal[i]);
    const identity = groupAmbiguous
      ? `ambiguous:${rootParticipant.participantId}`
      : `club:${rootParticipant.participantId}`;
    const participantIds = memberIndices.map((i) => participants[i].participantId);
    const hasClubId = memberIndices.some((i) => clubSignal(participants[i]) !== null);
    // Label: the shortest member name (ties broken by participant id order).
    const label = memberIndices
      .map((i) => displayLabel(participants[i]))
      .reduce((shortest, candidate) => (candidate.length < shortest.length ? candidate : shortest));

    for (const id of participantIds) {
      identityByParticipant[id] = identity;
    }
    if (groupAmbiguous) {
      ambiguous.push(...participantIds);
    }
    groups.push({ identity, label, participantIds, hasClubId, ambiguous: groupAmbiguous });
  }

  groups.sort((a, b) => a.identity.localeCompare(b.identity));
  const multiTeamGroups = groups.filter((group) => group.participantIds.length >= 2);
  return { identityByParticipant, groups, multiTeamGroups, ambiguous };
}

/**
 * participantId -> stable club identity, for the league generator's
 * `clubByTeamId`. Every participant has an identity; two share it iff they are
 * the same club. Ambiguous teams get their own unique identity (never merged).
 */
export function sameClubIdentityMap(
  participants: readonly ParticipantIdentityInput[],
): Record<string, string> {
  return resolveTournamentClubIdentities(participants).identityByParticipant;
}

/** Participant ids that still need manual clarification (no usable signal). */
export function ambiguousClubParticipants(
  participants: readonly ParticipantIdentityInput[],
): string[] {
  return resolveTournamentClubIdentities(participants).ambiguous;
}
