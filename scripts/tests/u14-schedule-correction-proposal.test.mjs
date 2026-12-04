/**
 * Release 7.0.1 — isolated U14 Champions-League correction proposal.
 *
 * Production shape (read-only observation, not mutated here):
 * - 11 participants
 * - leagueMatchesPerTeam = 4 → 22 expected league games
 * - 20 stored league games covering only 10 teams (FSV Waiblingen missing)
 * - Top 8 knockout → 8 knockout games
 * - 30 games total expected
 *
 * Simply inserting two FSV Waiblingen fixtures is insufficient: the existing
 * 10-team subgraph is already 4-regular, so adding Waiblingen without removing
 * two existing edges would push four opponents to five league games.
 */

import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { test } from "node:test";
import {
  buildChampionsLeagueAdminPreview,
  expectedLeagueKnockoutMatchCount,
  savedTournamentPlanTiming,
} from "../../src/lib/schedule/league-admin-preview.ts";
import { buildLeagueFixtures } from "../../src/lib/schedule/league-phase.ts";
import { buildChampionsLeagueKnockoutSeedPlan } from "../../src/lib/schedule/league-knockout-persistence.ts";
import { assessScheduleConsistency } from "../../src/lib/schedule/schedule-consistency.ts";

function participants(count) {
  return Array.from({ length: count }, (_, index) => ({
    applicationId: `team-${index + 1}`,
    externalTeamId: null,
  }));
}

function fields(count) {
  return Array.from({ length: count }, (_, index) => ({
    id: `field-${index + 1}`,
    name: `Feld ${index + 1}`,
  }));
}

function timing() {
  return savedTournamentPlanTiming({
    date: "2026-12-05",
    startTime: "09:00",
    matchDurationMinutes: 12,
    breakMinutes: 3,
    minimumRestMinutes: 15,
    lunchBreakStart: "12:30",
    lunchBreakEnd: "13:00",
  });
}

function pairKey(a, b) {
  return [a, b].sort().join("|");
}

function teamId(side) {
  return side.applicationId ?? side.externalTeamId;
}

function startMs(match) {
  return new Date(match.scheduledAt).getTime();
}

function endMs(match) {
  return startMs(match) + match.durationMinutes * 60_000;
}

function overlaps(a, b) {
  return startMs(a) < endMs(b) && startMs(b) < endMs(a);
}

function assertValidLeagueGraph(fixtures, teamIds, matchesPerTeam) {
  assert.equal(fixtures.length, (teamIds.length * matchesPerTeam) / 2);
  const degree = new Map(teamIds.map((id) => [id, 0]));
  const pairs = new Set();
  for (const fixture of fixtures) {
    const key = pairKey(fixture.homeId, fixture.awayId);
    assert.ok(!pairs.has(key), `duplicate pairing ${key}`);
    pairs.add(key);
    degree.set(fixture.homeId, (degree.get(fixture.homeId) ?? 0) + 1);
    degree.set(fixture.awayId, (degree.get(fixture.awayId) ?? 0) + 1);
  }
  for (const id of teamIds) {
    assert.equal(degree.get(id), matchesPerTeam, `${id} must have ${matchesPerTeam} opponents`);
  }
}

/**
 * Minimal patch on a synthetic stale 10-team / 20-game schedule:
 * remove two edges whose four endpoints become Waiblingen's opponents, then
 * add the four Waiblingen fixtures. Degrees stay at 4; total games become 22.
 */
function buildMinimalPatchProposal(staleFixtures, waiblingenId, originalTeamIds) {
  assert.equal(staleFixtures.length, 20);
  for (let i = 0; i < staleFixtures.length; i += 1) {
    for (let j = i + 1; j < staleFixtures.length; j += 1) {
      const edgeA = staleFixtures[i];
      const edgeB = staleFixtures[j];
      const endpoints = new Set([edgeA.homeId, edgeA.awayId, edgeB.homeId, edgeB.awayId]);
      if (endpoints.size !== 4) continue;

      const opponents = [...endpoints];
      const kept = staleFixtures.filter((_fixture, index) => index !== i && index !== j);
      const added = opponents.map((opponent, index) => ({
        homeId: index % 2 === 0 ? waiblingenId : opponent,
        awayId: index % 2 === 0 ? opponent : waiblingenId,
        roundIndex: 99,
      }));
      const patched = [...kept, ...added];
      try {
        assertValidLeagueGraph(patched, [...originalTeamIds, waiblingenId], 4);
        return {
          removed: [edgeA, edgeB],
          added,
          fixtures: patched,
          strategy: "minimal-edge-swap",
        };
      } catch {
        // try next candidate pair of edges
      }
    }
  }
  return null;
}

