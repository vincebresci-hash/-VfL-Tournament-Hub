/**
 * CL Release 6.1 §A — conservative club identity WITHOUT a mandatory club_id.
 *
 * The same-club protection must no longer block only because a team has no
 * club_id. This resolves an effective club identity per participant:
 *   1. the authoritative stored club_id when present;
 *   2. otherwise a conservative name-derived key (variant-stripped, normalised),
 *      so "VfL Kirchheim", "VfL Kirchheim I" and "VfL Kirchheim II" share one
 *      identity while "VfL Kirchheim" and "VfL Pfullingen" stay distinct.
 *
 * A team whose name yields no usable key is flagged `ambiguous` and must be
 * clarified by the admin — never silently merged, never silently relaxed.
 * Pure: no DB, no React, no mutation of the source data.
 */

import { clubCanonicalKey } from "@/lib/schedule/club-assignment-suggest";

export type ParticipantIdentityInput = {
  participantId: string;
  clubId: string | null;
  teamName?: string | null;
  /** Optional club-name hint carried on the team (e.g. external club_name). */
  clubName?: string | null;
};

export type ClubIdentitySource = "club-id" | "name" | "ambiguous";

export type ResolvedClubIdentity = {
  participantId: string;
  /** Effective identity used for same-club comparison (club_id or a name key). */
  identity: string | null;
  source: ClubIdentitySource;
  /** True only when no usable identity could be derived at all. */
  ambiguous: boolean;
};

/** A name must carry at least one distinctive token to be a usable identity. */
function nameIdentityKey(input: ParticipantIdentityInput): string | null {
  const key = clubCanonicalKey(input.clubName?.trim() || input.teamName?.trim() || "");
  // Require a key that is not purely a generic prefix / empty.
  if (!key || key.replace(/[^a-z0-9]/g, "").length < 2) {
    return null;
  }
  return `name:${key}`;
}

export function resolveClubIdentities(
  participants: readonly ParticipantIdentityInput[],
): ResolvedClubIdentity[] {
  return participants.map((participant) => {
    const clubId = participant.clubId?.trim();
    if (clubId) {
      return { participantId: participant.participantId, identity: `club:${clubId}`, source: "club-id", ambiguous: false };
    }
    const nameKey = nameIdentityKey(participant);
    if (nameKey) {
      return { participantId: participant.participantId, identity: nameKey, source: "name", ambiguous: false };
    }
    return { participantId: participant.participantId, identity: null, source: "ambiguous", ambiguous: true };
  });
}

/** participantId -> effective identity (null only for ambiguous teams). */
export function clubIdentityMap(
  participants: readonly ParticipantIdentityInput[],
): Record<string, string | null> {
  const map: Record<string, string | null> = {};
  for (const resolved of resolveClubIdentities(participants)) {
    map[resolved.participantId] = resolved.identity;
  }
  return map;
}

/** Participant ids that still need manual clarification (no usable identity). */
export function ambiguousClubParticipants(
  participants: readonly ParticipantIdentityInput[],
): string[] {
  return resolveClubIdentities(participants)
    .filter((resolved) => resolved.ambiguous)
    .map((resolved) => resolved.participantId);
}
