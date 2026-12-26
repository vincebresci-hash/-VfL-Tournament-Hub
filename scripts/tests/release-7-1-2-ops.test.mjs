/**
 * Release 7.1.2 tournament operations — Module F + emergency planners.
 * Isolated; no productive DB writes.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { planGroupsKnockoutQualifierFill } from "../../src/lib/schedule/groups-knockout-fill.ts";
import { planKnockoutAdvancement } from "../../src/lib/schedule/knockout-advance.ts";
import {
  findFreeWindows,
  previewMoveMatch,
  previewPartialOptimize,
  previewSwapFields,
  previewTeamSubstitution,
} from "../../src/lib/schedule/emergency.ts";
import { isScheduleOptimizerPreviewEnabled } from "../../src/lib/admin/optimizer-preview-gate.ts";
import {
  isEmergencyScheduleWritesEnabled,
  isModuleFWritesEnabled,
} from "../../src/lib/admin/ops-write-gates.ts";

const root = process.cwd();
const START = "2027-01-03T08:00:00.000Z";

function koMatch(partial) {
  return {
    tournamentId: "t1",
    groupId: null,
    fieldId: "f1",
    homeApplicationId: null,
    awayApplicationId: null,
    homeExternalTeamId: null,
    awayExternalTeamId: null,
    scheduledAt: START,
    durationMinutes: 10,
    homeScore: null,
    awayScore: null,
    status: "scheduled",
    phase: "knockout",
    sortOrder: 0,
    round: "semifinal",
    nextMatchId: null,
    nextMatchSlot: null,
    loserNextMatchId: null,
    loserNextMatchSlot: null,
    decidedBy: "regular",
    homePenalties: null,
    awayPenalties: null,
    pausedAt: null,
    manualOverride: false,
    ...partial,
  };
}

test("optimizer preview stays gated off by default", () => {
  assert.equal(isScheduleOptimizerPreviewEnabled({}), false);
  assert.equal(isScheduleOptimizerPreviewEnabled({ VFL_SCHEDULE_OPTIMIZER_PREVIEW: "1" }), true);
  const action = readFileSync(join(root, "src/lib/db/schedule-optimize-actions.ts"), "utf8");
  const board = readFileSync(join(root, "src/components/admin/TournamentScheduleBoard.tsx"), "utf8");
  assert.match(action, /isScheduleOptimizerPreviewEnabled/);
  assert.match(board, /optimizerPreviewEnabled \?/);
  assert.doesNotMatch(action, /applyScheduleOptimize/);
});

test("groups KO fill writes only empty first-round slots after groups complete", () => {
  const groups = [{ id: "gA" }, { id: "gB" }];
  const memberIdsByGroupId = { gA: ["A1", "A2", "A3"], gB: ["B1", "B2", "B3"] };
  const groupMatches = [];
  for (const [groupId, teams] of Object.entries(memberIdsByGroupId)) {
    for (let i = 0; i < teams.length; i += 1) {
      for (let j = i + 1; j < teams.length; j += 1) {
        groupMatches.push({
          id: `${groupId}-${i}-${j}`,
          groupId,
          phase: "group",
          status: "completed",
          homeApplicationId: teams[i],
          awayApplicationId: teams[j],
          homeScore: i === 0 ? 2 : 1,
          awayScore: 0,
        });
      }
    }
  }
  const knockoutMatches = [
    koMatch({ id: "sf1", round: "semifinal", sortOrder: 0 }),
    koMatch({ id: "sf2", round: "semifinal", sortOrder: 1, fieldId: "f2" }),
    koMatch({ id: "final", round: "final", sortOrder: 2, nextMatchId: null }),
  ];
  const plan = planGroupsKnockoutQualifierFill({
    groups,
    memberIdsByGroupId,
    matches: [...groupMatches, ...knockoutMatches],
    knockoutMatches,
  });
  assert.equal(plan.error, null);
  assert.ok(plan.assignments.length >= 2);
  assert.ok(plan.assignments.every((row) => row.id === "sf1" || row.id === "sf2"));
});

test("U15 Top 8 isolated reference fills only empty quarterfinal slots", () => {
  const groups = [{ id: "gA" }, { id: "gB" }, { id: "gC" }, { id: "gD" }];
  const memberIdsByGroupId = {
    gA: ["A1", "A2"],
    gB: ["B1", "B2"],
    gC: ["C1", "C2"],
    gD: ["D1", "D2"],
  };
  const groupMatches = [];
  for (const [groupId, teams] of Object.entries(memberIdsByGroupId)) {
    for (let i = 0; i < teams.length; i += 1) {
      for (let j = i + 1; j < teams.length; j += 1) {
        groupMatches.push({
          id: `${groupId}-${i}-${j}`,
          groupId,
          phase: "group",
          status: "completed",
          homeApplicationId: teams[i],
          awayApplicationId: teams[j],
          homeScore: 3 - i,
          awayScore: 0,
        });
      }
    }
  }
  const knockoutMatches = [
    koMatch({ id: "qf1", round: "quarterfinal", sortOrder: 0 }),
    koMatch({ id: "qf2", round: "quarterfinal", sortOrder: 1, fieldId: "f2" }),
    koMatch({ id: "qf3", round: "quarterfinal", sortOrder: 2 }),
    koMatch({ id: "qf4", round: "quarterfinal", sortOrder: 3, fieldId: "f2" }),
    koMatch({ id: "sf1", round: "semifinal", sortOrder: 4 }),
    koMatch({ id: "sf2", round: "semifinal", sortOrder: 5 }),
    koMatch({ id: "final", round: "final", sortOrder: 6 }),
  ];
  const plan = planGroupsKnockoutQualifierFill({
    groups,
    memberIdsByGroupId,
    matches: [...groupMatches, ...knockoutMatches],
    knockoutMatches,
  });
  assert.equal(plan.error, null);
  assert.equal(plan.skipped, null);
  assert.equal(plan.assignments.length, 8);
  assert.ok(plan.assignments.every((row) => ["qf1", "qf2", "qf3", "qf4"].includes(row.id)));
  assert.ok(knockoutMatches.every((match) => match.scheduledAt === START));
});

test("incomplete groups do not fill KO placeholders", () => {
  const plan = planGroupsKnockoutQualifierFill({
    groups: [{ id: "gA" }, { id: "gB" }],
    memberIdsByGroupId: { gA: ["A1", "A2"], gB: ["B1", "B2"] },
    matches: [
      {
        id: "open",
        groupId: "gA",
        phase: "group",
        status: "scheduled",
        homeApplicationId: "A1",
        awayApplicationId: "A2",
        homeScore: null,
        awayScore: null,
      },
    ],
    knockoutMatches: [koMatch({ id: "sf1" })],
  });
  assert.equal(plan.assignments.length, 0);
  assert.equal(plan.skipped, "groups-incomplete");
});

test("winner advancement writes only downstream open slots", () => {
  const matches = [
    koMatch({
      id: "sf1",
      homeApplicationId: "A",
      awayApplicationId: "B",
      homeScore: 2,
      awayScore: 0,
      status: "completed",
      nextMatchId: "final",
      nextMatchSlot: "home",
    }),
    koMatch({
      id: "final",
      round: "final",
      homeApplicationId: null,
      awayApplicationId: null,
    }),
  ];
  const writes = planKnockoutAdvancement(matches);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].id, "final");
  assert.equal(writes[0].home_application_id, "A");
});

test("penalty winner advances after extra-time draw", () => {
  const matches = [
    koMatch({
      id: "sf1",
      homeApplicationId: "A",
      awayApplicationId: "B",
      homeScore: 1,
      awayScore: 1,
      status: "completed",
      decidedBy: "penalties",
      homePenalties: 4,
      awayPenalties: 5,
      nextMatchId: "final",
      nextMatchSlot: "home",
    }),
    koMatch({
      id: "final",
      round: "final",
      homeApplicationId: null,
      awayApplicationId: null,
    }),
  ];
  const writes = planKnockoutAdvancement(matches);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].home_application_id, "B");
});

test("extra-time winner is the official score after the draw period", () => {
  const matches = [
    koMatch({
      id: "sf1",
      homeApplicationId: "A",
      awayApplicationId: "B",
      homeScore: 2,
      awayScore: 1,
      status: "completed",
      decidedBy: "regular",
      nextMatchId: "final",
      nextMatchSlot: "away",
    }),
    koMatch({
      id: "final",
      round: "final",
      homeApplicationId: null,
      awayApplicationId: null,
    }),
  ];
  const writes = planKnockoutAdvancement(matches);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].away_application_id, "A");
  assert.equal(writes[0].home_application_id, null);
});

test("move and swap refuse frozen matches and detect field conflicts", () => {
  const fields = [
    { id: "f1", tournamentId: "t1", name: "Feld 1", sortOrder: 0 },
    { id: "f2", tournamentId: "t1", name: "Feld 2", sortOrder: 1 },
  ];
  const matches = [
    koMatch({
      id: "m1",
      phase: "group",
      round: null,
      homeApplicationId: "A",
      awayApplicationId: "B",
      fieldId: "f1",
    }),
    koMatch({
      id: "m2",
      phase: "group",
      round: null,
      homeApplicationId: "C",
      awayApplicationId: "D",
      fieldId: "f2",
    }),
    koMatch({
      id: "live",
      phase: "group",
      round: null,
      status: "live",
      homeApplicationId: "E",
      awayApplicationId: "F",
      fieldId: "f1",
      scheduledAt: "2027-01-03T09:00:00.000Z",
    }),
  ];
  const frozenMove = previewMoveMatch({
    matches,
    fields,
    matchId: "live",
    fieldId: "f2",
    scheduledAt: START,
    nowIso: START,
    minimumRestMinutes: 0,
  });
  assert.equal(frozenMove.ok, false);

  const conflictMove = previewMoveMatch({
    matches,
    fields,
    matchId: "m1",
    fieldId: "f2",
    scheduledAt: START,
    nowIso: START,
    minimumRestMinutes: 0,
  });
  assert.equal(conflictMove.ok, false);

  const swap = previewSwapFields({
    matches,
    fields,
    matchIdA: "m1",
    matchIdB: "m2",
    nowIso: START,
    minimumRestMinutes: 0,
  });
  assert.equal(swap.ok, true);
});

test("substitution keeps times and skips completed matches", () => {
  const fields = [{ id: "f1", tournamentId: "t1", name: "Feld 1", sortOrder: 0 }];
  const matches = [
    koMatch({
      id: "open",
      phase: "group",
      round: null,
      homeApplicationId: "OLD",
      awayApplicationId: "B",
    }),
    koMatch({
      id: "done",
      phase: "group",
      round: null,
      status: "completed",
      homeApplicationId: "OLD",
      awayApplicationId: "C",
      homeScore: 1,
      awayScore: 0,
      scheduledAt: "2027-01-03T09:00:00.000Z",
    }),
  ];
  const preview = previewTeamSubstitution({
    matches,
    fields,
    fromParticipantId: "OLD",
    toApplicationId: "NEW",
    toExternalTeamId: null,
    nowIso: START,
    minimumRestMinutes: 0,
  });
  assert.equal(preview.ok, true);
  assert.equal(preview.patches.length, 1);
  assert.equal(preview.patches[0].matchId, "open");
  assert.equal(preview.patches[0].homeApplicationId, "NEW");
});

test("free windows and partial optimize stay within selected open matches", () => {
  const fields = [{ id: "f1", tournamentId: "t1", name: "Feld 1", sortOrder: 0 }];
  const matches = [
    koMatch({
      id: "m1",
      phase: "group",
      round: null,
      homeApplicationId: "A",
      awayApplicationId: "B",
      scheduledAt: START,
    }),
    koMatch({
      id: "m2",
      phase: "group",
      round: null,
      homeApplicationId: "C",
      awayApplicationId: "D",
      scheduledAt: "2027-01-03T08:20:00.000Z",
    }),
  ];
  const windows = findFreeWindows({
    matches,
    fields,
    durationMinutes: 10,
    dayStartIso: START,
    dayEndIso: "2027-01-03T10:00:00.000Z",
  });
  assert.ok(windows.length >= 1);

  const preview = previewPartialOptimize({
    format: "round-robin",
    matches,
    fields,
    selectedMatchIds: ["m2"],
    startIso: START,
    durationMinutes: 10,
    breakMinutes: 2,
    minimumRestMinutes: 0,
    nowIso: START,
  });
  assert.equal(preview.ok, true);
  assert.ok(preview.patches.every((patch) => patch.matchId === "m2"));
});

test("helper finish uses session tournament scope and post-finish control", () => {
  const helper = readFileSync(join(root, "src/lib/db/helper-live-actions.ts"), "utf8");
  const post = readFileSync(join(root, "src/lib/db/knockout-post-finish.ts"), "utf8");
  const board = readFileSync(join(root, "src/components/helper/HelperFieldBoard.tsx"), "utf8");
  const assignSql = readFileSync(join(root, "supabase/migrations/20261226220000_helper_knockout_assign.sql"), "utf8");
  assert.match(helper, /runPostFinishKnockoutControl/);
  assert.match(helper, /helper\.context\.tournamentId/);
  assert.match(helper, /helper\.admin/);
  assert.match(helper, /helperAssignKnockoutParticipantsAction/);
  assert.match(helper, /helper_assign_knockout_participants/);
  assert.match(helper, /isModuleFWritesEnabled/);
  assert.match(board, /knockoutAssignEnabled/);
  assert.doesNotMatch(helper, /fillChampionsLeagueKnockoutQualifiers\(helper\.context\.tournamentId\)/);
  assert.match(post, /\.eq\("tournament_id", input\.tournamentId\)/);
  assert.match(board, /data-helper-ko-assign/);
  assert.match(board, /helperAssignKnockoutParticipantsAction/);
  assert.match(assignSql, /helper_ctx_allows_field/);
  assert.match(assignSql, /Times, fields, duration and scores stay/);
  assert.match(assignSql, /GRANT EXECUTE ON FUNCTION public.helper_assign_knockout_participants/);
  assert.doesNotMatch(assignSql, /scheduled_at =/);
  assert.doesNotMatch(assignSql, /field_id =/);
  const emergency = readFileSync(join(root, "src/lib/db/emergency-schedule-actions.ts"), "utf8");
  assert.match(emergency, /requireScheduleManage/);
  assert.match(emergency, /confirm !== true/);
  assert.doesNotMatch(emergency, /helper/);
});

test("module F and emergency writes stay gated off by default", () => {
  assert.equal(isModuleFWritesEnabled({}), false);
  assert.equal(isEmergencyScheduleWritesEnabled({}), false);
  assert.equal(isModuleFWritesEnabled({ VFL_MODULE_F_WRITES: "1" }), true);
  assert.equal(isEmergencyScheduleWritesEnabled({ VFL_EMERGENCY_SCHEDULE_WRITES: "1" }), true);
});

test("P0 writes persist through atomic RPCs with row_version and same-transaction membership", () => {
  const emergency = readFileSync(join(root, "src/lib/db/emergency-schedule-actions.ts"), "utf8");
  const post = readFileSync(join(root, "src/lib/db/knockout-post-finish.ts"), "utf8");
  const fill = readFileSync(join(root, "src/lib/db/knockout-qualifier-fill.ts"), "utf8");
  const migration = readFileSync(join(root, "supabase/migrations/20261226190000_release_7_1_2_atomic_ops.sql"), "utf8");
  assert.match(emergency, /applyEmergencySchedulePatches/);
  assert.match(emergency, /expected_row_version/);
  assert.match(emergency, /membership/);
  assert.doesNotMatch(emergency, /Die Änderung konnte nicht vollständig gespeichert werden/);
  assert.match(post, /applyKnockoutControlWrites/);
  assert.match(fill, /applyKnockoutControlWrites/);
  assert.match(migration, /FOR UPDATE/);
  assert.match(migration, /Row version conflict/);
  assert.match(migration, /tournament_group_members/);
});
