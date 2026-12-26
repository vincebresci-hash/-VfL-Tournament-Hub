/**
 * Release 7.1.2 Module C — schedule optimizer preview tests.
 * Isolated; no DB writes; no paid AI.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { optimizeSchedule } from "../../src/lib/schedule/optimize/engine.ts";
import { collectHardReasons } from "../../src/lib/schedule/optimize/constraints.ts";

const root = process.cwd();
const START = "2027-01-03T08:00:00.000Z";

function field(id, name, sortOrder) {
  return { id, name, sortOrder };
}

function match(partial) {
  return {
    groupId: "g1",
    fieldId: "f1",
    scheduledAt: START,
    durationMinutes: 10,
    status: "scheduled",
    phase: "group",
    round: null,
    sortOrder: 0,
    pausedAt: null,
    manualOverride: false,
    ...partial,
  };
}

function baseInput(overrides = {}) {
  return {
    format: "round-robin",
    fields: [field("f1", "Feld 1", 0), field("f2", "Feld 2", 1)],
    settings: {
      startIso: START,
      durationMinutes: 10,
      breakMinutes: 2,
      minimumRestMinutes: 10,
      maxMs: 1500,
      maxIterations: 4000,
    },
    nowIso: START,
    dual3v3: false,
    matches: [],
    ...overrides,
  };
}

function rrMatches() {
  const pairings = [
    ["A", "B"],
    ["C", "D"],
    ["A", "C"],
    ["B", "D"],
    ["A", "D"],
    ["B", "C"],
  ];
  return pairings.map((pair, index) =>
    match({
      id: `rr-${index + 1}`,
      homeId: pair[0],
      awayId: pair[1],
      fieldId: index % 2 === 0 ? "f1" : "f2",
      scheduledAt: new Date(Date.parse(START) + Math.floor(index / 2) * 24 * 60_000).toISOString(),
      sortOrder: index,
    }),
  );
}

test("round-robin preview is solvable and hard-feasible", () => {
  const input = baseInput({ matches: rrMatches(), expectedMatchCount: 6 });
  const preview = optimizeSchedule(input);
  assert.equal(preview.solvable, true);
  for (const variant of preview.variants) {
    assert.equal(variant.solvable, true, variant.id);
    const next = input.matches.map((row) => {
      const assigned = variant.assignments.find((item) => item.matchId === row.id);
      return { ...row, ...assigned, id: row.id };
    });
    assert.equal(collectHardReasons(input, next).length, 0, variant.id);
    assert.equal(variant.assignments.length, 6);
  }
});

test("groups+KO keeps knockout after group phase", () => {
  const matches = [
    match({ id: "g-ab", homeId: "A", awayId: "B", fieldId: "f1", scheduledAt: START, sortOrder: 0 }),
    match({
      id: "g-cd",
      homeId: "C",
      awayId: "D",
      fieldId: "f2",
      scheduledAt: START,
      sortOrder: 1,
    }),
    match({
      id: "sf",
      groupId: null,
      homeId: "A",
      awayId: "C",
      fieldId: "f1",
      scheduledAt: new Date(Date.parse(START) + 24 * 60_000).toISOString(),
      phase: "knockout",
      round: "semifinal",
      sortOrder: 2,
    }),
    match({
      id: "final",
      groupId: null,
      homeId: "A",
      awayId: "C",
      fieldId: "f1",
      scheduledAt: new Date(Date.parse(START) + 48 * 60_000).toISOString(),
      phase: "knockout",
      round: "final",
      sortOrder: 3,
    }),
  ];
  const input = baseInput({
    format: "groups-knockout",
    matches,
    expectedMatchCount: 4,
  });
  const preview = optimizeSchedule(input);
  const fairness = preview.variants.find((variant) => variant.id === "fairness");
  assert.equal(fairness.solvable, true);
  const byId = Object.fromEntries(fairness.assignments.map((row) => [row.matchId, row]));
  assert.ok(Date.parse(byId.sf.scheduledAt) >= Date.parse(byId["g-ab"].scheduledAt) + 10 * 60_000);
  assert.ok(Date.parse(byId.final.scheduledAt) >= Date.parse(byId.sf.scheduledAt) + 10 * 60_000);
});

test("champions-league does not invent pairings and keeps KO after league", () => {
  const matches = [
    match({ id: "l1", homeId: "A", awayId: "B", fieldId: "f1", scheduledAt: START, sortOrder: 0 }),
    match({
      id: "l2",
      homeId: "C",
      awayId: "D",
      fieldId: "f2",
      scheduledAt: START,
      sortOrder: 1,
    }),
    match({
      id: "ko1",
      groupId: null,
      homeId: "A",
      awayId: "C",
      fieldId: "f1",
      phase: "knockout",
      round: "semifinal",
      scheduledAt: new Date(Date.parse(START) + 30 * 60_000).toISOString(),
      sortOrder: 2,
    }),
  ];
  const input = baseInput({
    format: "champions-league",
    matches,
    expectedLeagueMatchCount: 2,
    expectedMatchCount: 3,
  });
  const preview = optimizeSchedule(input);
  const variant = preview.variants.find((row) => row.solvable);
  assert.ok(variant);
  const league = variant.assignments.filter((row) => row.matchId.startsWith("l"));
  assert.deepEqual(
    league.map((row) => `${row.homeId}-${row.awayId}`).sort(),
    ["A-B", "C-D"],
  );
  const ko = variant.assignments.find((row) => row.matchId === "ko1");
  const lastLeague = Math.max(...league.map((row) => Date.parse(row.scheduledAt) + 10 * 60_000));
  assert.ok(Date.parse(ko.scheduledAt) >= lastLeague);
});

test("bambini dual 3v3 parallel encounter is not a same-team conflict", () => {
  const kickoff = START;
  const matches = [
    match({
      id: "b1",
      homeId: "A",
      awayId: "B",
      fieldId: "f1",
      scheduledAt: kickoff,
      sortOrder: 0,
    }),
    match({
      id: "b2",
      homeId: "A",
      awayId: "B",
      fieldId: "f2",
      scheduledAt: kickoff,
      sortOrder: 1,
    }),
    match({
      id: "b3",
      homeId: "C",
      awayId: "D",
      fieldId: "f1",
      scheduledAt: new Date(Date.parse(START) + 24 * 60_000).toISOString(),
      sortOrder: 2,
    }),
    match({
      id: "b4",
      homeId: "C",
      awayId: "D",
      fieldId: "f2",
      scheduledAt: new Date(Date.parse(START) + 24 * 60_000).toISOString(),
      sortOrder: 3,
    }),
  ];
  const input = baseInput({
    format: "bambini",
    dual3v3: true,
    matches,
    expectedMatchCount: 4,
    settings: {
      startIso: START,
      durationMinutes: 10,
      breakMinutes: 2,
      minimumRestMinutes: 10,
      maxMs: 1500,
      maxIterations: 4000,
    },
  });
  assert.equal(collectHardReasons(input, matches).length, 0);
  const preview = optimizeSchedule(input);
  assert.equal(preview.solvable, true);
  const fairness = preview.variants.find((variant) => variant.id === "fairness");
  const a = fairness.assignments.find((row) => row.matchId === "b1");
  const b = fairness.assignments.find((row) => row.matchId === "b2");
  assert.equal(a.scheduledAt, b.scheduledAt);
  assert.notEqual(a.fieldId, b.fieldId);
});

test("impossible rest on one field is reported, never relaxed", () => {
  const matches = [
    match({ id: "m1", homeId: "A", awayId: "B", fieldId: "f1", scheduledAt: START, durationMinutes: 10 }),
    match({
      id: "m2",
      homeId: "A",
      awayId: "C",
      fieldId: "f1",
      scheduledAt: new Date(Date.parse(START) + 10 * 60_000).toISOString(),
      durationMinutes: 10,
      sortOrder: 1,
    }),
  ];
  const input = baseInput({
    fields: [field("f1", "Feld 1", 0)],
    matches,
    settings: {
      startIso: START,
      durationMinutes: 10,
      breakMinutes: 0,
      minimumRestMinutes: 180,
      maxMs: 400,
      maxIterations: 200,
    },
  });
  const preview = optimizeSchedule(input);
  // Two matches of the same team can still be sequenced if the day is long enough.
  // Force impossibility: freeze both matches in a violating window.
  const frozen = matches.map((row) => ({ ...row, manualOverride: true }));
  const frozenInput = { ...input, matches: frozen };
  const blocked = optimizeSchedule(frozenInput);
  assert.equal(blocked.solvable, false);
  assert.ok(blocked.unsolvableReasons.length > 0);
  assert.ok(
    blocked.unsolvableReasons.some((reason) => /Mindestpause|keine zulässige/i.test(reason)),
  );
  void preview;
});

test("live and manually fixed matches stay frozen", () => {
  const matches = rrMatches();
  matches[0] = { ...matches[0], status: "live", fieldId: "f1", scheduledAt: START };
  matches[1] = { ...matches[1], manualOverride: true };
  const input = baseInput({ matches, expectedMatchCount: 6 });
  const preview = optimizeSchedule(input);
  assert.ok(preview.frozenMatchIds.includes("rr-1"));
  assert.ok(preview.frozenMatchIds.includes("rr-2"));
  for (const variant of preview.variants.filter((row) => row.solvable)) {
    const live = variant.assignments.find((row) => row.matchId === "rr-1");
    const fixed = variant.assignments.find((row) => row.matchId === "rr-2");
    assert.equal(live.scheduledAt, START);
    assert.equal(live.fieldId, "f1");
    assert.equal(fixed.fieldId, matches[1].fieldId);
    assert.equal(fixed.scheduledAt, matches[1].scheduledAt);
  }
});

test("variants use different objectives when a feasible original exists", () => {
  const packed = rrMatches();
  const stretched = packed.map((row, index) => ({
    ...row,
    fieldId: "f1",
    scheduledAt: new Date(Date.parse(START) + index * 24 * 60_000).toISOString(),
  }));
  const feasible = optimizeSchedule(baseInput({ matches: packed, expectedMatchCount: 6 }));
  const minimalKeep = feasible.variants.find((variant) => variant.id === "minimal");
  assert.equal(minimalKeep.solvable, true);
  assert.equal(minimalKeep.metrics.changeCount, 0);

  const preview = optimizeSchedule(baseInput({ matches: stretched, expectedMatchCount: 6 }));
  const fairness = preview.variants.find((variant) => variant.id === "fairness");
  const compact = preview.variants.find((variant) => variant.id === "compact");
  const minimal = preview.variants.find((variant) => variant.id === "minimal");
  assert.equal(minimal.solvable, true);
  assert.equal(minimal.metrics.changeCount, 0);
  assert.ok(fairness.solvable && compact.solvable);
  const compactEnd = Date.parse(compact.metrics.endIso);
  const stretchedEnd = Date.parse(stretched[stretched.length - 1].scheduledAt) + 10 * 60_000;
  assert.ok(compactEnd < stretchedEnd);
  assert.ok(Date.parse(fairness.metrics.endIso) >= compactEnd);
  assert.ok(
    fairness.metrics.meanRestMinutes !== compact.metrics.meanRestMinutes ||
      fairness.metrics.endIso !== compact.metrics.endIso,
  );
  assert.notEqual(minimal.metrics.changeCount, compact.metrics.changeCount);
});

test("sixty-team groups stay within runtime budget", () => {
  const fields = Array.from({ length: 8 }, (_, index) => field(`f${index + 1}`, `Feld ${index + 1}`, index));
  const matches = [];
  let sort = 0;
  for (let group = 0; group < 15; group += 1) {
    const teams = [0, 1, 2, 3].map((n) => `G${group}T${n}`);
    const pairings = [
      [0, 1],
      [2, 3],
      [0, 2],
      [1, 3],
      [0, 3],
      [1, 2],
    ];
    pairings.forEach((pair, index) => {
      matches.push(
        match({
          id: `g${group}-${index}`,
          groupId: `grp-${group}`,
          homeId: teams[pair[0]],
          awayId: teams[pair[1]],
          fieldId: fields[sort % fields.length].id,
          scheduledAt: new Date(Date.parse(START) + Math.floor(sort / fields.length) * 12 * 60_000).toISOString(),
          sortOrder: sort,
        }),
      );
      sort += 1;
    });
  }
  const input = baseInput({
    format: "groups-knockout",
    fields,
    matches,
    expectedMatchCount: matches.length,
    settings: {
      startIso: START,
      durationMinutes: 10,
      breakMinutes: 2,
      minimumRestMinutes: 10,
      maxMs: 250,
      maxIterations: 5000,
    },
  });
  const started = Date.now();
  const preview = optimizeSchedule(input);
  assert.ok(Date.now() - started < 4000);
  assert.equal(preview.variants.length, 3);
  assert.ok(preview.iterations <= 5000);
});

test("one field and three fields both produce feasible previews", () => {
  const matches = rrMatches().map((row) => ({ ...row, fieldId: "f1" }));
  const one = optimizeSchedule(
    baseInput({
      fields: [field("f1", "Feld 1", 0)],
      matches,
      expectedMatchCount: 6,
    }),
  );
  const three = optimizeSchedule(
    baseInput({
      fields: [field("f1", "Feld 1", 0), field("f2", "Feld 2", 1), field("f3", "Feld 3", 2)],
      matches,
      expectedMatchCount: 6,
    }),
  );
  assert.equal(one.solvable, true);
  assert.equal(three.solvable, true);
  const oneCompact = one.variants.find((variant) => variant.id === "compact");
  const threeCompact = three.variants.find((variant) => variant.id === "compact");
  assert.ok(Date.parse(threeCompact.metrics.endIso) <= Date.parse(oneCompact.metrics.endIso));
});

test("preview action and UI stay preview-only and admin-themed", () => {
  const action = readFileSync(join(root, "src/lib/db/schedule-optimize-actions.ts"), "utf8");
  const panel = readFileSync(join(root, "src/components/admin/ScheduleOptimizePanel.tsx"), "utf8");
  const board = readFileSync(join(root, "src/components/admin/TournamentScheduleBoard.tsx"), "utf8");
  const css = readFileSync(join(root, "src/app/globals.css"), "utf8");
  assert.match(action, /previewScheduleOptimizeAction/);
  assert.doesNotMatch(action, /\.update\(|\.insert\(|\.upsert\(|\.delete\(/);
  assert.match(panel, /Spielplan optimieren/);
  assert.match(panel, /Nur Vorschau/);
  assert.match(board, /ScheduleOptimizePanel/);
  assert.match(board, /optimizerPreviewEnabled/);
  const start = css.indexOf("[data-optimize-panel=\"true\"]");
  const end = css.indexOf("[data-admin-theme=\"dark\"] [data-optimize-panel=\"true\"]");
  const block = css.slice(start, css.indexOf("}", end) + 1);
  assert.match(css, /\[data-optimize-panel="true"\]/);
  assert.match(css, /\[data-admin-theme="dark"\] \[data-optimize-panel="true"\]/);
  assert.doesNotMatch(block, /prefers-color-scheme/);
});
