import test from "node:test";
import assert from "node:assert/strict";
import { rosterTeamMap } from "../../src/lib/live/live-standings.ts";

test("live roster map prefers persisted displayName over dynamic fallback", () => {
  const roster = [
    {
      applicationId: "app-1",
      externalTeamId: null,
      displayName: "1. FC Normannia Gmuend",
      clubName: "VfL Kirchheim",
      teamName: "VfL Kirchheim 3",
      ageGroup: "U12",
      birthYear: 2015,
      groupId: null,
      groupName: null,
      groupSortOrder: null,
      logoUrl: null,
    },
  ];
  const map = rosterTeamMap(roster);
  assert.equal(map.get("app-1")?.label, "1. FC Normannia Gmuend");
});
