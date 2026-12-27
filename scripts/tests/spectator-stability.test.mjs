import test from "node:test";
import assert from "node:assert/strict";
import { displayPenaltyScore, displayWinnerSide, officialScoresOnly } from "../../src/lib/control/live-score-display.ts";
import { coalesce, spectatorRefreshAllowed, SPECTATOR_IDLE_MS } from "../../src/lib/live/spectator-refresh-policy.ts";

const tie = {
  status: "live", phase: "knockout", decidedBy: "regular",
  homeScore: null, awayScore: null, liveHomeScore: 2, liveAwayScore: 2,
  homePenalties: null, awayPenalties: null, liveHomePenalties: null, liveAwayPenalties: null,
};
test("Tied score alone is not a shootout; persisted 0:0 is", () => {
  assert.equal(displayPenaltyScore(tie), null);
  const started = { ...tie, liveHomePenalties: 0, liveAwayPenalties: 0 };
  assert.equal(displayPenaltyScore(started), "Elfmeterschießen 0:0");
  assert.equal(displayPenaltyScore({ ...started, liveHomePenalties: 3 }), "Elfmeterschießen 3:0");
  assert.equal(displayPenaltyScore({ ...started, phase: "group" }), null);
  assert.equal(displayPenaltyScore({ ...started, liveHomeScore: 3 }), null);
  assert.equal(officialScoresOnly(started), null);
  assert.equal(displayWinnerSide({ ...started, liveHomePenalties: 3 }), null);
});
test("Completed shootout reads only official penalties; winner is correct", () => {
  const match = { ...tie, status: "completed", decidedBy: "penalties", homeScore: 2, awayScore: 2, homePenalties: 3, awayPenalties: 0, liveHomePenalties: 0, liveAwayPenalties: 9 };
  assert.equal(displayPenaltyScore(match), "3:0 n.E.");
  assert.equal(displayWinnerSide(match), "home");
  assert.deepEqual(officialScoresOnly(match), { home: 2, away: 2 });
  assert.equal(displayPenaltyScore({ ...match, homePenalties: null }), null);
  assert.equal(displayWinnerSide({ ...match, homePenalties: null }), null);
  assert.equal(displayWinnerSide({ ...match, homePenalties: 1, awayPenalties: 3 }), "away");
});
test("Spectators stop in background and offline; no rapid repeated requests", () => {
  assert.equal(SPECTATOR_IDLE_MS, 300_000);
  assert.equal(spectatorRefreshAllowed(20_000, 10_000, true, true), true);
  assert.equal(spectatorRefreshAllowed(19_999, 10_000, true, true), false);
  assert.equal(spectatorRefreshAllowed(20_000, 10_000, false, true), false);
  assert.equal(spectatorRefreshAllowed(20_000, 10_000, true, false), false);
});
for (const n of [100, 300, 500, 1000, 1500]) {
  test(`Isolated in-memory singleflight: ${n} concurrent spectators share one pending read`, async () => {
    const inflight = new Map();
    let calls = 0;
    const read = async () => { calls++; await new Promise(resolve => setImmediate(resolve)); return "snapshot"; };
    const results = await Promise.all(Array.from({ length: n }, () => coalesce(inflight, "same-tournament", read)));
    assert.equal(calls, 1);
    assert.ok(results.every(v => v === "snapshot"));
    assert.equal(inflight.size, 0);
  });
}
test("Rejected reads release the slot and distinct tournament keys do not share data", async () => {
  const inflight = new Map();
  await assert.rejects(coalesce(inflight, "a", async () => { throw Error("unavailable"); }));
  assert.equal(inflight.size, 0);
  const results = await Promise.all([coalesce(inflight, "a", async () => "a"), coalesce(inflight, "b", async () => "b")]);
  assert.deepEqual(results, ["a", "b"]);
});
