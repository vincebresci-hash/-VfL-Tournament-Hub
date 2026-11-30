import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildChampionsLeagueKnockoutSeedPlan,
  fillKnockoutSeeds,
} from "../../src/lib/schedule/league-knockout-persistence.ts";

const base = { includeThirdPlace: true, includePlacement5: false, includePlacement7: false };

test("Top 8 seed plan: 4 QFs seeded, 2 SFs + final + third place linked, no fake teams", () => {
  const { rows, error } = buildChampionsLeagueKnockoutSeedPlan({ ...base, format: 8 });
  assert.equal(error, null);
  const qfs = rows.filter((r) => r.round === "quarterfinal");
  assert.equal(qfs.length, 4);
  // QF seed pairings (1-8/4-5/2-7/3-6).
  assert.deepEqual(
    qfs.map((r) => [r.homeSeed, r.awaySeed]),
    [[1, 8], [4, 5], [2, 7], [3, 6]],
  );
  // Later rounds carry NO seeds (filled via winner links, not ranks).
  for (const r of rows.filter((r) => r.round !== "quarterfinal")) {
    assert.equal(r.homeSeed, null);
    assert.equal(r.awaySeed, null);
  }
  // Exactly one final, one third place, two semis, and every QF links onward.
  assert.equal(rows.filter((r) => r.round === "final").length, 1);
  assert.equal(rows.filter((r) => r.round === "third-place").length, 1);
  assert.equal(rows.filter((r) => r.round === "semifinal").length, 2);
  assert.ok(qfs.every((r) => r.nextKey && r.nextSlot));
});

test("Top 4 / Top 16 seed plans produce the first round seeds only", () => {
  const top4 = buildChampionsLeagueKnockoutSeedPlan({ ...base, format: 4 });
  const semis = top4.rows.filter((r) => r.round === "semifinal");
  assert.deepEqual(semis.map((r) => [r.homeSeed, r.awaySeed]), [[1, 4], [2, 3]]);

  const top16 = buildChampionsLeagueKnockoutSeedPlan({ ...base, format: 16 });
  const r16 = top16.rows.filter((r) => r.round === "round-of-16");
  assert.equal(r16.length, 8);
  assert.deepEqual(r16[0] && [r16[0].homeSeed, r16[0].awaySeed], [1, 16]);
  assert.ok(top16.rows.filter((r) => r.round === "quarterfinal").every((r) => r.homeSeed === null));
});

function standings(n) {
  return Array.from({ length: n }, (_, i) => ({ rank: i + 1, participantId: `team-${i + 1}` }));
}

test("fill inserts the final-table team into each seeded first-round slot", () => {
  const matches = [
    { id: "qf1", homeSeed: 1, awaySeed: 8, homeParticipantId: null, awayParticipantId: null, hasResult: false },
    { id: "qf2", homeSeed: 4, awaySeed: 5, homeParticipantId: null, awayParticipantId: null, hasResult: false },
    { id: "sf1", homeSeed: null, awaySeed: null, homeParticipantId: null, awayParticipantId: null, hasResult: false },
  ];
  const { assignments, error } = fillKnockoutSeeds({ standings: standings(8), matches });
  assert.equal(error, null);
  // 4 seeded slots across qf1+qf2; sf1 has no seeds → untouched.
  assert.deepEqual(assignments.sort((a, b) => a.id.localeCompare(b.id) || a.slot.localeCompare(b.slot)), [
    { id: "qf1", slot: "away", participantId: "team-8", seed: 8 },
    { id: "qf1", slot: "home", participantId: "team-1", seed: 1 },
    { id: "qf2", slot: "away", participantId: "team-5", seed: 5 },
    { id: "qf2", slot: "home", participantId: "team-4", seed: 4 },
  ]);
});

test("fill is idempotent: an already-filled slot is never reassigned", () => {
  const matches = [
    { id: "qf1", homeSeed: 1, awaySeed: 8, homeParticipantId: "team-1", awayParticipantId: null, hasResult: false },
  ];
  const { assignments } = fillKnockoutSeeds({ standings: standings(8), matches });
  assert.deepEqual(assignments, [{ id: "qf1", slot: "away", participantId: "team-8", seed: 8 }]);
});

test("fill never touches a knockout match that already has a result", () => {
  const matches = [
    { id: "qf1", homeSeed: 1, awaySeed: 8, homeParticipantId: null, awayParticipantId: null, hasResult: true },
  ];
  const { assignments } = fillKnockoutSeeds({ standings: standings(8), matches });
  assert.deepEqual(assignments, []);
});

test("fill fails closed when a seed has no team yet (table not final)", () => {
  const matches = [
    { id: "qf1", homeSeed: 1, awaySeed: 8, homeParticipantId: null, awayParticipantId: null, hasResult: false },
  ];
  const { assignments, error } = fillKnockoutSeeds({ standings: standings(6), matches });
  assert.notEqual(error, null);
  assert.deepEqual(assignments, []);
});

test("fill preserves manual edits: only participant slots are assigned, nothing else", () => {
  const matches = [
    { id: "qf1", homeSeed: 2, awaySeed: 7, homeParticipantId: null, awayParticipantId: null, hasResult: false },
  ];
  const { assignments } = fillKnockoutSeeds({ standings: standings(8), matches });
  // Assignments carry only id/slot/participantId/seed — never times or fields.
  for (const a of assignments) {
    assert.deepEqual(Object.keys(a).sort(), ["id", "participantId", "seed", "slot"]);
  }
});

import { readFileSync } from "node:fs";
const readSrc = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("§E wiring: the knockout actions persist placeholders and fill qualifiers", () => {
  const actions = readSrc("src/lib/db/knockout-actions.ts");
  assert.ok(actions.includes("export async function saveChampionsLeagueKnockoutPlanAction"));
  assert.ok(actions.includes("export async function fillChampionsLeagueKnockoutQualifiersAction"));
  assert.ok(actions.includes("buildChampionsLeagueKnockoutSeedPlan("));
  // §6: persistence goes through the atomic SECURITY DEFINER RPC (M4), not RLS delete+insert.
  assert.ok(actions.includes('rpc("apply_champions_league_knockout_plan"'), "plan save uses the atomic RPC");
  assert.ok(actions.includes("homeSeed: row.homeSeed"), "first-round slots carry their seed into the RPC payload");
});

test("§E wiring: a placeholder-only bracket does not lock league result entry, and results auto-fill", () => {
  const schedule = readSrc("src/lib/db/schedule-actions.ts");
  assert.ok(schedule.includes("tournamentHasActiveKnockout("), "league result entry checks for an ACTIVE knockout");
  assert.ok(schedule.includes("knockoutActive.active ? [{ phase: \"knockout\" }] : []"), "the lock uses the active-knockout result");
  assert.ok(schedule.includes("fillChampionsLeagueKnockoutQualifiers(tournamentId)"), "a league result triggers the qualifier fill");
});

test("§E wiring: the fill core is not exposed as an unauthenticated server action", () => {
  const fill = readSrc("src/lib/db/knockout-qualifier-fill.ts");
  assert.ok(!fill.includes('"use server"'), "the fill core is a plain server module, authorized by its callers");
  assert.ok(fill.includes('import "server-only"'), "the fill core is server-only");
});
