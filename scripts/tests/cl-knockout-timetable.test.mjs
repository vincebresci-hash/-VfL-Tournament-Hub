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

test("≥2 selected fields: semis parallel, final+third parallel on selected fields", () => {
  const { matches, warnings } = buildKnockoutTimetable(
    TOP8_WITH_THIRD,
    [
      { id: "court1", name: "Court 1" },
      { id: "court3", name: "Court 3" },
    ],
    { start: at("17:05"), durationMinutes: 9, breakMinutes: 1, minimumRestMinutes: 0 },
  );
  assert.deepEqual(warnings, []);
  const byKey = Object.fromEntries(matches.map((m) => [m.key, m]));
  assert.equal(hhmm(byKey.sf1.scheduledAt), hhmm(byKey.sf2.scheduledAt));
  assert.equal(byKey.sf1.fieldId, "court1");
  assert.equal(byKey.sf2.fieldId, "court3");
  assert.equal(hhmm(byKey.final.scheduledAt), hhmm(byKey.third.scheduledAt));
  assert.equal(byKey.final.fieldId, "court1");
  assert.equal(byKey.third.fieldId, "court3");
  assert.equal(
    byKey.final.scheduledAt.getTime(),
    byKey.sf1.scheduledAt.getTime() + (9 + 1) * 60_000,
  );
});

test("single selected field: sequential SF → third → final, never parallel climax", () => {
  const { matches } = buildKnockoutTimetable(
    TOP8_WITH_THIRD,
    [{ id: "only", name: "Nur Court 2" }],
    { start: at("17:40"), durationMinutes: 9, breakMinutes: 1, minimumRestMinutes: 0 },
  );
  const byKey = Object.fromEntries(matches.map((m) => [m.key, m]));
  assert.equal(byKey.sf1.fieldId, "only");
  assert.equal(byKey.sf2.fieldId, "only");
  assert.ok(byKey.sf1.scheduledAt.getTime() < byKey.sf2.scheduledAt.getTime());
  assert.ok(byKey.third.scheduledAt.getTime() < byKey.final.scheduledAt.getTime());
  assert.equal(byKey.third.fieldId, "only");
  assert.equal(byKey.final.fieldId, "only");
});

test("resolveKnockoutFields rejects unknown/duplicate IDs and preserves selection order", async () => {
  const { resolveKnockoutFields } = await import("../../src/lib/schedule/knockout-timetable.ts");
  const available = [
    { id: "a", name: "A" },
    { id: "b", name: "B" },
    { id: "c", name: "C" },
  ];
  assert.deepEqual(
    resolveKnockoutFields(available, ["c", "a"]).fields.map((f) => f.id),
    ["c", "a"],
  );
  assert.match(resolveKnockoutFields(available, ["a", "x"]).error ?? "", /nicht verfügbar/);
  assert.match(resolveKnockoutFields(available, ["a", "a"]).error ?? "", /doppelte/);
});

test("findKnockoutFieldConflicts detects same-field same-time climax collisions", async () => {
  const { findKnockoutFieldConflicts } = await import("../../src/lib/schedule/knockout-timetable.ts");
  const conflicts = findKnockoutFieldConflicts([
    {
      id: "final",
      fieldId: "ksk",
      scheduledAt: `${DAY}17:35:00.000Z`,
      durationMinutes: 9,
    },
    {
      id: "third",
      fieldId: "ksk",
      scheduledAt: `${DAY}17:35:00.000Z`,
      durationMinutes: 9,
    },
  ]);
  assert.equal(conflicts.length, 1);
  assert.equal(conflicts[0].fieldId, "ksk");
});

const TOP4_WITH_THIRD = [
  { key: "sf1", round: "semifinal", homeId: null, awayId: null },
  { key: "sf2", round: "semifinal", homeId: null, awayId: null },
  { key: "third", round: "third-place", homeId: null, awayId: null },
  { key: "final", round: "final", homeId: null, awayId: null },
];

const TOP16_WITH_THIRD = [
  ...Array.from({ length: 8 }, (_, i) => ({
    key: `r16-${i + 1}`,
    round: "round-of-16",
    homeId: null,
    awayId: null,
  })),
  ...Array.from({ length: 4 }, (_, i) => ({
    key: `qf${i + 1}`,
    round: "quarterfinal",
    homeId: null,
    awayId: null,
  })),
  ...TOP4_WITH_THIRD,
];

function assertNoFieldOverlap(matches, durationMinutes) {
  for (let i = 0; i < matches.length; i += 1) {
    for (let j = i + 1; j < matches.length; j += 1) {
      const left = matches[i];
      const right = matches[j];
      if (left.fieldId !== right.fieldId) continue;
      const leftStart = left.scheduledAt.getTime();
      const rightStart = right.scheduledAt.getTime();
      const leftEnd = leftStart + durationMinutes * 60_000;
      const rightEnd = rightStart + durationMinutes * 60_000;
      assert.ok(
        !(leftStart < rightEnd && rightStart < leftEnd),
        `field overlap on ${left.fieldId}: ${left.key} vs ${right.key}`,
      );
    }
  }
}

