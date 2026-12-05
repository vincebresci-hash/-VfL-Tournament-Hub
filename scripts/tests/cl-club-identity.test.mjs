import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ambiguousClubParticipants,
  resolveTournamentClubIdentities,
  sameClubIdentityMap,
} from "../../src/lib/schedule/club-identity.ts";

/** The exact 11-team CL acceptance roster (Release 6.1 §A), only 2 club_ids. */
const ROSTER = [
  { participantId: "p1", clubId: null, teamName: "1. CfR Pforzheim" },
  { participantId: "p2", clubId: null, teamName: "FC Nöttingen" },
  { participantId: "p3", clubId: null, teamName: "SG Sonnenhof Großaspach" },
  { participantId: "p4", clubId: "club-kirchheim", teamName: "VfL Kirchheim I" },
  { participantId: "p5", clubId: null, teamName: "VfL Pfullingen" },
  { participantId: "p6", clubId: null, teamName: "FC Esslingen" },
  { participantId: "p7", clubId: null, teamName: "VfL Kirchheim" },
  { participantId: "p8", clubId: null, teamName: "SGV Heilbronn-Freiberg" },
  { participantId: "p9", clubId: null, teamName: "FV Löchgau" },
  { participantId: "p10", clubId: "club-boeblingen", teamName: "SV Böblingen" },
  { participantId: "p11", clubId: null, teamName: "SSV Reutlingen" },
];

test("11-team roster with only 2 club_ids: Kirchheim I + Kirchheim = one club", () => {
  const map = sameClubIdentityMap(ROSTER);
  assert.equal(map.p4, map.p7, "VfL Kirchheim I (club_id) and VfL Kirchheim (no club_id) are one club");
  assert.notEqual(map.p4, map.p5, "VfL Kirchheim is not VfL Pfullingen");
});

test("11-team roster resolves to exactly 10 distinct clubs", () => {
  const { identityByParticipant } = resolveTournamentClubIdentities(ROSTER);
  const distinct = new Set(Object.values(identityByParticipant));
  assert.equal(distinct.size, 10, "one multi-entry (Kirchheim) collapses 11 teams to 10 clubs");
});

test("11-team roster: no ambiguous teams, one multi-entry surfaced for the UI", () => {
  const resolved = resolveTournamentClubIdentities(ROSTER);
  assert.deepEqual(resolved.ambiguous, []);
  assert.equal(resolved.multiTeamGroups.length, 1, "only Kirchheim is a detected multi-entry");
  const kirchheim = resolved.multiTeamGroups[0];
  assert.deepEqual(kirchheim.participantIds.sort(), ["p4", "p7"]);
  assert.equal(kirchheim.label, "VfL Kirchheim", "label is the shortest member name");
  assert.equal(kirchheim.hasClubId, true);
});

// --- Mixed identity cases mandated by the §A spec ---

test("mixed: team with club_id + team without club_id, same name → same club", () => {
  const map = sameClubIdentityMap([
    { participantId: "a", clubId: "X", teamName: "VfL Kirchheim 1" },
    { participantId: "b", clubId: null, teamName: "VfL Kirchheim 2" },
  ]);
  assert.equal(map.a, map.b);
});

test("mixed: different club_ids but same normalised name → stay distinct (7.0.2)", () => {
  const map = sameClubIdentityMap([
    { participantId: "a", clubId: "X", teamName: "VfL Kirchheim" },
    { participantId: "b", clubId: "Y", teamName: "VfL Kirchheim II" },
  ]);
  assert.notEqual(
    map.a,
    map.b,
    "distinct club_ids must not merge via a shared/wrong name string",
  );
});

test("Release 7.0.2: wrong denormalized Kirchheim name cannot merge Normannia club_id", () => {
  const map = sameClubIdentityMap([
    { participantId: "kirchheim-1", clubId: "club-kirchheim", clubName: "VfL Kirchheim", teamName: "VfL Kirchheim I" },
    { participantId: "kirchheim-2", clubId: "club-kirchheim", clubName: "VfL Kirchheim", teamName: "VfL Kirchheim II" },
    {
      participantId: "normannia",
      clubId: "club-normannia",
      clubName: "VfL Kirchheim",
      teamName: "VfL Kirchheim 3",
    },
  ]);
  assert.equal(map["kirchheim-1"], map["kirchheim-2"]);
  assert.notEqual(map.normannia, map["kirchheim-1"]);
});

