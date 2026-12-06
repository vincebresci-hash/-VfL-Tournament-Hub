import assert from "node:assert/strict";
import {
  findDependentKnockoutIds,
  isMatchUnplayedForReset,
  planFullTournamentResultReset,
  planSingleMatchResultReset,
  unplayedResultFingerprint,
  type ResultResetMatch,
} from "@/lib/control/result-reset";

function match(partial: Partial<ResultResetMatch> & { id: string }): ResultResetMatch {
  return {
    phase: "group",
    status: "scheduled",
    homeScore: null,
    awayScore: null,
    homePenalties: null,
    awayPenalties: null,
    liveHomeScore: null,
    liveAwayScore: null,
    actualStartedAt: null,
    actualEndedAt: null,
    pausedAt: null,
    nextMatchId: null,
    loserNextMatchId: null,
    homeSeed: null,
    awaySeed: null,
    homeApplicationId: "home",
    awayApplicationId: "away",
    homeExternalTeamId: null,
    awayExternalTeamId: null,
    fieldId: "field-1",
    scheduledAt: "2026-06-01T08:00:00.000Z",
    round: null,
    rowVersion: 1,
    ...partial,
  };
}

export function runResultResetChecks() {
  const sf1 = match({
    id: "sf1",
    phase: "knockout",
    round: "semifinal",
    status: "completed",
    homeScore: 2,
    awayScore: 1,
    nextMatchId: "final",
    loserNextMatchId: "third",
    homeApplicationId: "a",
    awayApplicationId: "b",
    rowVersion: 3,
  });
  const sf2 = match({
    id: "sf2",
    phase: "knockout",
    round: "semifinal",
    status: "completed",
    homeScore: 1,
    awayScore: 0,
    nextMatchId: "final",
    loserNextMatchId: "third",
    homeApplicationId: "c",
    awayApplicationId: "d",
    rowVersion: 2,
  });
  const third = match({
    id: "third",
    phase: "knockout",
    round: "third-place",
    status: "live",
    liveHomeScore: 0,
    liveAwayScore: 1,
    homeApplicationId: "b",
    awayApplicationId: "d",
    rowVersion: 4,
  });
  const final = match({
    id: "final",
    phase: "knockout",
    round: "final",
    status: "scheduled",
    homeApplicationId: "a",
    awayApplicationId: "c",
    rowVersion: 1,
  });
  const group = match({
    id: "g1",
    status: "completed",
    homeScore: 3,
    awayScore: 0,
    rowVersion: 5,
  });

  const bracket = [sf1, sf2, third, final, group];

  assert.deepEqual(findDependentKnockoutIds("sf1", bracket), ["final", "third"]);

  const already = planSingleMatchResultReset({
    matchId: "final",
    matches: bracket,
  });
  assert.equal(already.ok, false);
  if (!already.ok) assert.equal(already.code, "already_unplayed");

  const blocked = planSingleMatchResultReset({
    matchId: "sf1",
    matches: bracket,
  });
  assert.equal(blocked.ok, false);
  if (!blocked.ok) {
    assert.equal(blocked.code, "dependent_started");
    assert.ok(blocked.blocked.some((row) => row.matchId === "third"));
  }

  const cascaded = planSingleMatchResultReset({
    matchId: "sf1",
    matches: bracket,
    cascadeConfirmed: true,
  });
  assert.equal(cascaded.ok, true);
  if (cascaded.ok) {
    assert.equal(cascaded.requiresCascadeConfirm, true);
    assert.ok(cascaded.cascadeMatchIds.includes("third"));
    assert.ok(cascaded.clearKnockoutParticipants.includes("final"));
  }

  const groupPlan = planSingleMatchResultReset({
    matchId: "g1",
    matches: [group],
  });
  assert.equal(groupPlan.ok, true);
  if (groupPlan.ok) {
    assert.equal(groupPlan.requiresCascadeConfirm, false);
    assert.equal(groupPlan.expectedRowVersion, 5);
  }

  const full = planFullTournamentResultReset(bracket);
  assert.ok(full.matchIds.includes("g1"));
  assert.ok(full.matchIds.includes("sf1"));
  assert.ok(full.clearKnockoutParticipantIds.includes("final"));
  assert.ok(full.preservePairingMatchIds.includes("g1"));
  assert.ok(!full.preservePairingMatchIds.includes("final"));

  const cleared = bracket.map((row) =>
    match({
      ...row,
      status: "scheduled",
      homeScore: null,
      awayScore: null,
      liveHomeScore: null,
      liveAwayScore: null,
      actualStartedAt: null,
      pausedAt: null,
      homeApplicationId: row.phase === "knockout" ? null : row.homeApplicationId,
      awayApplicationId: row.phase === "knockout" ? null : row.awayApplicationId,
    }),
  );
  assert.ok(cleared.every(isMatchUnplayedForReset));
  const baseline = unplayedResultFingerprint(cleared);
  assert.equal(unplayedResultFingerprint(cleared), baseline);

  // Pairing / field / time preserved in group fingerprint after reset shape.
  const groupCleared = cleared.find((row) => row.id === "g1")!;
  assert.equal(groupCleared.fieldId, "field-1");
  assert.equal(groupCleared.scheduledAt, "2026-06-01T08:00:00.000Z");
  assert.equal(groupCleared.homeApplicationId, "home");
  assert.notEqual(groupCleared.homeScore, 0);
  assert.equal(groupCleared.homeScore, null);
}
