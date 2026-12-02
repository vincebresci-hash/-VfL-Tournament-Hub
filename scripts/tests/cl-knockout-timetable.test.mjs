import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildKnockoutTimetable,
  knockoutStartFromLeagueEnd,
  phaseTransitionGapMinutes,
} from "../../src/lib/schedule/knockout-timetable.ts";

// A fixed tournament day; only the time-of-day matters for these assertions.
const DAY = "2026-05-16T";
const at = (hhmm) => new Date(`${DAY}${hhmm}:00.000Z`);
const hhmm = (date) =>
  new Date(date).toISOString().slice(11, 16);

// Top 8 with a third-place game, in round order.
const TOP8_WITH_THIRD = [
  { key: "qf1", round: "quarterfinal", homeId: null, awayId: null },
  { key: "qf2", round: "quarterfinal", homeId: null, awayId: null },
  { key: "qf3", round: "quarterfinal", homeId: null, awayId: null },
  { key: "qf4", round: "quarterfinal", homeId: null, awayId: null },
  { key: "sf1", round: "semifinal", homeId: null, awayId: null },
  { key: "sf2", round: "semifinal", homeId: null, awayId: null },
  { key: "third", round: "third-place", homeId: null, awayId: null },
  { key: "final", round: "final", homeId: null, awayId: null },
];

test("§H: the phase-transition gap keeps the changeover minute (not just the rest)", () => {
  // 9′ play, 1′ changeover, 0′ rest → gap is the changeover.
  assert.equal(phaseTransitionGapMinutes({ breakMinutes: 1, minimumRestMinutes: 0 }), 1);
  // When minimum rest is larger, it wins.
  assert.equal(phaseTransitionGapMinutes({ breakMinutes: 1, minimumRestMinutes: 5 }), 5);
});

test("§H: the knockout starts one changeover after the last league match ends", () => {
  // Last league kickoff 17:30, 9′ play → ends 17:39. With 1′ changeover the
  // first knockout kickoff is 17:40 (the production defect produced 17:39).
  const lastLeagueEnd = at("17:39").getTime();
  const start = knockoutStartFromLeagueEnd(lastLeagueEnd, {
    breakMinutes: 1,
    minimumRestMinutes: 0,
  });
  assert.equal(hhmm(start), "17:40");
});

test("§H: 9+1 on one field runs 17:40→18:50 with placement before the final", () => {
  const { matches, warnings } = buildKnockoutTimetable(
    TOP8_WITH_THIRD,
    [{ id: "f1", name: "Feld 1" }],
    { start: at("17:40"), durationMinutes: 9, breakMinutes: 1, minimumRestMinutes: 0 },
  );
  assert.deepEqual(warnings, []);
  assert.equal(matches.length, TOP8_WITH_THIRD.length);
  const byKey = Object.fromEntries(matches.map((m) => [m.key, m]));
  assert.equal(hhmm(byKey.qf1.scheduledAt), "17:40");
  assert.equal(hhmm(byKey.qf2.scheduledAt), "17:50");
  assert.equal(hhmm(byKey.qf3.scheduledAt), "18:00");
  assert.equal(hhmm(byKey.qf4.scheduledAt), "18:10");
  assert.equal(hhmm(byKey.sf1.scheduledAt), "18:20");
  assert.equal(hhmm(byKey.sf2.scheduledAt), "18:30");
  // Placement game is BEFORE the final, and the final is the climax (last).
  assert.equal(hhmm(byKey.third.scheduledAt), "18:40");
  assert.equal(hhmm(byKey.final.scheduledAt), "18:50");
  assert.ok(
    byKey.third.scheduledAt.getTime() < byKey.final.scheduledAt.getTime(),
    "Spiel um Platz 3 must be scheduled before the final",
  );
});

test("§H: a configured minimum rest widens the inter-wave gap", () => {
  // 9′ play, 1′ changeover, 5′ rest → between waves the gap is max(1,5)=5,
  // so a wave boundary advances by 9+5=14 minutes, not 9+1.
  const { matches } = buildKnockoutTimetable(
    TOP8_WITH_THIRD,
    [{ id: "f1", name: "Feld 1" }],
    { start: at("17:40"), durationMinutes: 9, breakMinutes: 1, minimumRestMinutes: 5 },
  );
  const byKey = Object.fromEntries(matches.map((m) => [m.key, m]));
  // Within a wave the field turns over in 9+1=10 (two QFs on one field).
  assert.equal(hhmm(byKey.qf1.scheduledAt), "17:40");
  // qf2..qf4 wait for the 5′ rest window as well (14′ apart) since the same
  // synthetic team cannot reappear — here each QF has distinct tbd teams, so
  // the field turnover of 10′ applies within the wave.
  assert.equal(hhmm(byKey.qf4.scheduledAt), "18:10");
  // Across the wave boundary the gap is duration + max(break,rest) = 14.
  // qf4 18:10 → sf1 18:10 + 14 = 18:24.
  assert.equal(hhmm(byKey.sf1.scheduledAt), "18:24");
});

test("§H: two fields run the quarterfinals in parallel", () => {
  const { matches } = buildKnockoutTimetable(
    TOP8_WITH_THIRD,
    [
      { id: "f1", name: "Feld 1" },
      { id: "f2", name: "Feld 2" },
    ],
    { start: at("17:40"), durationMinutes: 9, breakMinutes: 1, minimumRestMinutes: 0 },
  );
  const byKey = Object.fromEntries(matches.map((m) => [m.key, m]));
  // Two QFs at 17:40 on the two fields, the other two at 17:50.
  const qfTimes = [byKey.qf1, byKey.qf2, byKey.qf3, byKey.qf4]
    .map((m) => hhmm(m.scheduledAt))
    .sort();
  assert.deepEqual(qfTimes, ["17:40", "17:40", "17:50", "17:50"]);
});
