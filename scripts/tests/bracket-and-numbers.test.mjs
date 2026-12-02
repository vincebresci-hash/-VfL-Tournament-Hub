import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { assignTournamentGameNumbers } from "../../src/lib/schedule/game-numbers.ts";
import { chronologicalBracketRounds } from "../../src/lib/schedule/knockout-bracket-view.ts";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("P1: tournament-wide numbering — league first, end round continues the sequence", () => {
  const matches = [
    { id: "l1", phase: "group", scheduledAt: "2026-05-16T09:00:00Z", sortOrder: 0 },
    { id: "l2", phase: "group", scheduledAt: "2026-05-16T09:10:00Z", sortOrder: 1 },
    { id: "l3", phase: "group", scheduledAt: "2026-05-16T09:20:00Z", sortOrder: 2 },
    // a knockout game scheduled EARLIER than the league is still numbered after it
    { id: "k1", phase: "knockout", scheduledAt: "2026-05-16T08:00:00Z", sortOrder: 0 },
    { id: "k2", phase: "knockout", scheduledAt: "2026-05-16T10:10:00Z", sortOrder: 1 },
  ];
  const numbers = assignTournamentGameNumbers(matches);
  assert.equal(numbers.get("l1"), 1);
  assert.equal(numbers.get("l2"), 2);
  assert.equal(numbers.get("l3"), 3);
  assert.equal(numbers.get("k1"), 4);
  assert.equal(numbers.get("k2"), 5);
});

function round(roundName, kickoffs) {
  return {
    round: roundName,
    label: roundName,
    matches: kickoffs.map((kickoff, index) => ({
      id: `${roundName}-${index}`,
      round: roundName,
      kickoff,
      sortOrder: index,
    })),
  };
}

test("P1: chronological lists put the placement game before the final", () => {
  // Display order gives final before third-place; chronological must reverse it
  // because the third-place game kicks off earlier.
  const displayOrder = [
    round("final", ["2026-05-16T18:50:00Z"]),
    round("third-place", ["2026-05-16T18:40:00Z"]),
    round("semifinal", ["2026-05-16T18:20:00Z", "2026-05-16T18:30:00Z"]),
  ];
  const chrono = chronologicalBracketRounds(displayOrder);
  assert.deepEqual(chrono.map((r) => r.round), ["semifinal", "third-place", "final"]);
  // the final is last
  assert.equal(chrono[chrono.length - 1].round, "final");
});

test("P1 wiring: cockpit + public use the graphical bracket and shared numbering", () => {
  const board = read("src/components/admin/TournamentKnockoutBoard.tsx");
  assert.ok(board.includes("KnockoutBracket"), "cockpit renders the graphical bracket");
  assert.ok(board.includes("assignTournamentGameNumbers("), "cockpit uses tournament-wide numbers");
  assert.ok(board.includes("chronologicalBracketRounds("), "cockpit results list is chronological");
  const stage = read("src/components/tournaments/TournamentPublicStage.tsx");
  assert.ok(stage.includes("KnockoutBracketToggle"), "public offers bracket/list toggle");
  assert.ok(stage.includes("assignTournamentGameNumbers("));
  assert.ok(stage.includes("chronologicalBracketRounds("));
  assert.ok(
    read("src/app/admin/turniere/[id]/spielplan/pdf/page.tsx").includes("assignTournamentGameNumbers("),
    "PDF uses the same tournament-wide numbering",
  );
});

test("P1 wiring: the bracket draws connector lines and highlights the final", () => {
  const bracket = read("src/components/tournaments/KnockoutBracket.tsx");
  assert.ok(bracket.includes("vflko-connector"), "has connector elements");
  assert.ok(bracket.includes("vflko-final"), "highlights the final");
  assert.ok(bracket.includes("vflko-pair"), "bracket pairs for the tree layout");
});
