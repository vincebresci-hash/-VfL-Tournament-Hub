import assert from "node:assert/strict";
import test from "node:test";
import { formatMatchResultLabel } from "@/lib/schedule/match-result-label";

test("missing scores render the empty label", () => {
  assert.equal(formatMatchResultLabel({ homeScore: null, awayScore: null }), "—");
  assert.equal(formatMatchResultLabel({ homeScore: 2, awayScore: null }), "—");
  assert.equal(formatMatchResultLabel({ homeScore: null, awayScore: 1 }, "offen"), "offen");
});

test("a regular result is just the score", () => {
  assert.equal(formatMatchResultLabel({ homeScore: 2, awayScore: 1 }), "2:1");
  assert.equal(
    formatMatchResultLabel({ homeScore: 0, awayScore: 0, decidedBy: "regular" }),
    "0:0",
  );
});

test("a penalty shootout appends the n.E. marker", () => {
  assert.equal(
    formatMatchResultLabel({
      homeScore: 1,
      awayScore: 1,
      decidedBy: "penalties",
      homePenalties: 4,
      awayPenalties: 3,
    }),
    "1:1 (4:3 n.E.)",
  );
});

test("penalties without stored shootout scores fall back to the regular score", () => {
  assert.equal(
    formatMatchResultLabel({
      homeScore: 1,
      awayScore: 1,
      decidedBy: "penalties",
      homePenalties: null,
      awayPenalties: null,
    }),
    "1:1",
  );
});
