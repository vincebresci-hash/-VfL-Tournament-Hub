import test from "node:test";
import assert from "node:assert/strict";
import { assessScheduleConsistency } from "../../src/lib/schedule/schedule-consistency.ts";
import { buildChampionsLeagueKnockoutSeedPlan } from "../../src/lib/schedule/league-knockout-persistence.ts";

function match(id, home, away, phase = "group", extras = {}) {
  return {
    id,
    tournamentId: "t-1",
    groupId: phase === "knockout" ? null : "g1",
    fieldId: "f1",
    homeApplicationId: home,
    awayApplicationId: away,
    homeExternalTeamId: null,
    awayExternalTeamId: null,
    scheduledAt: null,
    durationMinutes: 12,
    homeScore: extras.homeScore ?? null,
    awayScore: extras.awayScore ?? null,
    status: extras.status ?? "scheduled",
    phase,
    sortOrder: extras.sortOrder ?? 1,
    round: extras.round ?? null,
    homeSeed: extras.homeSeed ?? null,
    awaySeed: extras.awaySeed ?? null,
    nextMatchId: extras.nextMatchId ?? null,
    nextMatchSlot: extras.nextMatchSlot ?? null,
    loserNextMatchId: extras.loserNextMatchId ?? null,
    loserNextMatchSlot: extras.loserNextMatchSlot ?? null,
    decidedBy: "regular",
    homePenalties: null,
    awayPenalties: null,
    externalSource: null,
    externalId: null,
    manualOverride: false,
  };
}

function koFromSeedPlan(format, overrides = {}) {
  const { rows, error } = buildChampionsLeagueKnockoutSeedPlan({
    format,
    includeThirdPlace: true,
    includePlacement5: false,
    includePlacement7: false,
    ...overrides,
  });
  assert.equal(error, null);
  const idByKey = new Map(rows.map((row) => [row.key, row.key]));
  return rows.map((row) =>
    match(row.key, null, null, "knockout", {
      round: row.round,
      sortOrder: row.sortOrder,
      homeSeed: row.homeSeed,
      awaySeed: row.awaySeed,
      nextMatchId: row.nextKey ? idByKey.get(row.nextKey) ?? null : null,
      nextMatchSlot: row.nextSlot,
      loserNextMatchId: row.loserNextKey ? idByKey.get(row.loserNextKey) ?? null : null,
      loserNextMatchSlot: row.loserNextSlot,
    }),
  );
}

function participants(n) {
  return Array.from({ length: n }, (_, index) => ({
    id: `application:p${index + 1}`,
    applicationId: `p${index + 1}`,
  }));
}

function leagueRoundRobin(n, matchesPerTeam = 4) {
  const teamIds = Array.from({ length: n }, (_, i) => `application:p${i + 1}`);
  const fixtures = [];
  let id = 0;
  // Simple deterministic pairing lattice (not a full RR); enough for consistency grade checks.
  for (let home = 0; home < n; home++) {
    for (let offset = 1; offset <= Math.floor(matchesPerTeam / 2); offset++) {
      const away = (home + offset) % n;
      if (home < away || fixtures.length < Math.ceil((n * matchesPerTeam) / 2)) {
        fixtures.push(match(`lg-${++id}`, teamIds[home], teamIds[away]));
      }
    }
  }
  return fixtures.slice(0, Math.ceil((n * matchesPerTeam) / 2));
}

test("detects CL mismatch: 11 participants, 10 planned teams, 20/22 games", () => {
  const participantsList = Array.from({ length: 11 }, (_, index) => ({
    id: `application:p${index + 1}`,
  }));
  const matches = [
    ...Array.from({ length: 20 }, (_, index) => {
      const home = `application:p${(index % 10) + 1}`;
      const away = `application:p${((index + 3) % 10) + 1}`;
      return match(`m${index + 1}`, home, away);
    }),
  ];
  const summary = assessScheduleConsistency({
    participants: participantsList,
    matches,
    competitionFormat: "champions-league",
    leagueMatchesPerTeam: 4,
  });
  assert.equal(summary.ok, false);
  assert.equal(summary.participantCount, 11);
  assert.equal(summary.plannedTeamCount, 10);
  assert.equal(summary.expectedLeagueMatchCount, 22);
  assert.equal(summary.actualLeagueMatchCount, 20);
  assert.ok(summary.missingParticipantIds.includes("application:p11"));
});