test("U14 isolated full regeneration yields 22 timed league games + consistent Top-8 KO skeleton", () => {
  const roster = participants(11);
  const clubByParticipantId = Object.fromEntries(
    roster.map((row, index) => [row.applicationId, `club-${index}`]),
  );
  clubByParticipantId["team-1"] = "club-shared";
  clubByParticipantId["team-2"] = "club-shared";

  const preview = buildChampionsLeagueAdminPreview({
    participants: roster,
    matchesPerTeam: 4,
    knockoutCutoff: 8,
    fields: fields(3),
    timing: timing(),
    restrictSameClub: true,
    clubByParticipantId,
  });

  assert.equal(preview.mode, "champions-league");
  assert.equal(preview.summary.expectedLeagueMatchCount, 22);
  assert.equal(preview.summary.scheduledLeagueMatchCount, 22);
  assert.equal(preview.matches.length, 22);
  assert.equal(preview.summary.knockoutCutoff, 8);
  assert.equal(expectedLeagueKnockoutMatchCount(8), 8);

  const knockoutSeed = buildChampionsLeagueKnockoutSeedPlan({
    format: 8,
    includeThirdPlace: true,
    includePlacement5: false,
    includePlacement7: false,
  });
  assert.equal(knockoutSeed.error, null);
  assert.equal(knockoutSeed.rows.length, 8);
  assert.equal(22 + knockoutSeed.rows.length, 30);

  const pairs = new Set();
  const played = new Map();
  const byField = new Map();
  const byTeam = new Map();
  for (const match of preview.matches) {
    const home = teamId(match.home);
    const away = teamId(match.away);
    const key = pairKey(home, away);
    assert.ok(!pairs.has(key), `duplicate ${key}`);
    pairs.add(key);
    played.set(home, (played.get(home) ?? 0) + 1);
    played.set(away, (played.get(away) ?? 0) + 1);
    assert.notEqual(clubByParticipantId[home], clubByParticipantId[away], "no same-club league pairing");
    byField.set(match.fieldId, [...(byField.get(match.fieldId) ?? []), match]);
    byTeam.set(home, [...(byTeam.get(home) ?? []), match]);
    byTeam.set(away, [...(byTeam.get(away) ?? []), match]);
  }
  for (let index = 1; index <= 11; index += 1) {
    assert.equal(played.get(`team-${index}`), 4);
  }
  for (const [, list] of byField) {
    const sorted = [...list].sort((a, b) => startMs(a) - startMs(b));
    for (let i = 1; i < sorted.length; i += 1) {
      assert.ok(!overlaps(sorted[i - 1], sorted[i]), "no field double-booking");
    }
  }
  for (const [, list] of byTeam) {
    const sorted = [...list].sort((a, b) => startMs(a) - startMs(b));
    for (let i = 1; i < sorted.length; i += 1) {
      assert.ok(!overlaps(sorted[i - 1], sorted[i]), "no team overlap");
      const gapMin = (startMs(sorted[i]) - endMs(sorted[i - 1])) / 60_000;
      if (!sorted[i].restWarning && !sorted[i - 1].restWarning) {
        assert.ok(gapMin + 1e-6 >= 15, `minimum rest ${gapMin}`);
      }
    }
  }

  const consistency = assessScheduleConsistency({
    participants: roster.map((row) => ({
      id: `application:${row.applicationId}`,
      applicationId: row.applicationId,
      externalTeamId: null,
    })),
    matches: preview.matches.map((match, index) => ({
      id: `m${index + 1}`,
      tournamentId: "u14-isolated",
      groupId: null,
      fieldId: match.fieldId,
      homeApplicationId: teamId(match.home),
      awayApplicationId: teamId(match.away),
      homeExternalTeamId: null,
      awayExternalTeamId: null,
      scheduledAt: match.scheduledAt,
      durationMinutes: match.durationMinutes,
      homeScore: null,
      awayScore: null,
      status: "scheduled",
      phase: "group",
      sortOrder: index + 1,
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
    })),
    competitionFormat: "champions-league",
    leagueMatchesPerTeam: 4,
  });
  assert.equal(consistency.ok, true);
  assert.equal(consistency.expectedLeagueMatchCount, 22);
  assert.equal(consistency.actualLeagueMatchCount, 22);
  assert.equal(consistency.missingParticipantIds.length, 0);
});

test("minimal pairing patch is possible and preferred over blind +2 inserts", () => {
  const original = participants(10).map((row) => row.applicationId);
  const waiblingenId = "team-11";
  const stale = buildLeagueFixtures({
    teamIds: original,
    matchesPerTeam: 4,
    knockoutCutoff: 8,
  });
  assert.equal(stale.error, null);
  assertValidLeagueGraph(stale.fixtures, original, 4);

  const blind = [
    ...stale.fixtures,
    { homeId: waiblingenId, awayId: original[0], roundIndex: 99 },
    { homeId: waiblingenId, awayId: original[1], roundIndex: 99 },
  ];
  assert.throws(() => assertValidLeagueGraph(blind, [...original, waiblingenId], 4));

  const patch = buildMinimalPatchProposal(stale.fixtures, waiblingenId, original);
  assert.ok(patch, "a two-edge swap that frees four Waiblingen slots must exist");
  assert.equal(patch.removed.length, 2);
  assert.equal(patch.added.length, 4);
  assertValidLeagueGraph(patch.fixtures, [...original, waiblingenId], 4);

  const proposal = {
    recommendation: "prefer-minimal-edge-swap-when-few-or-no-results-on-removed-edges",
    alternative: "full-regeneration-when-removed-edges-already-have-results-or-timing-is-infeasible",
    expectedLeagueGames: 22,
    expectedKnockoutGames: 8,
    expectedTotalGames: 30,
    removedPairings: patch.removed.map((fixture) => pairKey(fixture.homeId, fixture.awayId)),
    addedPairings: patch.added.map((fixture) => pairKey(fixture.homeId, fixture.awayId)),
    impact: {
      minimalPatch: {
        pairingChanges: 6,
        preservesUnrelatedPairings: true,
        preservesResultsExceptRemovedEdges: true,
        requiresRetimingTouchedSlots: true,
        note: "If either removed edge already has a recorded result, those two results are lost unless manually re-keyed onto replacement fixtures.",
      },
      fullRegeneration: {
        pairingChanges: 22,
        preservesUnrelatedPairings: false,
        preservesAllExistingResults: false,
        requiresFullRetiming: true,
        note: "Safest when many scored league games exist on edges the minimal patch would delete, or when field/rest repair of the patched graph fails.",
      },
    },
  };

  mkdirSync("Release-7-0.1", { recursive: true });
  writeFileSync(
    "Release-7-0.1/U14-CORRECTION-PROPOSAL.json",
    `${JSON.stringify(proposal, null, 2)}\n`,
    "utf8",
  );
});
