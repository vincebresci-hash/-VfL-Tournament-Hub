import test from "node:test";
import { runLiveScoreDisplayChecks } from "@/lib/control/live-score-display-checks";

test("Release 7.1B live scoring: interim is not official", () => {
  runLiveScoreDisplayChecks();
});

import assert from "node:assert/strict";
import { buildHelperTableQualification } from "../../src/lib/live/helper-table-qualification.ts";
import { liveRowQualification } from "../../src/lib/live/live-qualification.ts";

const helperMatch = (groupId, status = "completed", phase = "group") => ({
  groupId, status, phase, round: phase === "knockout" ? "semifinal" : null,
  homeScore: status === "completed" ? 1 : null, awayScore: status === "completed" ? 0 : null,
});
const helperGroup = (id, played) => ({ id, standings: Array.from({ length: 5 }, (_, i) => ({ rank: i + 1, played })) });
const helperBase = { scoring: true, cl: false, knockoutCutoff: null, matchesPerTeam: null, hasStoredGroups: true,
  groups: [helperGroup("A", 1), helperGroup("B", 1)],
  matches: [helperMatch("A"), helperMatch("B", "scheduled"), helperMatch(null, "scheduled", "knockout")],
};

test("Helper table: classic groups match public Top 2 with provisional marks", () => {
  const model = buildHelperTableQualification(helperBase);
  assert.equal(model.mode, "classic-groups");
  assert.equal(model.phase, "provisional");
  assert.equal(liveRowQualification({rank: 2, model}), "provisional");
  assert.equal(liveRowQualification({rank: 3, model}), "none");
});

test("Helper table: scheduled/finished classic phases and no knockout/no scoring", () => {
  const planned = buildHelperTableQualification({...helperBase, groups: [helperGroup("A", 0), helperGroup("B", 0)], matches: helperBase.matches.map(m => ({...m, status: "scheduled", homeScore: null, awayScore: null}))});
  assert.equal(planned.phase, "planned");
  assert.equal(planned.showMarks, false);
  const completed = buildHelperTableQualification({...helperBase, matches: [helperMatch("A"), helperMatch("B"), helperMatch(null, "scheduled", "knockout")]});
  assert.equal(completed.phase, "official");
  assert.equal(liveRowQualification({rank: 2, model: completed}), "qualified");
  const noKo = buildHelperTableQualification({...helperBase, matches: helperBase.matches.filter(m => m.phase !== "knockout")});
  assert.equal(noKo.showMarks, false);
  assert.equal(buildHelperTableQualification({...helperBase, scoring: false}).showMarks, false);
  assert.equal(buildHelperTableQualification({...helperBase, hasStoredGroups: false}).showMarks, false);
});

test("Helper table: Champions League preserves configured cutoff and official match gate", () => {
  for (const cutoff of [4, 8, 16]) {
    const groups = [{id: "L", standings: Array.from({length: 18}, (_, i) => ({rank: i + 1, played: 1}))}];
    const model = buildHelperTableQualification({...helperBase, cl: true, groups, knockoutCutoff: cutoff, matchesPerTeam: 2});
    assert.equal(model.phase, "provisional");
    assert.equal(liveRowQualification({rank: cutoff, model}), "provisional");
    assert.equal(liveRowQualification({rank: cutoff + 1, model}), "none");
  }
});
