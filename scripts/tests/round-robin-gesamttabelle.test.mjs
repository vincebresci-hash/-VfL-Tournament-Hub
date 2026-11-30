import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { buildGroupSummaries, rosterTeamMap } from "../../src/lib/live/live-standings.ts";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

function rosterEntry(id, clubName) {
  return {
    applicationId: id,
    clubName,
    teamName: "",
    ageGroup: null,
    birthYear: null,
    groupId: null,
    groupName: null,
    groupSortOrder: null,
    externalTeamId: null,
    logoUrl: null,
  };
}

function leagueMatch(home, away, homeScore, awayScore) {
  return {
    id: `${home}-${away}`,
    tournamentId: "t",
    groupId: null,
    fieldId: null,
    homeApplicationId: home,
    awayApplicationId: away,
    homeExternalTeamId: null,
    awayExternalTeamId: null,
    scheduledAt: null,
    durationMinutes: 10,
    homeScore,
    awayScore,
    status: "completed",
    phase: "group",
    sortOrder: 0,
    round: null,
    nextMatchId: null,
    nextMatchSlot: null,
    loserNextMatchId: null,
    loserNextMatchSlot: null,
    decidedBy: null,
    homePenalties: null,
    awayPenalties: null,
  };
}

test("§E: a round-robin stage (no groups) yields one full Gesamttabelle", () => {
  const roster = [rosterEntry("a", "Alpha"), rosterEntry("b", "Bravo"), rosterEntry("c", "Charlie")];
  const stage = {
    ready: true,
    roster,
    groups: [],
    fields: [],
    matches: [
      leagueMatch("a", "b", 3, 0), // a win
      leagueMatch("a", "c", 1, 1), // draw
      leagueMatch("b", "c", 0, 2), // c win
    ],
  };
  const summaries = buildGroupSummaries(stage, rosterTeamMap(roster));
  assert.equal(summaries.length, 1);
  assert.equal(summaries[0].id, "gesamttabelle");
  assert.equal(summaries[0].name, "Gesamttabelle");
  const rows = summaries[0].standings;
  assert.equal(rows.length, 3);
  // Every row carries the full column set (Phase E columns).
  for (const row of rows) {
    for (const key of ["rank", "played", "won", "drawn", "lost", "goalsFor", "goalsAgainst", "goalDiff", "points"]) {
      assert.ok(key in row, `standing row must include ${key}`);
    }
  }
  // a: win + draw = 4 pts; c: win + draw = 4 pts; b: loss + loss = 0.
  const byId = Object.fromEntries(rows.map((r) => [r.team.id, r]));
  assert.equal(byId.a.points, 4);
  assert.equal(byId.a.won, 1);
  assert.equal(byId.a.drawn, 1);
  assert.equal(byId.a.goalsFor, 4);
  assert.equal(byId.a.goalsAgainst, 1);
  assert.equal(byId.c.points, 4);
  assert.equal(byId.b.points, 0);
  assert.equal(byId.b.lost, 2);
});

test("§E: no roster → no Gesamttabelle", () => {
  const summaries = buildGroupSummaries(
    { ready: true, roster: [], groups: [], fields: [], matches: [] },
    new Map(),
  );
  assert.deepEqual(summaries, []);
});

test("§E: grouped stages are unchanged (one summary per group)", () => {
  const roster = [
    { ...rosterEntry("a", "Alpha"), groupId: "g1" },
    { ...rosterEntry("b", "Bravo"), groupId: "g1" },
    { ...rosterEntry("c", "Charlie"), groupId: "g2" },
    { ...rosterEntry("d", "Delta"), groupId: "g2" },
  ];
  const stage = {
    ready: true,
    roster,
    groups: [
      { id: "g1", name: "Gruppe A" },
      { id: "g2", name: "Gruppe B" },
    ],
    fields: [],
    matches: [{ ...leagueMatch("a", "b", 2, 1), groupId: "g1" }],
  };
  const summaries = buildGroupSummaries(stage, rosterTeamMap(roster));
  assert.deepEqual(summaries.map((s) => s.name), ["Gruppe A", "Gruppe B"]);
});

test("§E wiring: the full-column table is used by public, admin and PDF", () => {
  const stand = read("src/components/tournaments/StandingsTable.tsx");
  for (const col of [">S<", ">U<", ">N<", ">Tore<", ">Diff<", ">Pkt<"]) {
    assert.ok(stand.includes(col), `StandingsTable must show column ${col}`);
  }
  assert.ok(read("src/components/tournaments/TournamentPublicStage.tsx").includes('name: "Gesamttabelle"'));
  assert.ok(read("src/app/admin/turniere/[id]/spielplan/pdf/page.tsx").includes('title: "Gesamttabelle"'));
  assert.ok(read("src/components/admin/TournamentResultsBoard.tsx").includes("RoundRobinStandingsCard"));
});
