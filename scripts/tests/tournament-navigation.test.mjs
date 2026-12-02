import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  isBambiniWithoutScoring,
  resolveTournamentMode,
  tournamentNavigationModel,
} from "../../src/lib/schedule/tournament-navigation.ts";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("§B: the stored format is authoritative for the mode", () => {
  assert.equal(
    resolveTournamentMode({ competitionFormat: "champions-league", groupCount: 1 }),
    "champions-league",
  );
  assert.equal(
    resolveTournamentMode({ competitionFormat: "groups-knockout", groupCount: 4 }),
    "groups-knockout",
  );
  assert.equal(
    resolveTournamentMode({ competitionFormat: "round-robin", groupCount: 0 }),
    "round-robin",
  );
  // Legacy NULL format: groups → groups-knockout, none → round-robin.
  assert.equal(resolveTournamentMode({ competitionFormat: null, groupCount: 2 }), "groups-knockout");
  assert.equal(resolveTournamentMode({ competitionFormat: null, groupCount: 0 }), "round-robin");
});

test("§B: Bambini/Funino ohne Wertung is detected from age group or play format", () => {
  assert.ok(isBambiniWithoutScoring({ ageGroup: "Bambini" }));
  assert.ok(isBambiniWithoutScoring({ playFormat: "Funino" }));
  assert.ok(isBambiniWithoutScoring({ playFormat: "Kinderfestival ohne Ergebniswertung" }));
  assert.ok(!isBambiniWithoutScoring({ ageGroup: "F-Jugend" }));
  assert.equal(
    resolveTournamentMode({ competitionFormat: null, groupCount: 2, ageGroup: "Bambini" }),
    "bambini-no-scoring",
  );
  // An explicit Champions League tournament is never reduced to Bambini.
  assert.equal(
    resolveTournamentMode({
      competitionFormat: "champions-league",
      groupCount: 1,
      ageGroup: "Bambini",
    }),
    "champions-league",
  );
});

test("§B: Champions League shows Ligatabelle + Spielplan + KO + Live, no group config", () => {
  const nav = tournamentNavigationModel({ mode: "champions-league" });
  assert.equal(nav.showTable, true);
  assert.equal(nav.singleLeagueTable, true);
  assert.equal(nav.showGroups, false);
  assert.equal(nav.showKnockout, true);
  assert.equal(nav.showLive, true);
  assert.equal(nav.tableLabel, "Ligatabelle");
});

test("§B: Gruppenphase + K.-o. shows group tables and the knockout", () => {
  const nav = tournamentNavigationModel({ mode: "groups-knockout" });
  assert.equal(nav.showGroups, true);
  assert.equal(nav.singleLeagueTable, false);
  assert.equal(nav.showKnockout, true);
  assert.equal(nav.showTable, true);
});

test("§B: Jeder gegen jeden has a Gesamttabelle and no KO unless an end round exists", () => {
  const without = tournamentNavigationModel({ mode: "round-robin", hasKnockout: false });
  assert.equal(without.showGroups, false);
  assert.equal(without.showTable, true);
  assert.equal(without.tableLabel, "Gesamttabelle");
  assert.equal(without.showKnockout, false);
  const withKo = tournamentNavigationModel({ mode: "round-robin", hasKnockout: true });
  assert.equal(withKo.showKnockout, true);
});

test("§B: Bambini ohne Wertung shows groups + schedule only — no table, no KO, no results", () => {
  const nav = tournamentNavigationModel({ mode: "bambini-no-scoring" });
  assert.equal(nav.showGroups, true);
  assert.equal(nav.showSchedule, true);
  assert.equal(nav.showTable, false);
  assert.equal(nav.showKnockout, false);
  assert.equal(nav.showResults, false);
});

test("§B wiring: admin chrome and public stage both consume the shared model", () => {
  assert.ok(
    read("src/components/admin/TournamentAdminChrome.tsx").includes("mode !== \"bambini-no-scoring\""),
  );
  const stage = read("src/components/tournaments/TournamentPublicStage.tsx");
  assert.ok(stage.includes("tournamentNavigationModel("));
  assert.ok(stage.includes("resolveTournamentMode("));
});
