import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { buildKnockoutBracketView } from "../../src/lib/schedule/knockout-bracket-view.ts";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

function m(partial) {
  return {
    id: partial.id,
    tournamentId: "t",
    groupId: null,
    fieldId: partial.fieldId ?? null,
    homeApplicationId: partial.home ?? null,
    awayApplicationId: partial.away ?? null,
    homeExternalTeamId: null,
    awayExternalTeamId: null,
    scheduledAt: partial.kickoff ?? null,
    durationMinutes: 9,
    homeScore: partial.homeScore ?? null,
    awayScore: partial.awayScore ?? null,
    status: partial.status ?? "scheduled",
    phase: "knockout",
    sortOrder: partial.sortOrder,
    round: partial.round,
    homeSeed: partial.homeSeed ?? null,
    awaySeed: partial.awaySeed ?? null,
    nextMatchId: partial.nextMatchId ?? null,
    nextMatchSlot: partial.nextMatchSlot ?? null,
    loserNextMatchId: partial.loserNextMatchId ?? null,
    loserNextMatchSlot: partial.loserNextMatchSlot ?? null,
    decidedBy: partial.decidedBy ?? null,
    homePenalties: partial.homePenalties ?? null,
    awayPenalties: partial.awayPenalties ?? null,
  };
}

// A saved Top-8 placeholder bracket: seeds on the QFs, winner links to SFs/final,
// SF losers link to the third-place game. No real participants yet.
function top8Placeholder() {
  return [
    m({ id: "qf1", round: "quarterfinal", sortOrder: 100, homeSeed: 1, awaySeed: 8, nextMatchId: "sf1", nextMatchSlot: "home", kickoff: "2026-05-16T15:40:00.000Z", fieldId: "f1" }),
    m({ id: "qf2", round: "quarterfinal", sortOrder: 101, homeSeed: 4, awaySeed: 5, nextMatchId: "sf1", nextMatchSlot: "away", kickoff: "2026-05-16T15:50:00.000Z", fieldId: "f1" }),
    m({ id: "qf3", round: "quarterfinal", sortOrder: 102, homeSeed: 2, awaySeed: 7, nextMatchId: "sf2", nextMatchSlot: "home", kickoff: "2026-05-16T16:00:00.000Z", fieldId: "f1" }),
    m({ id: "qf4", round: "quarterfinal", sortOrder: 103, homeSeed: 3, awaySeed: 6, nextMatchId: "sf2", nextMatchSlot: "away", kickoff: "2026-05-16T16:10:00.000Z", fieldId: "f1" }),
    m({ id: "sf1", round: "semifinal", sortOrder: 200, nextMatchId: "final", nextMatchSlot: "home", loserNextMatchId: "third", loserNextMatchSlot: "home" }),
    m({ id: "sf2", round: "semifinal", sortOrder: 201, nextMatchId: "final", nextMatchSlot: "away", loserNextMatchId: "third", loserNextMatchSlot: "away" }),
    m({ id: "third", round: "third-place", sortOrder: 390 }),
    m({ id: "final", round: "final", sortOrder: 400 }),
  ];
}

const noTeams = { matches: top8Placeholder(), resolveTeam: () => null, fieldName: (id) => (id === "f1" ? "Feld 1" : null) };

test("§C: a saved placeholder bracket shows seed labels on the first round", () => {
  const view = buildKnockoutBracketView(noTeams);
  const qf = view.rounds.find((r) => r.round === "quarterfinal");
  assert.equal(qf.matches.length, 4);
  assert.deepEqual(
    qf.matches.map((x) => [x.home.label, x.away.label]),
    [["Platz 1", "Platz 8"], ["Platz 4", "Platz 5"], ["Platz 2", "Platz 7"], ["Platz 3", "Platz 6"]],
  );
  assert.equal(qf.matches[0].home.kind, "seed");
  // Stored kickoff and field are carried through.
  assert.equal(qf.matches[0].kickoff, "2026-05-16T15:40:00.000Z");
  assert.equal(qf.matches[0].fieldName, "Feld 1");
});