test("field matrix: Court pairs and singles preserve selection order for climax", () => {
  const cases = [
    { ids: ["c1", "c2"], names: ["Court 1", "Court 2"] },
    { ids: ["c1", "c3"], names: ["Court 1", "Court 3"] },
    { ids: ["c2", "c3"], names: ["Court 2", "Court 3"] },
    { ids: ["c3", "c1"], names: ["Court 3", "Court 1"] },
    { ids: ["ksk", "scaffidi"], names: ["KSK Court", "Scaffidi Court"] },
  ];
  for (const entry of cases) {
    const fields = entry.ids.map((id, index) => ({ id, name: entry.names[index] }));
    const { matches, warnings } = buildKnockoutTimetable(
      TOP4_WITH_THIRD,
      fields,
      { start: at("17:25"), durationMinutes: 9, breakMinutes: 1, minimumRestMinutes: 0 },
    );
    assert.deepEqual(warnings, []);
    const byKey = Object.fromEntries(matches.map((m) => [m.key, m]));
    assert.equal(hhmm(byKey.sf1.scheduledAt), "17:25");
    assert.equal(hhmm(byKey.sf2.scheduledAt), "17:25");
    assert.equal(byKey.sf1.fieldId, entry.ids[0]);
    assert.equal(byKey.sf2.fieldId, entry.ids[1]);
    assert.equal(hhmm(byKey.final.scheduledAt), "17:35");
    assert.equal(hhmm(byKey.third.scheduledAt), "17:35");
    assert.equal(byKey.final.fieldId, entry.ids[0]);
    assert.equal(byKey.third.fieldId, entry.ids[1]);
    assertNoFieldOverlap(matches, 9);
  }
});

test("field matrix: only Court 1/2/3 sequential climax on that single field", () => {
  for (const id of ["c1", "c2", "c3"]) {
    const { matches } = buildKnockoutTimetable(
      TOP4_WITH_THIRD,
      [{ id, name: `Nur ${id}` }],
      { start: at("17:25"), durationMinutes: 9, breakMinutes: 1, minimumRestMinutes: 0 },
    );
    const byKey = Object.fromEntries(matches.map((m) => [m.key, m]));
    assert.equal(byKey.sf1.fieldId, id);
    assert.equal(byKey.sf2.fieldId, id);
    assert.equal(byKey.third.fieldId, id);
    assert.equal(byKey.final.fieldId, id);
    assert.ok(byKey.sf1.scheduledAt.getTime() < byKey.sf2.scheduledAt.getTime());
    assert.ok(byKey.third.scheduledAt.getTime() < byKey.final.scheduledAt.getTime());
    assertNoFieldOverlap(matches, 9);
  }
});

test("CL Top16 with three selected fields: unused fields never assigned; climax uses first two", () => {
  const fields = [
    { id: "ksk", name: "KSK" },
    { id: "scaffidi", name: "Scaffidi" },
    { id: "daikin", name: "Daikin" },
  ];
  const { matches, warnings } = buildKnockoutTimetable(
    TOP16_WITH_THIRD,
    fields,
    { start: at("15:00"), durationMinutes: 9, breakMinutes: 1, minimumRestMinutes: 0 },
  );
  assert.deepEqual(warnings, []);
  const used = new Set(matches.map((m) => m.fieldId));
  for (const id of used) {
    assert.ok(fields.some((f) => f.id === id), `unexpected field ${id}`);
  }
  const byKey = Object.fromEntries(matches.map((m) => [m.key, m]));
  assert.equal(byKey.sf1.fieldId, "ksk");
  assert.equal(byKey.sf2.fieldId, "scaffidi");
  assert.equal(byKey.final.fieldId, "ksk");
  assert.equal(byKey.third.fieldId, "scaffidi");
  assert.equal(hhmm(byKey.final.scheduledAt), hhmm(byKey.third.scheduledAt));
  assertNoFieldOverlap(matches, 9);
});

test("many available fields but one selected: never uses unselected fields", () => {
  const available = [
    { id: "c1", name: "Court 1" },
    { id: "c2", name: "Court 2" },
    { id: "c3", name: "Court 3" },
  ];
  // Caller already resolved selection to only c2 — generator must stay on c2.
  const { matches } = buildKnockoutTimetable(
    TOP8_WITH_THIRD,
    [available[1]],
    { start: at("16:00"), durationMinutes: 12, breakMinutes: 2, minimumRestMinutes: 3 },
  );
  for (const match of matches) {
    assert.equal(match.fieldId, "c2");
  }
  assertNoFieldOverlap(matches, 12);
});

test("without third-place: final alone still on first selected field", () => {
  const matchesInput = [
    { key: "sf1", round: "semifinal", homeId: null, awayId: null },
    { key: "sf2", round: "semifinal", homeId: null, awayId: null },
    { key: "final", round: "final", homeId: null, awayId: null },
  ];
  const { matches } = buildKnockoutTimetable(
    matchesInput,
    [
      { id: "a", name: "A" },
      { id: "b", name: "B" },
    ],
    { start: at("17:00"), durationMinutes: 9, breakMinutes: 1, minimumRestMinutes: 0 },
  );
  const byKey = Object.fromEntries(matches.map((m) => [m.key, m]));
  assert.equal(hhmm(byKey.sf1.scheduledAt), hhmm(byKey.sf2.scheduledAt));
  assert.ok(byKey.final.scheduledAt.getTime() > byKey.sf1.scheduledAt.getTime());
  assert.ok(["a", "b"].includes(byKey.final.fieldId));
});