test("detects duplicate pairings and orphan references", () => {
  const participantsList = [
    { id: "application:a" },
    { id: "application:b" },
    { id: "application:c" },
  ];
  const matches = [
    match("m1", "application:a", "application:b"),
    match("m2", "application:a", "application:b"),
    match("m3", "application:x", "application:c"),
  ];
  const summary = assessScheduleConsistency({
    participants: participantsList,
    matches,
    competitionFormat: "round-robin",
    leagueMatchesPerTeam: null,
  });
  assert.equal(summary.ok, false);
  assert.equal(summary.duplicatePairings.length, 1);
  assert.equal(summary.duplicatePairings[0].count, 2);
  assert.equal(summary.orphanMatchIds.length, 1);
});

test("maps bare match application UUIDs onto prefixed participant ids", async () => {
  const { buildLeagueFixtures } = await import("../../src/lib/schedule/league-phase.ts");
  const teamIds = Array.from({ length: 11 }, (_, index) => `p${index + 1}`);
  const built = buildLeagueFixtures({
    teamIds,
    matchesPerTeam: 4,
    knockoutCutoff: 8,
  });
  assert.equal(built.error, null);
  const participantsList = teamIds.map((id) => ({
    id: `application:${id}`,
    applicationId: id,
    externalTeamId: null,
  }));
  const matches = built.fixtures.map((fixture, index) =>
    match(`m${index + 1}`, fixture.homeId, fixture.awayId),
  );
  const summary = assessScheduleConsistency({
    participants: participantsList,
    matches,
    competitionFormat: "champions-league",
    leagueMatchesPerTeam: 4,
  });
  assert.equal(summary.ok, true);
  assert.equal(summary.missingParticipantIds.length, 0);
  assert.equal(summary.orphanMatchIds.length, 0);
  assert.equal(summary.expectedLeagueMatchCount, 22);
  assert.equal(summary.actualLeagueMatchCount, 22);
});

test("CL Top 4 unplayed KO: feeder-linked SF/final/third are consistent", () => {
  const ko = koFromSeedPlan(4);
  const summary = assessScheduleConsistency({
    participants: participants(8),
    matches: [...leagueRoundRobin(8), ...ko],
    competitionFormat: "champions-league",
    leagueMatchesPerTeam: 4,
  });
  assert.equal(summary.knockoutIssues.length, 0, summary.warnings.join("; "));
});

test("CL Top 8 unplayed KO: QF seeds + SF/final/third feeders are consistent", () => {
  const ko = koFromSeedPlan(8);
  const summary = assessScheduleConsistency({
    participants: participants(10),
    matches: [...leagueRoundRobin(10), ...ko],
    competitionFormat: "champions-league",
    leagueMatchesPerTeam: 4,
  });
  assert.equal(summary.knockoutIssues.length, 0, summary.warnings.join("; "));
  // Later rounds have no team/seed but valid feeders — must not false-positive.
  const later = ko.filter((m) => m.round !== "quarterfinal");
  assert.ok(later.length >= 4);
  assert.ok(later.every((m) => !m.homeApplicationId && !m.homeSeed && !m.awaySeed));
});

test("CL Top 16 unplayed KO: AF seeds + later feeder rounds are consistent", () => {
  const ko = koFromSeedPlan(16);
  const summary = assessScheduleConsistency({
    participants: participants(18),
    matches: [...leagueRoundRobin(18), ...ko],
    competitionFormat: "champions-league",
    leagueMatchesPerTeam: 4,
  });
  assert.equal(summary.knockoutIssues.length, 0, summary.warnings.join("; "));
});

test("semifinal, final and third-place alone accept winner/loser feeders", () => {
  const matches = [
    match("sf1", null, null, "knockout", {
      round: "semifinal",
      sortOrder: 1,
      homeSeed: 1,
      awaySeed: 4,
      nextMatchId: "final",
      nextMatchSlot: "home",
      loserNextMatchId: "third",
      loserNextMatchSlot: "home",
    }),
    match("sf2", null, null, "knockout", {
      round: "semifinal",
      sortOrder: 2,
      homeSeed: 2,
      awaySeed: 3,
      nextMatchId: "final",
      nextMatchSlot: "away",
      loserNextMatchId: "third",
      loserNextMatchSlot: "away",
    }),
    match("final", null, null, "knockout", { round: "final", sortOrder: 10 }),
    match("third", null, null, "knockout", { round: "third-place", sortOrder: 11 }),
  ];
  const summary = assessScheduleConsistency({
    participants: participants(4),
    matches,
    competitionFormat: "groups-knockout",
    leagueMatchesPerTeam: null,
  });
  assert.equal(summary.knockoutIssues.length, 0, summary.warnings.join("; "));
});

