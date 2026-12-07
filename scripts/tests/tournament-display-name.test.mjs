import assert from "node:assert/strict";
import test from "node:test";
import {
  displayNamesEqual,
  normalizeTournamentDisplayName,
  validateTournamentDisplayName,
  TEAM_DISPLAY_NAME_MAX_LENGTH,
} from "../../src/lib/schedule/tournament-display-name.ts";
import { mergeTournamentParticipants } from "../../src/lib/tournament-participants.ts";
import { resolveTournamentMode, tournamentScoringEnabled } from "../../src/lib/schedule/tournament-navigation.ts";
import { resolvePdfLayout } from "../../src/lib/schedule/pdf-layout.ts";
import { resolveGenerationMode } from "../../src/lib/schedule/competition-format-guard.ts";

test("display name validation rejects empty and trims whitespace", () => {
  assert.equal(normalizeTournamentDisplayName("  SV  Test  "), "SV Test");
  assert.equal(validateTournamentDisplayName("   ").ok, false);
  assert.equal(validateTournamentDisplayName("SV Böblingen II").ok, true);
  assert.equal(
    validateTournamentDisplayName("x".repeat(TEAM_DISPLAY_NAME_MAX_LENGTH + 1)).ok,
    false,
  );
  assert.equal(displayNamesEqual("SV Test", "sv  test"), true);
});

test("manual tournament display override wins and is not renumbered", () => {
  const roster = mergeTournamentParticipants({
    applications: [
      {
        id: "a1",
        clubName: "VfL Kirchheim",
        teamName: "VfL Kirchheim U9a",
        ageGroup: "U9",
        birthYear: 2017,
        clubId: "club-1",
        displayName: "VfL Kirchheim Gelb",
        displayNameManualOverride: true,
      },
      {
        id: "a2",
        clubName: "VfL Kirchheim",
        teamName: "VfL Kirchheim U9b",
        ageGroup: "U9",
        birthYear: 2017,
        clubId: "club-1",
        displayName: "VfL Kirchheim Blau",
        displayNameManualOverride: true,
      },
    ],
    externalTeams: [],
  });
  assert.equal(roster[0]?.displayNameOverride, "VfL Kirchheim Blau");
  assert.equal(roster[1]?.displayNameOverride, "VfL Kirchheim Gelb");
  assert.deepEqual(
    roster.map((entry) => entry.displayName).sort(),
    ["VfL Kirchheim Blau", "VfL Kirchheim Gelb"],
  );
});

test("explicit bambini competition format selects no-scoring mode and PDF layout", () => {
  assert.equal(
    resolveTournamentMode({
      competitionFormat: "bambini",
      groupCount: 2,
      ageGroup: "U8",
      playFormat: null,
    }),
    "bambini-no-scoring",
  );
  assert.equal(
    tournamentScoringEnabled({
      competitionFormat: "bambini",
      ageGroup: "U15",
      playFormat: null,
    }),
    false,
  );
  assert.equal(
    resolvePdfLayout({
      competitionFormat: "bambini",
      groupCount: 2,
      fieldCount: 1,
      ageGroup: "U8",
    }),
    "bambini",
  );
  const generation = resolveGenerationMode({
    competitionFormat: "bambini",
    groupCount: 2,
  });
  assert.equal(generation.ok, true);
  if (generation.ok) {
    assert.equal(generation.mode, "groups-knockout");
  }
});

test("legacy Bambini regex still works when format is null", () => {
  assert.equal(
    resolveTournamentMode({
      competitionFormat: null,
      groupCount: 1,
      ageGroup: null,
      playFormat: "Kinderfestival ohne Wertung",
    }),
    "bambini-no-scoring",
  );
});

test("Champions League is never demoted by Bambini playFormat text", () => {
  assert.equal(
    resolveTournamentMode({
      competitionFormat: "champions-league",
      groupCount: 0,
      playFormat: "Bambini Festival",
    }),
    "champions-league",
  );
});
