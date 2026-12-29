/**
 * Release 7.1.1 Hotfix — Bambini draft → preview → apply wiring.
 * Pure/source checks (no DB). Complements scoring-guard coverage.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  draftPreviewBypassesSavedMode,
  scheduleEditingEnabled,
  scheduleClearEnabled,
} from "../../src/lib/schedule/league-admin-preview.ts";
import { decidePersistenceGuard } from "../../src/lib/schedule/competition-format-guard.ts";

test("Bambini draft may preview before the mode is saved", () => {
  assert.equal(draftPreviewBypassesSavedMode("bambini"), true);
  assert.equal(draftPreviewBypassesSavedMode("champions-league"), true);
  assert.equal(draftPreviewBypassesSavedMode("groups-knockout"), false);
  assert.equal(draftPreviewBypassesSavedMode("round-robin"), false);
});

test("Bambini classic generate only after takeover", () => {
  assert.equal(scheduleEditingEnabled("bambini", "groups-knockout"), false);
  assert.equal(scheduleEditingEnabled("bambini", "bambini"), true);
  assert.equal(scheduleClearEnabled("bambini", "bambini"), true);
  assert.equal(scheduleClearEnabled("bambini", "groups-knockout"), false);
});

test("persistence guard accepts Bambini draft over classic stored format", () => {
  const groupId = "11111111-1111-4111-8111-111111111111";
  const decision = decidePersistenceGuard({
    previewMode: "groups-knockout",
    groupKeys: [groupId],
    formatRead: { status: "ok", competitionFormat: "groups-knockout" },
    groupCount: 1,
    knownGroupIds: [groupId],
    persistCompetitionFormat: "bambini",
  });
  assert.equal(decision.allowDelete, true);
});

test("persistence guard blocks Bambini overwrite of Champions League", () => {
  const groupId = "11111111-1111-4111-8111-111111111111";
  const decision = decidePersistenceGuard({
    previewMode: "round-robin",
    groupKeys: [groupId],
    formatRead: { status: "ok", competitionFormat: "champions-league" },
    groupCount: 1,
    knownGroupIds: [groupId],
    persistCompetitionFormat: "bambini",
  });
  assert.equal(decision.allowDelete, false);
  assert.equal(decision.code, "BAMBINI_DRAFT_BLOCKED_BY_CHAMPIONS_LEAGUE");
});

test("schedule board wires Bambini preview/apply without saveCompetitionConfigurationAction", () => {
  const board = readFileSync(
    new URL("../../src/components/admin/TournamentScheduleBoard.tsx", import.meta.url),
    "utf8",
  );
  const persist = readFileSync(
    new URL("../../src/lib/db/plan-schedule-persist.ts", import.meta.url),
    "utf8",
  );
  assert.match(board, /draftPreviewBypassesSavedMode/);
  assert.match(board, /persistCompetitionFormat:\s*"bambini"/);
  assert.match(board, /draftCompetitionFormat:\s*"bambini"/);
  assert.match(board, /Bambini \/ Kinderfestival ist ein eigenständiger Modus/);
  assert.doesNotMatch(board, /saveCompetitionConfigurationAction/);
  assert.match(persist, /competition_format:\s*"bambini"/);
  assert.match(persist, /\.eq\("phase",\s*"knockout"\)/);
});

// Regression: Bambini without a final may finish only once actual fixtures settle.
import { isTournamentCompletionEligible, resolveTournamentCompletionMode } from "../../src/lib/schedule/tournament-lifecycle.ts";
test("Bambini completion follows stored mode and settled scoreless fixtures", () => {
  const mode = resolveTournamentCompletionMode({ competitionFormat: "bambini", groupCount: 2, ageGroup: "U7" });
  const done = { phase: "group", status: "completed", homeScore: null, awayScore: null };
  assert.equal(mode, "bambini-no-scoring");
  assert.equal(isTournamentCompletionEligible(Array(30).fill(done), mode), true);
  for (const status of ["scheduled", "live", "paused", "awaiting_decision"]) {
    assert.equal(isTournamentCompletionEligible([done, { phase: "group", status }], mode), false);
  }
  assert.equal(isTournamentCompletionEligible([], mode), false);
  assert.equal(isTournamentCompletionEligible([{ phase: "group", status: "cancelled" }], mode), false);
  assert.equal(isTournamentCompletionEligible([done, { phase: "group", status: "cancelled" }], mode), true);
  assert.equal(isTournamentCompletionEligible([done, { phase: "knockout", status: "completed" }], mode), false);
  const cl = resolveTournamentCompletionMode({ competitionFormat: "champions-league", groupCount: 1, playFormat: "Bambini" });
  assert.equal(cl, "champions-league");
  assert.equal(isTournamentCompletionEligible([done, done], cl), false);
  assert.equal(isTournamentCompletionEligible([{phase:"knockout", round:"final", status:"completed", homeApplicationId:"a", awayApplicationId:"b", homeScore:1, awayScore:0, decidedBy:"regular"}], cl), true);
});
