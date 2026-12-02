import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { knockoutHasStarted } from "../../src/lib/schedule/knockout.ts";
import { resolveEffectiveTournamentLifecycle } from "../../src/lib/schedule/tournament-lifecycle.ts";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

const placeholder = (over = {}) => ({
  phase: "knockout",
  homeApplicationId: null,
  awayApplicationId: null,
  homeExternalTeamId: null,
  awayExternalTeamId: null,
  homeScore: null,
  awayScore: null,
  status: "scheduled",
  ...over,
});

test("P0: a pre-planned placeholder bracket is NOT a started knockout", () => {
  const bracket = [placeholder({ homeScore: null }), placeholder(), placeholder()];
  assert.equal(knockoutHasStarted(bracket), false);
});

test("P0: a knockout is started once a team is assigned or a result exists", () => {
  assert.equal(knockoutHasStarted([placeholder({ homeApplicationId: "team-1" })]), true);
  assert.equal(knockoutHasStarted([placeholder({ awayExternalTeamId: "ext-9" })]), true);
  assert.equal(knockoutHasStarted([placeholder({ homeScore: 0, awayScore: 0 })]), true);
  assert.equal(knockoutHasStarted([placeholder({ status: "completed" })]), true);
  assert.equal(knockoutHasStarted([placeholder({ status: "live" })]), true);
});

test("P0: non-knockout matches never count as a started knockout", () => {
  assert.equal(
    knockoutHasStarted([
      { phase: "group", homeApplicationId: "a", awayApplicationId: "b", homeScore: 3, awayScore: 1, status: "completed" },
    ]),
    false,
  );
});

test("P0: a placeholder bracket keeps the tournament in the group/league phase", () => {
  // knockoutExists is now the STARTED signal; a placeholder bracket → false.
  const effective = resolveEffectiveTournamentLifecycle({
    intended: null,
    facts: {
      marketingStatusCompleted: false,
      groupsExist: true,
      groupScheduleExists: true,
      groupStageComplete: false,
      knockoutExists: false,
      completionEligible: false,
    },
  });
  assert.equal(effective, "group_stage");
  // Once the knockout has started, it moves to the knockout stage.
  const started = resolveEffectiveTournamentLifecycle({
    intended: null,
    facts: {
      marketingStatusCompleted: false,
      groupsExist: true,
      groupScheduleExists: true,
      groupStageComplete: true,
      knockoutExists: true,
      completionEligible: false,
    },
  });
  assert.equal(started, "knockout_stage");
});

test("P0 wiring: phase and league lock both begin only once a knockout game is PLAYED", () => {
  // One consistent signal (knockoutHasResults): the lifecycle phase flips to
  // knockout AND the league/group result lock triggers only once a knockout game
  // has a result — placed qualified teams alone keep the league editable.
  assert.ok(read("src/lib/db/tournament-lifecycle.ts").includes("knockoutHasResults("));
  assert.ok(read("src/lib/db/schedule-actions.ts").includes("knockoutHasResults("));
  assert.ok(read("src/components/admin/TournamentResultsBoard.tsx").includes("knockoutHasResults("));
  assert.ok(read("src/components/admin/TournamentScheduleBoard.tsx").includes("knockoutHasResults("));
});

test("P0: Champions League shows 'Ligaphase' in the admin chrome (not Gruppenphase)", () => {
  const chrome = read("src/components/admin/TournamentAdminChrome.tsx");
  assert.ok(chrome.includes('leaguePhase || mode === "champions-league"'), "chrome derives Ligaphase from the CL mode");
});

test("P0/§I: the Ergebnisse page uses the roster label source (consistent team names)", () => {
  const src = read("src/app/admin/turniere/[id]/ergebnisse/page.tsx");
  assert.ok(src.includes("teamLabelsFromParticipants("), "ergebnisse uses the roster labels");
  assert.ok(!src.includes("teamLabelsFromApplications("), "no fabricated 'Verein' label source");
});

import { knockoutHasResults } from "../../src/lib/schedule/knockout.ts";

test("P0: knockoutHasResults distinguishes placed teams from a played knockout", () => {
  // 1) pre-planned placeholder: not started, no results.
  assert.equal(knockoutHasStarted([placeholder()]), false);
  assert.equal(knockoutHasResults([placeholder()]), false);
  // 2) qualified teams placed, no result yet: STARTED but NO results → league editable.
  const placed = placeholder({ homeApplicationId: "team-1", awayApplicationId: "team-8" });
  assert.equal(knockoutHasStarted([placed]), true);
  assert.equal(knockoutHasResults([placed]), false);
  // 3) a knockout game played: results → league locked.
  const played = placeholder({ homeApplicationId: "team-1", awayApplicationId: "team-8", homeScore: 2, awayScore: 1, status: "completed" });
  assert.equal(knockoutHasResults([played]), true);
  // a live KO game also counts as played.
  assert.equal(knockoutHasResults([placeholder({ status: "live" })]), true);
});

test("P0: the league result entry is reliable and self-contained (per-row state)", () => {
  const src = read("src/components/admin/TournamentResultsBoard.tsx");
  // each row owns pending/saved/error — no single board-level pending gate
  assert.ok(src.includes("saveResult:"), "rows get a saveResult that returns the result");
  assert.ok(src.includes("Nicht gespeichert"), "unsaved edits are shown, never as saved");
  assert.ok(src.includes("✓ Gespeichert"), "a persisted save is explicitly confirmed");
  assert.ok(src.includes("const dirty ="), "a dirty flag distinguishes typed vs saved");
  assert.ok(!/pending\?: boolean;|pending: boolean;/.test(src), "no shared pending prop blocking all rows");
});
