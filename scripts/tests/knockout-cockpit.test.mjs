import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("§F: the cockpit has the three views Planung / Turnierbaum / Ergebnisse", () => {
  const src = read("src/components/admin/TournamentKnockoutBoard.tsx");
  assert.ok(src.includes('type CockpitView = "planung" | "baum" | "ergebnisse"'));
  assert.ok(src.includes('view === "planung"'));
  assert.ok(src.includes('view === "baum"'));
  assert.ok(src.includes('view === "ergebnisse"'));
});

test("§F/§I: the cockpit draws the graphical bracket from the shared core", () => {
  const src = read("src/components/admin/TournamentKnockoutBoard.tsx");
  assert.ok(src.includes("buildKnockoutBracketView("), "cockpit uses the shared bracket core");
  assert.ok(src.includes("<KnockoutBracket "), "Turnierbaum uses the graphical bracket component");
});

test("§F: the compact result card replaces the permanently-open forms", () => {
  const src = read("src/components/admin/TournamentKnockoutBoard.tsx");
  assert.ok(src.includes("function KnockoutResultCard"));
  assert.ok(src.includes("function KnockoutPlanRow"));
  // the old always-expanded dual-form card is gone
  assert.ok(!src.includes("function KnockoutMatchCard"), "the big dual-form card is removed");
});

test("§F: result entry is disabled for unknown participants (client)", () => {
  const src = read("src/components/admin/TournamentKnockoutBoard.tsx");
  assert.ok(
    src.includes('match.home.kind === "team" && match.away.kind === "team"'),
    "result card only enables entry when both teams are known",
  );
  assert.ok(src.includes("die Ergebniseingabe ist deaktiviert"));
});

test("§F: result entry has an authoritative server guard for unknown participants", () => {
  const src = read("src/lib/db/knockout-actions.ts");
  assert.ok(
    src.includes("const homeKnown = current.homeApplicationId ?? current.homeExternalTeamId"),
    "server rejects results when a participant is not yet known",
  );
  assert.ok(src.includes("stehen die Mannschaften noch nicht fest"));
});

test("§F: Elfmeterschießen stays supported", () => {
  const src = read("src/components/admin/TournamentKnockoutBoard.tsx");
  assert.ok(src.includes('value="penalties"'));
  assert.ok(src.includes("Elfmeterschießen"));
});

test("P0 §G: the admin qualification preview marks places via state + cutoff, not hardcoded rank 1|2", () => {
  const src = read("src/components/admin/TournamentKnockoutBoard.tsx");
  assert.ok(src.includes("showMarks && row.rank <= markLimit"), "Q/marks use state + cutoff");
  assert.ok(!/const qualifying = row\.rank === 1 \|\| row\.rank === 2/.test(src), "no hardcoded rank 1|2 marks");
  // NONE state gates the concrete qualifier + first-round lists and shows the hint.
  assert.ok(src.includes('qualificationState === "none"'));
  assert.ok(src.includes("Noch keine Spiele absolviert"));
});

test("P0 §G: the PDF qualification hint does not mention yellow marks when none are shown", () => {
  const src = read("src/components/admin/SchedulePdfDocument.tsx");
  assert.ok(src.includes("row.qualified"), "hint is gated on whether any row is actually marked");
  assert.ok(src.includes("Noch keine Spiele absolviert"));
});