test("partially played KO: filled teams on early rounds keep later feeders valid", () => {
  const ko = koFromSeedPlan(8).map((row) => {
    if (row.id === "qf1") {
      return {
        ...row,
        homeApplicationId: "application:p1",
        awayApplicationId: "application:p8",
        homeScore: 2,
        awayScore: 1,
        status: "completed",
      };
    }
    return row;
  });
  const summary = assessScheduleConsistency({
    participants: participants(10),
    matches: [...leagueRoundRobin(10), ...ko],
    competitionFormat: "champions-league",
    leagueMatchesPerTeam: 4,
  });
  assert.equal(summary.knockoutIssues.length, 0, summary.warnings.join("; "));
});

test("fully played KO: teams on every slot remain consistent", () => {
  const ko = koFromSeedPlan(4).map((row, index) => ({
    ...row,
    homeApplicationId: `application:p${(index % 4) + 1}`,
    awayApplicationId: `application:p${((index + 1) % 4) + 1}`,
    homeScore: 1,
    awayScore: 0,
    status: "completed",
  }));
  const summary = assessScheduleConsistency({
    participants: participants(8),
    matches: [...leagueRoundRobin(8), ...ko],
    competitionFormat: "champions-league",
    leagueMatchesPerTeam: 4,
  });
  assert.equal(summary.knockoutIssues.length, 0, summary.warnings.join("; "));
});

test("classic groups-knockout with feeder-linked KO is consistent", () => {
  const groupMatches = [
    match("g1", "application:p1", "application:p2", "group"),
    match("g2", "application:p3", "application:p4", "group"),
  ];
  const ko = [
    match("sf1", "application:p1", "application:p4", "knockout", {
      round: "semifinal",
      nextMatchId: "final",
      nextMatchSlot: "home",
    }),
    match("sf2", "application:p2", "application:p3", "knockout", {
      round: "semifinal",
      nextMatchId: "final",
      nextMatchSlot: "away",
    }),
    match("final", null, null, "knockout", { round: "final" }),
  ];
  const summary = assessScheduleConsistency({
    participants: participants(4),
    matches: [...groupMatches, ...ko],
    competitionFormat: "groups-knockout",
    leagueMatchesPerTeam: null,
  });
  assert.equal(summary.knockoutIssues.length, 0, summary.warnings.join("; "));
});

test("Bambini / round-robin without KO has no knockout issues", () => {
  const summary = assessScheduleConsistency({
    participants: participants(6),
    matches: [
      match("m1", "application:p1", "application:p2"),
      match("m2", "application:p3", "application:p4"),
      match("m3", "application:p5", "application:p6"),
    ],
    competitionFormat: "round-robin",
    leagueMatchesPerTeam: null,
  });
  assert.equal(summary.knockoutIssues.length, 0);
  assert.equal(summary.ok, true);
});

test("still flags actually missing KO team/seed/feeder on a side", () => {
  const matches = [
    match("final", null, null, "knockout", { round: "final", sortOrder: 1 }),
  ];
  const summary = assessScheduleConsistency({
    participants: participants(2),
    matches,
    competitionFormat: "groups-knockout",
    leagueMatchesPerTeam: null,
  });
  assert.equal(summary.ok, false);
  assert.ok(summary.knockoutIssues.includes("final"));
});

test("still flags invalid KO team references", () => {
  const matches = [
    match("sf1", "application:unknown", "application:p2", "knockout", {
      round: "semifinal",
    }),
  ];
  const summary = assessScheduleConsistency({
    participants: participants(4),
    matches,
    competitionFormat: "groups-knockout",
    leagueMatchesPerTeam: null,
  });
  assert.ok(summary.knockoutIssues.includes("sf1"));
});

test("still flags invalid seed values", () => {
  const matches = [
    match("qf1", null, null, "knockout", {
      round: "quarterfinal",
      homeSeed: 0,
      awaySeed: 8,
    }),
  ];
  const summary = assessScheduleConsistency({
    participants: participants(8),
    matches,
    competitionFormat: "champions-league",
    leagueMatchesPerTeam: null,
  });
  assert.ok(summary.knockoutIssues.includes("qf1"));
});

