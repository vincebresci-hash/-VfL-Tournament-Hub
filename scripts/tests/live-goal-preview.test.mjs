import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  appendPreviewGoal,
  previewScore,
  previewGoalSponsor,
  previewTickerVisibility,
} from "../../src/lib/live/goal-preview-model.ts";

test("default goal sponsor follows the current main sponsor, including absence", () => {
  assert.equal(previewGoalSponsor("main", ["other"], 0, "ksk"), "ksk");
  assert.equal(previewGoalSponsor("main", ["other"], 3, "attinger"), "attinger");
  assert.equal(previewGoalSponsor("main", ["other"], 4, null), null);
});

test("explicit fixed, rotation and no-sponsor modes override the main sponsor", () => {
  assert.equal(previewGoalSponsor("fixed", ["jako"], 0, "ksk"), "jako");
  assert.equal(previewGoalSponsor("rotate", ["ksk", "attinger"], 1, "jako"), "attinger");
  assert.equal(previewGoalSponsor("none", ["ksk"], 0, "ksk"), null);
});

test("helper controls only suppress field presentation and cannot override admin restrictions", () => {
  assert.deepEqual(previewTickerVisibility(true, true, false), { available: true, active: false, animation: false, history: false });
  assert.deepEqual(previewTickerVisibility(false, true, true), { available: true, active: true, animation: false, history: true });
  assert.deepEqual(previewTickerVisibility(false, false, true), { available: false, active: false, animation: false, history: false });
  assert.deepEqual(previewTickerVisibility(true, true, true), { available: true, active: true, animation: true, history: true });
});

test("toggle presentation without changing the existing score/history", () => {
  const first = appendPreviewGoal([], "home", 12, "ksk", 1);
  const hidden = previewTickerVisibility(true, true, false);
  assert.equal(hidden.animation, false);
  const after = appendPreviewGoal(first, "away", 22, "attinger", 2);
  assert.deepEqual(previewScore(after), { home: 1, away: 1 });
  assert.deepEqual(after.map((g) => g.sponsorId), ["ksk", "attinger"]);
  assert.deepEqual(previewScore(after.slice(0, -1)), { home: 1, away: 0 });
});

test("live and preview share the goal banner; entrance never fades sponsor or score", () => {
  const source = (name) => readFileSync(new URL("../../src/components/live/" + name, import.meta.url), "utf8");
  const ticker = source("GoalTickerContent.tsx");
  const preview = source("GoalSponsorPreview.tsx");
  const banner = source("GoalTickerBanner.tsx");
  const animation = source("GoalTickerBanner.module.css");
  assert.match(ticker, /<GoalTickerBanner\b/);
  assert.match(preview, /<GoalTickerBanner\b/);
  assert.match(banner, /data-goal-animation=/);
  assert.match(banner, /data-preview-goal-banner=/);
  assert.doesNotMatch(banner, /animate-pulse|opacity-/);
  assert.doesNotMatch(animation, /opacity\s*:/);
  assert.match(animation, /prefers-reduced-motion:\s*reduce/);
});