test("mixed: same club_id, different name variants → same club", () => {
  const map = sameClubIdentityMap([
    { participantId: "a", clubId: "X", teamName: "VfL Kirchheim Herren" },
    { participantId: "b", clubId: "X", teamName: "VfL Kirchheim Reserve" },
  ]);
  assert.equal(map.a, map.b, "shared club_id unions them");
});

test("mixed: no club_id, same normalised name → same club", () => {
  const map = sameClubIdentityMap([
    { participantId: "a", clubId: null, teamName: "VfL Kirchheim" },
    { participantId: "b", clubId: null, teamName: "VfL Kirchheim II" },
    { participantId: "c", clubId: null, teamName: "VfL Kirchheim 3" },
  ]);
  assert.equal(map.a, map.b);
  assert.equal(map.b, map.c);
});

test("transitive union: club_id bridges name variants across three teams", () => {
  // a<->b share name; b<->c share club_id; therefore a,b,c are one club.
  const map = sameClubIdentityMap([
    { participantId: "a", clubId: null, teamName: "VfL Kirchheim" },
    { participantId: "b", clubId: "X", teamName: "VfL Kirchheim II" },
    { participantId: "c", clubId: "X", teamName: "Kickers" },
  ]);
  assert.equal(map.a, map.b);
  assert.equal(map.b, map.c);
});

test("distinct clubs stay distinct; generic prefix alone never merges them", () => {
  const map = sameClubIdentityMap([
    { participantId: "a", clubId: null, teamName: "VfL Pfullingen" },
    { participantId: "b", clubId: null, teamName: "VfL Kirchheim" },
    { participantId: "c", clubId: null, teamName: "FC Esslingen" },
    { participantId: "d", clubId: null, teamName: "FC Nöttingen" },
  ]);
  const ids = new Set([map.a, map.b, map.c, map.d]);
  assert.equal(ids.size, 4, "VfL≠VfL and FC≠FC when the distinctive token differs");
});

test("leading club-name numbers like '1. CfR' are not stripped into another club", () => {
  const map = sameClubIdentityMap([
    { participantId: "a", clubId: null, teamName: "1. CfR Pforzheim" },
    { participantId: "b", clubId: null, teamName: "FC Nöttingen" },
  ]);
  assert.notEqual(map.a, map.b);
});

test("empty / unusable names are ambiguous singletons, never merged", () => {
  const resolved = resolveTournamentClubIdentities([
    { participantId: "x", clubId: null, teamName: "" },
    { participantId: "y", clubId: null, teamName: "   " },
    { participantId: "z", clubId: null, teamName: "A" },
  ]);
  assert.deepEqual(resolved.ambiguous.sort(), ["x", "y", "z"]);
  // Each ambiguous team is its own identity (unique → never a same-club match).
  const map = resolved.identityByParticipant;
  assert.equal(new Set([map.x, map.y, map.z]).size, 3);
});

test("ambiguous team is never unioned into a real club", () => {
  const resolved = resolveTournamentClubIdentities([
    { participantId: "a", clubId: "X", teamName: "VfL Kirchheim" },
    { participantId: "b", clubId: null, teamName: "" },
  ]);
  assert.deepEqual(resolved.ambiguous, ["b"]);
  assert.notEqual(resolved.identityByParticipant.a, resolved.identityByParticipant.b);
});

test("identity is stable regardless of input ordering", () => {
  const forward = sameClubIdentityMap(ROSTER);
  const reversed = sameClubIdentityMap([...ROSTER].reverse());
  // Same-club relation must be order-independent.
  assert.equal(forward.p4 === forward.p7, reversed.p4 === reversed.p7);
});

test("the resolver never mutates its input (pure)", () => {
  const roster = ROSTER.map((r) => ({ ...r }));
  const snapshot = JSON.stringify(roster);
  resolveTournamentClubIdentities(roster);
  sameClubIdentityMap(roster);
  ambiguousClubParticipants(roster);
  assert.equal(JSON.stringify(roster), snapshot);
});
