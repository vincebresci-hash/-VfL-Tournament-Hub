import test from "node:test";
import assert from "node:assert/strict";
import { assessScheduleConsistency } from "../../src/lib/schedule/schedule-consistency.ts";

function match(id, home, away, phase = "group") {
  return {
    id,
    tournamentId: "t-1",
    groupId: "g1",
    fieldId: "f1",
    homeApplicationId: home,
    awayApplicationId: away,
    homeExternalTeamId: null,
    awayExternalTeamId: null,
    scheduledAt: null,
    durationMinutes: 12,
    homeScore: null,
    awayScore: null,
    status: "scheduled",
    phase,
    sortOrder: 1,
    round: null,
    homeSeed: null,
    awaySeed: null,
    nextMatchId: null,
    nextMatchSlot: null,
    loserNextMatchId: null,
    loserNextMatchSlot: null,
    decidedBy: "regular",
    homePenalties: null,
    awayPenalties: null,
    externalSource: null,
    externalId: null,
    manualOverride: false,
  };
}

test("detects CL mismatch: 11 participants, 10 planned teams, 20/22 games", () => {
  const participants = Array.from({ length: 11 }, (_, index) => ({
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
    participants,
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
  const participants = [{ id: "application:a" }, { id: "application:b" }, { id: "application:c" }];
  const matches = [
    match("m1", "application:a", "application:b"),
    match("m2", "application:a", "application:b"),
    match("m3", "application:x", "application:c"),
  ];
  const summary = assessScheduleConsistency({
    participants,
    matches,
    competitionFormat: "round-robin",
    leagueMatchesPerTeam: null,
  });
  assert.equal(summary.ok, false);
  assert.equal(summary.duplicatePairings.length, 1);
  assert.equal(summary.duplicatePairings[0].count, 2);
  assert.equal(summary.orphanMatchIds.length, 1);
});
