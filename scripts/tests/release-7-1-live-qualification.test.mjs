import test from "node:test";
import assert from "node:assert/strict";
import {
  buildLiveQualificationModel,
  liveRowQualification,
} from "../../src/lib/live/live-qualification.ts";
import { chronologicalBracketRounds } from "../../src/lib/schedule/knockout-bracket-view.ts";

test("CL qualification uses dynamic cutoff Top4/8/16", () => {
  for (const cutoff of [4, 8, 16]) {
    const model = buildLiveQualificationModel({
      mode: "champions-league",
      cutoff,
      standingsPlayed: Array.from({ length: 18 }, () => ({ played: 1 })),
      phaseComplete: false,
    });
    assert.equal(model.tableTitle, "Gesamttabelle – Ligaphase");
    assert.equal(model.phase, "provisional");
    assert.equal(liveRowQualification({ rank: cutoff, model }), "provisional");
    assert.equal(liveRowQualification({ rank: cutoff + 1, model }), "none");
  }
});

test("planned phase marks nobody; official marks qualified", () => {
  const planned = buildLiveQualificationModel({
    mode: "champions-league",
    cutoff: 8,
    standingsPlayed: Array.from({ length: 18 }, () => ({ played: 0 })),
    phaseComplete: false,
  });
  assert.equal(planned.phase, "planned");
  assert.equal(liveRowQualification({ rank: 1, model: planned }), "none");

  const official = buildLiveQualificationModel({
    mode: "champions-league",
    cutoff: 8,
    standingsPlayed: Array.from({ length: 18 }, () => ({ played: 4 })),
    phaseComplete: true,
  });
  assert.equal(official.phase, "official");
  assert.equal(liveRowQualification({ rank: 8, model: official }), "qualified");
});

test("classic groups use dynamic top-N without Top3 hardcode", () => {
  const model = buildLiveQualificationModel({
    mode: "classic-groups",
    cutoff: 2,
    standingsPlayed: [{ played: 2 }, { played: 2 }, { played: 1 }],
    phaseComplete: false,
  });
  assert.equal(model.phase, "provisional");
  assert.equal(liveRowQualification({ rank: 2, model }), "provisional");
  assert.equal(liveRowQualification({ rank: 3, model }), "none");
});

test("list order places third-place before final when kickoffs equal", () => {
  const rounds = chronologicalBracketRounds([
    {
      round: "final",
      label: "Finale",
      matches: [{ id: "f", kickoff: null, sortOrder: 2 }],
    },
    {
      round: "third-place",
      label: "Platz 3",
      matches: [{ id: "t", kickoff: null, sortOrder: 1 }],
    },
  ]);
  assert.equal(rounds[0].round, "third-place");
  assert.equal(rounds[1].round, "final");
});
