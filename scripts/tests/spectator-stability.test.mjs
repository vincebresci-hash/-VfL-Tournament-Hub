import test from "node:test";
import assert from "node:assert/strict";
import { displayPenaltyScore, displayWinnerSide, officialScoresOnly } from "../../src/lib/control/live-score-display.ts";
import { coalesce, spectatorRefreshAllowed, spectatorPollingDelay, spectatorShouldIdle, SPECTATOR_IDLE_MS } from "../../src/lib/live/spectator-refresh-policy.ts";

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

import { spectatorRetryDelay } from "../../src/lib/live/spectator-refresh-policy.ts";
import { toPublicLiveWire, hydratePublicLiveWire, isPublicLiveWire } from "../../src/lib/live/public-live-wire.ts";

test("Retry backoff grows, honors Retry-After and disperses retries", () => {
  const now = Date.parse("2026-12-27T18:00:00Z");
  assert.equal(spectatorRetryDelay(1, null, now, 0), 60_000);
  assert.equal(spectatorRetryDelay(2, null, now, 0), 120_000);
  assert.equal(spectatorRetryDelay(5, null, now, 0), 300_000);
  assert.equal(spectatorRetryDelay(1, "600", now, 0), 600_000);
  assert.equal(spectatorRetryDelay(1, "Sun, 27 Dec 2026 18:10:00 GMT", now, 0), 600_000);
  assert.equal(spectatorRetryDelay(1, "invalid", now, 1), 75_000);
});

test("Public DTO excludes write metadata and strips no-scoring scores and rankings", () => {
  const m = { ...tie, id: "match-1", rowVersion: 999, manualOverride: true, externalId: "private-import-id", homeScore: 4, awayScore: 2, homePenalties: 3, awayPenalties: 1 };
  const t = { id: "test-id", ageGroup: "U7", playFormat: "ohne Wertung" };
  const data = { primary: t, selection: {}, todayAlso: [], upcoming: [], past: [],
    stage: { ready: true, groups: [], fields: [], roster: [], matches: [m] },
    teamMap: new Map([["a", { id: "a", label: "A" }]]),
    highlightMatches: [m], recentResults: [m], groups: [{ standings: ["hidden"] }],
    knockoutRounds: ["hidden"], knockoutBracketRounds: ["hidden"], knockoutPlacements: ["hidden"],
    participants: [], capacity: null, showLiveSpielplanCta: false,
    league: { competitionFormat: "bambini" } };
  const wire = toPublicLiveWire({ data, generatedAt: "2026-12-27T18:00:00Z" });
  assert.equal(isPublicLiveWire(wire), true);
  assert.equal(wire.data.stage.matches[0].homeScore, null);
  assert.equal(wire.data.stage.matches[0].liveHomeScore, null);
  assert.equal(wire.data.stage.matches[0].homePenalties, null);
  assert.equal("rowVersion" in wire.data.stage.matches[0], false);
  assert.equal("externalId" in wire.data.stage.matches[0], false);
  assert.deepEqual(wire.data.groups, []);
  assert.deepEqual(wire.data.knockoutRounds, []);
  assert.deepEqual(wire.data.recentResults, []);
  assert.equal(hydratePublicLiveWire(wire).teamMap.get("a").label, "A");
  assert.equal(isPublicLiveWire({ error: "temporarily_unavailable" }), false);
  assert.equal(isPublicLiveWire({ ...wire, data: { ...wire.data, stage: { ready: false } } }), false);
  const scoreWire = toPublicLiveWire({ data: { ...data, primary: { ...t, ageGroup: "U13", playFormat: null }, league: { competitionFormat: "champions-league" } }, generatedAt: wire.generatedAt });
  assert.equal(scoreWire.data.stage.matches[0].homeScore, 4);
  assert.equal(scoreWire.data.stage.matches[0].liveHomeScore, 2);
});

test("Only the pilot has shorter polling and stays active without interaction", () => {
  assert.equal(spectatorPollingDelay(true, 0), 15_000);
  assert.equal(spectatorPollingDelay(true, 1), 20_000);
  assert.equal(spectatorPollingDelay(false, 0), 60_000);
  assert.equal(spectatorPollingDelay(false, 1), 75_000);
  assert.equal(spectatorShouldIdle(false, false), true);
  assert.equal(spectatorShouldIdle(false, true), false);
  assert.equal(spectatorShouldIdle(true, false), false);
  assert.equal(spectatorRefreshAllowed(20_000, 10_000, false, true), false);
});

test("Fast isolated pilot uses 2.5–3 second stagger and keeps visibility and offline guard", () => {
  assert.equal(spectatorPollingDelay(true, 0, true), 2500);
  assert.equal(spectatorPollingDelay(true, 1, true), 3000);
  assert.equal(spectatorPollingDelay(false, 0, true), 60_000);
  assert.equal(spectatorRefreshAllowed(3000, 1000, true, true, true), true);
  assert.equal(spectatorRefreshAllowed(2999, 1000, true, true, true), false);
  assert.equal(spectatorRefreshAllowed(3000, 1000, false, true, true), false);
  assert.equal(spectatorRefreshAllowed(3000, 1000, true, false, true), false);
  assert.equal(spectatorRefreshAllowed(3000, 1000, true, true), false);
});
