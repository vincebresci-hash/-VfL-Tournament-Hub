import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ambiguousClubParticipants,
  clubIdentityMap,
  resolveClubIdentities,
} from "../../src/lib/schedule/club-identity.ts";

/** The exact 11-team CL acceptance roster (Release 6.1 §A). */
const ROSTER = [
  { participantId: "p1", clubId: null, teamName: "1. CfR Pforzheim" },
  { participantId: "p2", clubId: null, teamName: "FC Nöttingen" },
  { participantId: "p3", clubId: null, teamName: "SG Sonnenhof Großaspach" },
  { participantId: "p4", clubId: null, teamName: "VfL Kirchheim I" },
  { participantId: "p5", clubId: null, teamName: "VfL Pfullingen" },
  { participantId: "p6", clubId: null, teamName: "FC Esslingen" },
  { participantId: "p7", clubId: null, teamName: "VfL Kirchheim" },
  { participantId: "p8", clubId: null, teamName: "SGV Heilbronn-Freiberg" },
  { participantId: "p9", clubId: null, teamName: "FV Löchgau" },
  { participantId: "p10", clubId: null, teamName: "SV Böblingen" },
  { participantId: "p11", clubId: null, teamName: "SSV Reutlingen" },
];

test("the two VfL Kirchheim teams resolve to one club identity by name", () => {
  const map = clubIdentityMap(ROSTER);
  assert.equal(map.p4, map.p7, "VfL Kirchheim I and VfL Kirchheim are the same club");
  assert.notEqual(map.p4, map.p5, "VfL Kirchheim is not VfL Pfullingen");
});

test("every other roster team is a distinct club identity", () => {
  const resolved = resolveClubIdentities(ROSTER);
  const byId = Object.fromEntries(resolved.map((r) => [r.participantId, r.identity]));
  // Exactly one duplicate pair (p4/p7) → 10 distinct identities for 11 teams.
  const distinct = new Set(Object.values(byId));
  assert.equal(distinct.size, 10, "10 distinct clubs across 11 teams");
});

test("no roster team is flagged ambiguous (all names are usable)", () => {
  assert.deepEqual(ambiguousClubParticipants(ROSTER), []);
});

test("source: never blocks only because club_id is missing", () => {
  const resolved = resolveClubIdentities(ROSTER);
  assert.ok(resolved.every((r) => r.identity !== null), "every team has an effective identity");
  assert.ok(resolved.every((r) => r.source === "name"), "all derived from name (no club_id present)");
});

test("stored club_id wins over the name key and stays authoritative", () => {
  const map = clubIdentityMap([
    { participantId: "a", clubId: "club-xyz", teamName: "VfL Kirchheim" },
    { participantId: "b", clubId: null, teamName: "VfL Kirchheim II" },
  ]);
  // a is pinned to its stored club; b falls back to the name key — different strings.
  assert.equal(map.a, "club:club-xyz");
  assert.equal(map.b, "name:vfl kirchheim");
  assert.notEqual(map.a, map.b);
});

test("empty / unusable names are flagged ambiguous, never silently merged", () => {
  const roster = [
    { participantId: "x", clubId: null, teamName: "" },
    { participantId: "y", clubId: null, teamName: "   " },
    { participantId: "z", clubId: null, teamName: "A" },
  ];
  assert.deepEqual(ambiguousClubParticipants(roster).sort(), ["x", "y", "z"]);
});

test("Roman and numeric variants collapse to the same club", () => {
  const map = clubIdentityMap([
    { participantId: "1", clubId: null, teamName: "VfL Kirchheim" },
    { participantId: "2", clubId: null, teamName: "VfL Kirchheim II" },
    { participantId: "3", clubId: null, teamName: "VfL Kirchheim 2" },
  ]);
  assert.equal(map["1"], map["2"]);
  assert.equal(map["2"], map["3"]);
});

test("leading club-name numbers like '1. CfR' are not stripped into a different club", () => {
  const map = clubIdentityMap([
    { participantId: "a", clubId: null, teamName: "1. CfR Pforzheim" },
    { participantId: "b", clubId: null, teamName: "FC Nöttingen" },
  ]);
  assert.notEqual(map.a, map.b);
  assert.equal(map.a, "name:1 cfr pforzheim");
});

test("the resolver never mutates its input (pure)", () => {
  const roster = ROSTER.map((r) => ({ ...r }));
  const snapshot = JSON.stringify(roster);
  resolveClubIdentities(roster);
  clubIdentityMap(roster);
  ambiguousClubParticipants(roster);
  assert.equal(JSON.stringify(roster), snapshot, "input roster is untouched");
});