test("§C: later rounds use winner/loser feeder labels", () => {
  const view = buildKnockoutBracketView(noTeams);
  const sf = view.rounds.find((r) => r.round === "semifinal");
  assert.deepEqual(sf.matches.map((x) => [x.home.label, x.away.label]), [
    ["Sieger VF 1", "Sieger VF 2"],
    ["Sieger VF 3", "Sieger VF 4"],
  ]);
  const final = view.rounds.find((r) => r.round === "final").matches[0];
  assert.deepEqual([final.home.label, final.away.label], ["Sieger HF 1", "Sieger HF 2"]);
  const third = view.rounds.find((r) => r.round === "third-place").matches[0];
  assert.deepEqual([third.home.label, third.away.label], ["Verlierer HF 1", "Verlierer HF 2"]);
});

test("§C: display order keeps the final as the climax (final before third-place)", () => {
  const view = buildKnockoutBracketView(noTeams);
  assert.deepEqual(view.rounds.map((r) => r.round), [
    "quarterfinal",
    "semifinal",
    "final",
    "third-place",
  ]);
});

test("§C: real qualified teams replace placeholders once set", () => {
  const matches = top8Placeholder();
  matches[0] = m({ ...{ id: "qf1", round: "quarterfinal", sortOrder: 100, homeSeed: 1, awaySeed: 8, nextMatchId: "sf1", nextMatchSlot: "home" }, home: "team-a", away: "team-b" });
  const view = buildKnockoutBracketView({
    matches,
    resolveTeam: (id) => (id === "team-a" ? { label: "Alpha", logoUrl: null, clubName: "Alpha" } : id === "team-b" ? { label: "Bravo", logoUrl: null, clubName: "Bravo" } : null),
  });
  const qf1 = view.rounds[0].matches[0];
  assert.deepEqual([qf1.home.label, qf1.away.label], ["Alpha", "Bravo"]);
  assert.equal(qf1.home.kind, "team");
  assert.equal(qf1.home.participantId, "team-a");
});

test("§C: revealParticipants=false falls back to placeholders instead of leaking names", () => {
  const matches = top8Placeholder();
  matches[0] = m({ ...{ id: "qf1", round: "quarterfinal", sortOrder: 100, homeSeed: 1, awaySeed: 8 }, home: "team-a", away: "team-b" });
  const view = buildKnockoutBracketView({
    matches,
    resolveTeam: () => ({ label: "SHOULD-NOT-SHOW", logoUrl: null, clubName: null }),
    revealParticipants: false,
  });
  const qf1 = view.rounds[0].matches[0];
  assert.deepEqual([qf1.home.label, qf1.away.label], ["Platz 1", "Platz 8"]);
  assert.deepEqual(view.placements, []);
});

test("§C: Top 16 includes the round of 16", () => {
  const matches = [
    ...Array.from({ length: 8 }, (_, i) =>
      m({ id: `r16-${i}`, round: "round-of-16", sortOrder: i, homeSeed: i + 1, awaySeed: 16 - i }),
    ),
    m({ id: "qf1", round: "quarterfinal", sortOrder: 100 }),
  ];
  const view = buildKnockoutBracketView({ matches, resolveTeam: () => null });
  const r16 = view.rounds.find((r) => r.round === "round-of-16");
  assert.ok(r16, "round-of-16 must be present for Top 16");
  assert.equal(r16.matches.length, 8);
  assert.equal(r16.matches[0].home.label, "Platz 1");
});

test("§F/§I: completed matches carry score, winner and penalties", () => {
  const matches = top8Placeholder();
  matches[4] = m({ id: "sf1", round: "semifinal", sortOrder: 200, home: "team-a", away: "team-b", homeScore: 2, awayScore: 1, status: "completed", nextMatchId: "final", nextMatchSlot: "home" });
  const view = buildKnockoutBracketView({
    matches,
    resolveTeam: (id) => ({ label: id, logoUrl: null, clubName: null }),
  });
  const sf1 = view.rounds.find((r) => r.round === "semifinal").matches[0];
  assert.equal(sf1.homeScore, 2);
  assert.equal(sf1.awayScore, 1);
  assert.equal(sf1.status, "completed");
  assert.equal(sf1.winnerParticipantId, "team-a");
});

test("§D/§I: admin PDF, public page and live all consume the shared bracket core", () => {
  assert.ok(
    read("src/app/admin/turniere/[id]/spielplan/pdf/page.tsx").includes("buildKnockoutBracketView("),
    "PDF must build the bracket from the shared core",
  );
  assert.ok(
    read("src/components/tournaments/TournamentPublicStage.tsx").includes("buildKnockoutBracketView("),
  );
  assert.ok(
    read("src/lib/live/build-live-knockout-views.ts").includes("buildKnockoutBracketView("),
  );
});
