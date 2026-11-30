import assert from "node:assert/strict";
import { test } from "node:test";
import { assignTeamDisplayNames } from "../../src/lib/schedule/team-numbering.ts";

test("two same-club teams become 1 and 2 (roman respected)", () => {
  const labels = assignTeamDisplayNames([
    { participantId: "a", teamName: "VfL Kirchheim I" },
    { participantId: "b", teamName: "VfL Kirchheim" },
  ]);
  assert.equal(labels.a, "VfL Kirchheim 1");
  assert.equal(labels.b, "VfL Kirchheim 2");
});

test("three same-club teams become 1, 2, 3", () => {
  const labels = assignTeamDisplayNames([
    { participantId: "a", teamName: "VfL Kirchheim I" },
    { participantId: "b", teamName: "VfL Kirchheim II" },
    { participantId: "c", teamName: "VfL Kirchheim" },
  ]);
  assert.equal(labels.a, "VfL Kirchheim 1");
  assert.equal(labels.b, "VfL Kirchheim 2");
  assert.equal(labels.c, "VfL Kirchheim 3");
});

test("distinct clubs are never numbered", () => {
  const labels = assignTeamDisplayNames([
    { participantId: "a", teamName: "VfL Kirchheim" },
    { participantId: "b", teamName: "VfL Pfullingen" },
  ]);
  assert.equal(labels.a, "VfL Kirchheim");
  assert.equal(labels.b, "VfL Pfullingen");
});

test("leading club-name numbers like '1. CfR Pforzheim' are not team numbers", () => {
  const labels = assignTeamDisplayNames([
    { participantId: "a", teamName: "1. CfR Pforzheim" },
    { participantId: "b", teamName: "FC Nöttingen" },
  ]);
  assert.equal(labels.a, "1. CfR Pforzheim");
  assert.equal(labels.b, "FC Nöttingen");
});

test("existing unique arabic numbers are respected, gaps filled", () => {
  const labels = assignTeamDisplayNames([
    { participantId: "a", teamName: "SV Beispiel 2" },
    { participantId: "b", teamName: "SV Beispiel" },
  ]);
  // b fills the free "1"; a keeps its "2".
  assert.equal(labels.a, "SV Beispiel 2");
  assert.equal(labels.b, "SV Beispiel 1");
});

test("same-club by club_id with different name variants is numbered", () => {
  const labels = assignTeamDisplayNames([
    { participantId: "a", clubId: "X", clubName: "VfL Kirchheim", teamName: "Herren" },
    { participantId: "b", clubId: "X", clubName: "VfL Kirchheim", teamName: "Reserve" },
  ]);
  assert.equal(labels.a, "VfL Kirchheim 1");
  assert.equal(labels.b, "VfL Kirchheim 2");
});

test("mixed club_id + name resolves to one club and is numbered", () => {
  const labels = assignTeamDisplayNames([
    { participantId: "a", clubId: "X", teamName: "VfL Kirchheim I" },
    { participantId: "b", clubId: null, teamName: "VfL Kirchheim" },
  ]);
  assert.equal(labels.a, "VfL Kirchheim 1");
  assert.equal(labels.b, "VfL Kirchheim 2");
});

test("a manual override is never renumbered", () => {
  const labels = assignTeamDisplayNames([
    { participantId: "a", teamName: "VfL Kirchheim I", override: "Kirchheim Löwen" },
    { participantId: "b", teamName: "VfL Kirchheim" },
    { participantId: "c", teamName: "VfL Kirchheim III" },
  ]);
  assert.equal(labels.a, "Kirchheim Löwen");
  // The two remaining non-overridden teams number among themselves: c keeps its
  // existing "III" → 3; b takes the smallest free number → 1.
  assert.equal(labels.b, "VfL Kirchheim 1");
  assert.equal(labels.c, "VfL Kirchheim 3");
});

test("numbering is stable regardless of input order", () => {
  const forward = assignTeamDisplayNames([
    { participantId: "a", teamName: "VfL Kirchheim I" },
    { participantId: "b", teamName: "VfL Kirchheim" },
  ]);
  const reversed = assignTeamDisplayNames([
    { participantId: "b", teamName: "VfL Kirchheim" },
    { participantId: "a", teamName: "VfL Kirchheim I" },
  ]);
  assert.deepEqual(forward, reversed);
});

test("colliding existing numbers are deduplicated deterministically", () => {
  const labels = assignTeamDisplayNames([
    { participantId: "a", teamName: "SV Beispiel 1" },
    { participantId: "b", teamName: "SV Beispiel 1" },
  ]);
  // a (sorts first) keeps 1; b is pushed to the next free number.
  assert.equal(labels.a, "SV Beispiel 1");
  assert.equal(labels.b, "SV Beispiel 2");
});

test("single team of a club is untouched", () => {
  const labels = assignTeamDisplayNames([
    { participantId: "a", teamName: "VfL Kirchheim I" },
  ]);
  assert.equal(labels.a, "VfL Kirchheim I");
});
