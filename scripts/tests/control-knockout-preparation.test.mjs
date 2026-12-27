import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildControlKnockoutPreparation } from "@/lib/control/control-knockout-preparation";

const seeds = {
  4: [[1, 4], [2, 3]],
  8: [[1, 8], [4, 5], [2, 7], [3, 6]],
  16: [[1, 16], [8, 9], [4, 13], [5, 12], [2, 15], [7, 10], [3, 14], [6, 11]],
};
const round = { 4: "semifinal", 8: "quarterfinal", 16: "round-of-16" };

function fixture(cutoff = 8) {
  const members = Array.from({ length: cutoff }, (_, i) => `Team-${String(i + 1).padStart(2, "0")}`);
  const leagueMatches = Array.from({ length: cutoff / 2 }, (_, i) => ({
    id: `l-${i}`, phase: "group", groupId: "league", status: "completed",
    homeApplicationId: members[i * 2], awayApplicationId: members[i * 2 + 1],
    homeScore: 0, awayScore: 0,
  }));
  const firstMatches = seeds[cutoff].map(([homeSeed, awaySeed], i) => ({
    id: `k-${i}`, phase: "knockout", round: round[cutoff], status: "scheduled",
    homeSeed, awaySeed, homeApplicationId: null, awayApplicationId: null,
    homeScore: null, awayScore: null, scheduledAt: `slot-${i}`, fieldId: "field", durationMinutes: 9,
  }));
  return {
    stage: {
      ready: true, groups: [{ id: "league" }], memberIdsByGroupId: { league: members },
      matches: [...leagueMatches, ...firstMatches],
    },
    config: { status: "ok", competitionFormat: "champions-league", leagueMatchesPerTeam: 1, knockoutCutoff: cutoff },
    locked: false, members, firstMatches, leagueMatches,
  };
}

for (const cutoff of [4, 8, 16]) {
  test(`Top ${cutoff}: final group standings permit empty slots to be filled; no input changes`, () => {
    const f = fixture(cutoff);
    const before = structuredClone(f);
    const model = buildControlKnockoutPreparation(f);
    assert.equal(model.status, "ready");
    assert.equal(model.qualifiedCount, cutoff);
    assert.equal(model.assignedCount, 0);
    assert.deepEqual(f, before);
    for (const match of f.firstMatches) {
      match.homeApplicationId = f.members[match.homeSeed - 1];
      match.awayExternalTeamId = f.members[match.awaySeed - 1];
    }
    const filled = buildControlKnockoutPreparation(f);
    assert.equal(filled.status, "assigned");
    assert.equal(filled.assignedCount, cutoff);
  });
}

test("unplayed or missing score never reveals provisional qualifiers", () => {
  const f = fixture();
  f.leagueMatches[0].status = "scheduled";
  assert.equal(buildControlKnockoutPreparation(f).status, "league_pending");
  assert.equal(buildControlKnockoutPreparation(f).qualifiedCount, 0);
  f.leagueMatches[0].status = "completed";
  f.leagueMatches[0].homeScore = null;
  assert.equal(buildControlKnockoutPreparation(f).status, "league_pending");
});

test("incomplete or absent schedule requires review instead of generating games", () => {
  const f = fixture();
  f.stage.matches = f.leagueMatches;
  assert.equal(buildControlKnockoutPreparation(f).status, "missing_plan");
  f.stage.matches = [...f.leagueMatches, f.firstMatches[0]];
  assert.equal(buildControlKnockoutPreparation(f).status, "review");
});

test("manual partial mismatch is preserved and blocks bulk fill; correct partial seeding can be filled", () => {
  const f = fixture();
  f.firstMatches[0].homeApplicationId = f.members[1];
  assert.equal(buildControlKnockoutPreparation(f).status, "review");
  assert.equal(f.firstMatches[0].homeApplicationId, f.members[1]);
  f.firstMatches[0].homeApplicationId = f.members[0];
  assert.equal(buildControlKnockoutPreparation(f).status, "ready");
  assert.equal(buildControlKnockoutPreparation(f).assignedCount, 1);
});

test("fully assigned qualified teams can still be manually rearranged, but never overwritten", () => {
  const f = fixture();
  for (const match of f.firstMatches) {
    match.homeApplicationId = f.members[match.awaySeed - 1];
    match.awayApplicationId = f.members[match.homeSeed - 1];
  }
  assert.equal(buildControlKnockoutPreparation(f).status, "assigned");
  f.firstMatches[0].homeApplicationId = "not-a-qualifier";
  assert.equal(buildControlKnockoutPreparation(f).status, "review");
});

test("stale, invalid, locked and non-CL inputs fail closed", () => {
  const f = fixture();
  f.firstMatches[0].status = "live";
  assert.equal(buildControlKnockoutPreparation(f).status, "review");
  f.firstMatches[0].status = "scheduled";
  f.firstMatches[0].homeSeed = 2;
  assert.equal(buildControlKnockoutPreparation(f).status, "review");
  f.locked = true;
  assert.equal(buildControlKnockoutPreparation(f).status, "locked");
  f.config.competitionFormat = "bambini";
  assert.equal(buildControlKnockoutPreparation(f), null);
  f.config.competitionFormat = "round-robin";
  assert.equal(buildControlKnockoutPreparation(f), null);
  f.config.competitionFormat = "groups-knockout";
  assert.equal(buildControlKnockoutPreparation(f), null);
});

test("both control routes share the card below progress and server delegates without schedule mutation", () => {
  const src = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");
  const hq = src("src/components/admin/control/TournamentControlHq.tsx");
  assert.ok(hq.indexOf("<TournamentProgressBar") < hq.indexOf("<ControlKnockoutPreparationPanel"));
  assert.ok(hq.indexOf("<ControlKnockoutPreparationPanel") < hq.indexOf('aria-label="Turnierkennzahlen"'));
  for (const page of ["src/app/admin/steuerung/page.tsx", "src/app/admin/turniere/[id]/steuerung/page.tsx"]) {
    assert.match(src(page), /buildControlKnockoutPreparation/);
    assert.match(src(page), /knockoutPreparation/);
  }
  const action = src("src/lib/db/control-knockout-preparation-actions.ts");
  assert.match(action, /requireResultsManage\(\)/);
  assert.match(action, /requireEditableTournament\(tournamentId\)/);
  assert.match(action, /VERCEL_ENV === "preview"/);
  assert.match(action, /model\?\.status !== "ready"/);
  assert.match(action, /await fillChampionsLeagueKnockoutQualifiersAction\(tournamentId\)/);
  assert.doesNotMatch(action, /\.update\(|\.insert\(|\.delete\(|\.rpc\(/);
});
