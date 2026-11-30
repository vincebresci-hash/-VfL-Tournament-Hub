import assert from "node:assert/strict";
import { test } from "node:test";
import { buildKnockoutPlaceholderBracket } from "../../src/lib/schedule/knockout-placeholders.ts";

const base = { includeThirdPlace: true, includePlacement5: false, includePlacement7: false };

function slot(bracket, key) {
  const match = bracket.matches.find((m) => m.key === key);
  assert.ok(match, `match ${key} exists`);
  return `${match.homeLabel} gegen ${match.awayLabel}`;
}

test("Top 8: first round pairs seeds 1-8/4-5/2-7/3-6 as placeholders", () => {
  const bracket = buildKnockoutPlaceholderBracket({ ...base, format: 8 });
  assert.equal(bracket.error, null);
  const quarterfinals = bracket.matches.filter((m) => m.round === "quarterfinal");
  assert.equal(quarterfinals.length, 4);
  const pairings = quarterfinals.map((m) => `${m.homeLabel} gegen ${m.awayLabel}`);
  assert.deepEqual(pairings, [
    "Platz 1 gegen Platz 8",
    "Platz 4 gegen Platz 5",
    "Platz 2 gegen Platz 7",
    "Platz 3 gegen Platz 6",
  ]);
});

test("Top 8: semifinals are fed by the quarterfinal winners (Sieger VF n)", () => {
  const bracket = buildKnockoutPlaceholderBracket({ ...base, format: 8 });
  const semis = bracket.matches.filter((m) => m.round === "semifinal");
  assert.equal(semis.length, 2);
  assert.equal(slot(bracket, semis[0].key), "Sieger VF 1 gegen Sieger VF 2");
  assert.equal(slot(bracket, semis[1].key), "Sieger VF 3 gegen Sieger VF 4");
});

test("Top 8: the final is Sieger HF 1 vs Sieger HF 2; third place is Verlierer HF 1 vs 2", () => {
  const bracket = buildKnockoutPlaceholderBracket({ ...base, format: 8 });
  const final = bracket.matches.find((m) => m.round === "final");
  const third = bracket.matches.find((m) => m.round === "third-place");
  assert.equal(`${final.homeLabel} gegen ${final.awayLabel}`, "Sieger HF 1 gegen Sieger HF 2");
  assert.equal(`${third.homeLabel} gegen ${third.awayLabel}`, "Verlierer HF 1 gegen Verlierer HF 2");
});

test("Top 4: semifinals are the seeded first round; final/third use HF placeholders", () => {
  const bracket = buildKnockoutPlaceholderBracket({ ...base, format: 4 });
  const semis = bracket.matches.filter((m) => m.round === "semifinal");
  assert.equal(semis.length, 2);
  assert.equal(slot(bracket, semis[0].key), "Platz 1 gegen Platz 4");
  assert.equal(slot(bracket, semis[1].key), "Platz 2 gegen Platz 3");
  const final = bracket.matches.find((m) => m.round === "final");
  assert.equal(`${final.homeLabel} gegen ${final.awayLabel}`, "Sieger HF 1 gegen Sieger HF 2");
});

test("Top 16: round of 16 is fully seeded; quarterfinals are Sieger AF n", () => {
  const bracket = buildKnockoutPlaceholderBracket({ ...base, format: 16 });
  const r16 = bracket.matches.filter((m) => m.round === "round-of-16");
  assert.equal(r16.length, 8);
  assert.equal(`${r16[0].homeLabel} gegen ${r16[0].awayLabel}`, "Platz 1 gegen Platz 16");
  const quarterfinals = bracket.matches.filter((m) => m.round === "quarterfinal");
  assert.equal(quarterfinals.length, 4);
  assert.equal(slot(bracket, quarterfinals[0].key), "Sieger AF 1 gegen Sieger AF 2");
});

test("every slot is labelled before any team has qualified (no empty placeholders)", () => {
  for (const format of [4, 8, 16]) {
    const bracket = buildKnockoutPlaceholderBracket({ ...base, format });
    for (const match of bracket.matches) {
      assert.ok(match.homeLabel && match.homeLabel !== "offen", `${format}:${match.key} home labelled`);
      assert.ok(match.awayLabel && match.awayLabel !== "offen", `${format}:${match.key} away labelled`);
    }
  }
});

test("without a third-place match no third-place slot is produced", () => {
  const bracket = buildKnockoutPlaceholderBracket({ ...base, includeThirdPlace: false, format: 4 });
  assert.equal(bracket.matches.some((m) => m.round === "third-place"), false);
});
