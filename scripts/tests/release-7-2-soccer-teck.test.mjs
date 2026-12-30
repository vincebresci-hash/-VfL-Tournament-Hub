import test from "node:test";
import assert from "node:assert/strict";
import { buildLeagueFixtures } from "@/lib/schedule/league-phase";
import { buildLeagueQualificationPreview } from "@/lib/schedule/league-knockout-preview";
import { computeGroupStandings } from "@/lib/schedule/standings";
import { championsLeagueFinalQualifierIds, isChampionsLeaguePhaseComplete, isChampionsLeagueKnockoutQualificationConsistent } from "@/lib/tournaments/champions-league-public";
import { coalesce, spectatorRetryDelay } from "@/lib/live/spectator-refresh-policy";

const teams = Array.from({ length: 18 }, (_, i) => `synthetic-team-${i + 1}`);
const groupId = "synthetic-league";
const fixtures = buildLeagueFixtures({ teamIds: teams, matchesPerTeam: 5, knockoutCutoff: 16 });
const options = { format: 16, includeThirdPlace: true, includePlacement5: false, includePlacement7: false };
const permutations = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];

test("Soccer-Teck: 18 teams, five games each, 45 league games and 16 KO games", () => {
  assert.equal(fixtures.error, null);
  assert.equal(fixtures.fixtures.length, 45);
  const pairs = new Set(), counts = new Map(teams.map(id => [id, 0]));
  for (const { homeId, awayId } of fixtures.fixtures) {
    const pair = [homeId, awayId].sort().join(":");
    assert.ok(!pairs.has(pair));
    pairs.add(pair);
    for (const id of [homeId, awayId]) counts.set(id, counts.get(id) + 1);
  }
  assert.ok([...counts.values()].every(n => n === 5));
});

function makeMatches() {
  return fixtures.fixtures.map(({ homeId, awayId }, i) => ({
    groupId, phase: "group", status: i < 42 ? "completed" : "live",
    homeApplicationId: homeId, awayApplicationId: awayId,
    homeExternalTeamId: null, awayExternalTeamId: null,
    homeScore: i < 42 ? i % 4 : null, awayScore: i < 42 ? (i + 1) % 3 : null,
    liveHomeScore: 9, liveAwayScore: 0,
  }));
}
function evaluate(matches) {
  const standings = computeGroupStandings(teams, matches);
  const complete = isChampionsLeaguePhaseComplete({ standings, matches, matchesPerTeam: 5 });
  const qualifiers = championsLeagueFinalQualifierIds({ complete, standings, knockoutCutoff: 16 });
  const preview = buildLeagueQualificationPreview({
    groupId, memberIds: teams, matches, matchesPerTeam: 5, knockoutCutoff: 16, options,
  });
  return { standings, complete, qualifiers, preview };
}
let reference = null;
for (const order of permutations) {
  test(`Soccer-Teck: last three official finishes in order ${order.join("-")} (offline model, not DB concurrency)`, () => {
    const matches = makeMatches();
    for (let i = 0; i <= 3; i++) {
      const result = evaluate(matches);
      assert.equal(result.complete, i === 3);
      assert.equal(result.preview.provisional, i !== 3);
      if (i < 3) {
        assert.deepEqual(result.qualifiers, []);
        Object.assign(matches[42 + order[i]], { status: "completed", homeScore: order[i] + 1, awayScore: 0 });
      } else {
        assert.equal(result.qualifiers.length, 16);
        assert.equal(new Set(result.qualifiers).size, 16);
        assert.equal(result.preview.plan.error, null);
        assert.equal(result.preview.plan.matches.length, 16);
        assert.equal(result.preview.firstRoundMatches.length, 8);
        const firstRound = result.preview.firstRoundMatches.map(m => ({
          phase: "knockout", round: "round-of-16", homeApplicationId: m.homeId, awayApplicationId: m.awayId,
        }));
        assert.ok(isChampionsLeagueKnockoutQualificationConsistent({
          complete: true, standings: result.standings, knockoutCutoff: 16, matches: firstRound,
        }));
        if (reference) assert.deepEqual(result.qualifiers, reference);
        else reference = result.qualifiers;
      }
    }
  });
}
for (const n of [500, 750, 1000]) {
  test(`Offline singleflight + recovery: ${n} simultaneous spectators`, async () => {
    const inflight = new Map();
    let calls = 0;
    async function fail() { calls++; await new Promise(resolve => setImmediate(resolve)); throw Error("synthetic outage"); }
    const burst = await Promise.allSettled(Array.from({ length: n }, () => coalesce(inflight, "snapshot", fail)));
    assert.equal(calls, 1);
    assert.ok(burst.every(x => x.status === "rejected"));
    assert.equal(inflight.size, 0);
    const recovered = await Promise.all(Array.from({ length: n }, () => coalesce(inflight, "snapshot", async () => {
      calls++; await new Promise(resolve => setImmediate(resolve)); return "recovered";
    })));
    assert.equal(calls, 2);
    assert.ok(recovered.every(x => x === "recovered"));
    assert.equal(inflight.size, 0);
    // Each viewer gets a staggered retry after a synthetic outage.
    const delays = Array.from({ length: n }, (_, i) => spectatorRetryDelay(1, "60", 0, i / (n - 1)));
    assert.equal(Math.min(...delays), 60_000);
    assert.equal(Math.max(...delays), 75_000);
    assert.equal(new Set(delays).size, n);
  });
}