test("still flags invalid outgoing feeder target", () => {
  const matches = [
    match("sf1", null, null, "knockout", {
      round: "semifinal",
      homeSeed: 1,
      awaySeed: 4,
      nextMatchId: "missing-final",
      nextMatchSlot: "home",
    }),
  ];
  const summary = assessScheduleConsistency({
    participants: participants(4),
    matches,
    competitionFormat: "champions-league",
    leagueMatchesPerTeam: null,
  });
  assert.ok(summary.knockoutIssues.includes("sf1"));
});

test("still flags contradictory feeders on the same slot", () => {
  const matches = [
    match("qf1", null, null, "knockout", {
      round: "quarterfinal",
      homeSeed: 1,
      awaySeed: 8,
      nextMatchId: "sf1",
      nextMatchSlot: "home",
    }),
    match("qf2", null, null, "knockout", {
      round: "quarterfinal",
      homeSeed: 4,
      awaySeed: 5,
      nextMatchId: "sf1",
      nextMatchSlot: "home", // same slot as qf1 → contradictory
    }),
    match("sf1", null, null, "knockout", { round: "semifinal" }),
  ];
  const summary = assessScheduleConsistency({
    participants: participants(8),
    matches,
    competitionFormat: "champions-league",
    leagueMatchesPerTeam: null,
  });
  assert.ok(summary.knockoutIssues.includes("sf1"));
});

test("still flags cyclic feeder references", () => {
  const matches = [
    match("a", null, null, "knockout", {
      round: "semifinal",
      homeSeed: 1,
      awaySeed: 4,
      nextMatchId: "b",
      nextMatchSlot: "home",
    }),
    match("b", null, null, "knockout", {
      round: "final",
      nextMatchId: "a",
      nextMatchSlot: "away",
    }),
  ];
  const summary = assessScheduleConsistency({
    participants: participants(4),
    matches,
    competitionFormat: "champions-league",
    leagueMatchesPerTeam: null,
  });
  assert.ok(summary.knockoutIssues.includes("a") || summary.knockoutIssues.includes("b"));
});

test("legacy false-positive shape: SF/final/third without team/seed but with feeders → clean", () => {
  // Mirrors the U14/U15/U16-U17 prod shape: 2 SF + final + third, only feeders.
  const matches = [
    match("qf1", null, null, "knockout", {
      round: "quarterfinal",
      homeSeed: 1,
      awaySeed: 8,
      nextMatchId: "sf1",
      nextMatchSlot: "home",
    }),
    match("qf2", null, null, "knockout", {
      round: "quarterfinal",
      homeSeed: 4,
      awaySeed: 5,
      nextMatchId: "sf1",
      nextMatchSlot: "away",
    }),
    match("qf3", null, null, "knockout", {
      round: "quarterfinal",
      homeSeed: 2,
      awaySeed: 7,
      nextMatchId: "sf2",
      nextMatchSlot: "home",
    }),
    match("qf4", null, null, "knockout", {
      round: "quarterfinal",
      homeSeed: 3,
      awaySeed: 6,
      nextMatchId: "sf2",
      nextMatchSlot: "away",
    }),
    match("sf1", null, null, "knockout", {
      round: "semifinal",
      nextMatchId: "final",
      nextMatchSlot: "home",
      loserNextMatchId: "third",
      loserNextMatchSlot: "home",
    }),
    match("sf2", null, null, "knockout", {
      round: "semifinal",
      nextMatchId: "final",
      nextMatchSlot: "away",
      loserNextMatchId: "third",
      loserNextMatchSlot: "away",
    }),
    match("final", null, null, "knockout", { round: "final" }),
    match("third", null, null, "knockout", { round: "third-place" }),
  ];
  const beforeWouldHaveFlagged = matches.filter(
    (m) =>
      !m.homeApplicationId &&
      !m.awayApplicationId &&
      !m.homeSeed &&
      !m.awaySeed,
  );
  assert.equal(beforeWouldHaveFlagged.length, 4); // sf1, sf2, final, third
  const summary = assessScheduleConsistency({
    participants: participants(10),
    matches,
    competitionFormat: "champions-league",
    leagueMatchesPerTeam: null,
  });
  assert.equal(summary.knockoutIssues.length, 0, summary.warnings.join("; "));
});
