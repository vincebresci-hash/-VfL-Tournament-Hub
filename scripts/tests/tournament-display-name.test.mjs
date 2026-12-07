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
import {
  isMissingParticipantDisplayNameColumnError,
  PARTICIPANT_DISPLAY_NAME_MIGRATION_HINT,
  participantDisplayNameWriteBlockedMessage,
  selectWithOptionalDisplayNameColumns,
} from "../../src/lib/db/participant-display-name-compat.ts";
import { assessScheduleConsistency } from "../../src/lib/schedule/schedule-consistency.ts";
import { buildTournamentMatchdayDashboardModel } from "../../src/lib/schedule/tournament-matchday-dashboard.ts";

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

test("missing display_name columns are detected and fall back without empty reads", async () => {
  assert.equal(
    isMissingParticipantDisplayNameColumnError({
      code: "PGRST204",
      message: "Could not find the 'display_name' column of 'applications' in the schema cache",
    }),
    true,
  );
  assert.equal(
    isMissingParticipantDisplayNameColumnError({
      code: "42501",
      message: "permission denied",
    }),
    false,
  );
  assert.equal(
    participantDisplayNameWriteBlockedMessage({
      code: "42703",
      message: 'column "display_name" does not exist',
    }),
    PARTICIPANT_DISPLAY_NAME_MIGRATION_HINT,
  );

  let calls = 0;
  const result = await selectWithOptionalDisplayNameColumns({
    label: "Bewerbungs-Teilnehmer",
    withDisplayName: async () => {
      calls += 1;
      return {
        data: null,
        error: {
          code: "PGRST204",
          message: "Could not find the 'display_name' column of 'applications' in the schema cache",
        },
      };
    },
    withoutDisplayName: async () => {
      calls += 1;
      return {
        data: [{ id: "a1", club_name: "SV Test", team_name: "U15" }],
        error: null,
      };
    },
  });
  assert.equal(calls, 2);
  assert.equal(result.displayNameSupported, false);
  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0]?.id, "a1");

  await assert.rejects(
    () =>
      selectWithOptionalDisplayNameColumns({
        label: "Bewerbungs-Teilnehmer",
        withDisplayName: async () => ({
          data: null,
          error: { code: "42501", message: "permission denied for table applications" },
        }),
        withoutDisplayName: async () => ({ data: [], error: null }),
      }),
    /Bewerbungs-Teilnehmer konnten nicht geladen werden/,
  );
});

test("schedule consistency does not invent inactive-team orphans when roster is empty", () => {
  const summary = assessScheduleConsistency({
    participants: [],
    matches: [
      {
        id: "m1",
        tournamentId: "t1",
        groupId: "g1",
        fieldId: "f1",
        homeApplicationId: "a1",
        awayApplicationId: "a2",
        homeExternalTeamId: null,
        awayExternalTeamId: null,
        homeScore: null,
        awayScore: null,
        status: "scheduled",
        phase: "group",
        round: null,
        sortOrder: 1,
        scheduledAt: null,
      },
    ],
    competitionFormat: "champions-league",
    leagueMatchesPerTeam: 4,
  });
  assert.equal(summary.orphanMatchIds.length, 0);
  assert.equal(
    summary.warnings.some((warning) => warning.includes("nicht mehr aktive Teams")),
    false,
  );
  assert.equal(
    summary.warnings.some((warning) => warning.includes("unvollständig geladen")),
    true,
  );
});

test("CL matchday progress uses stored league fixtures instead of full RR", () => {
  const model = buildTournamentMatchdayDashboardModel({
    tournamentId: "t-cl",
    effective: "group_stage",
    competitionFormat: "champions-league",
    groups: [{ id: "g1" }],
    memberIdsByGroupId: {
      g1: Array.from({ length: 11 }, (_, index) => `t${index + 1}`),
    },
    matches: Array.from({ length: 22 }, (_, index) => ({
      id: `m${index + 1}`,
      tournamentId: "t-cl",
      groupId: "g1",
      fieldId: "f1",
      homeApplicationId: `t${(index % 11) + 1}`,
      awayApplicationId: `t${((index + 1) % 11) + 1}`,
      homeExternalTeamId: null,
      awayExternalTeamId: null,
      homeScore: null,
      awayScore: null,
      status: "scheduled",
      phase: "group",
      round: null,
      sortOrder: index + 1,
      scheduledAt: null,
    })),
    permissions: {
      canScheduleManage: true,
      canResultsManage: true,
      canTournamentsManage: true,
    },
  });
  assert.equal(model.progress.groupProgress.expected, 22);
  assert.equal(model.progress.groupProgressLabel.includes("22"), true);
  assert.equal(model.progress.groupProgress.expected === 55, false);
});
