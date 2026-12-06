/**
 * Release 7.1B — contract checks for live (interim) vs official scores.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  displayScoreForLiveCard,
  isInterimScoreShown,
  officialScoresOnly,
  type ScoreLike,
} from "@/lib/control/live-score-display";
import { computeGroupStandings } from "@/lib/schedule/standings";
const root = process.cwd();

function read(rel: string) {
  return readFileSync(join(root, rel), "utf8");
}

function score(overrides: Partial<ScoreLike>): ScoreLike {
  return {
    status: "live",
    homeScore: null,
    awayScore: null,
    liveHomeScore: null,
    liveAwayScore: null,
    ...overrides,
  };
}

export function runLiveScoreDisplayChecks() {
  // --- live variant shows interim -----------------------------------------
  assert.equal(
    displayScoreForLiveCard(score({ liveHomeScore: 2, liveAwayScore: 1 }), "live"),
    "2 : 1",
    "live card shows interim score",
  );
  assert.equal(
    displayScoreForLiveCard(score({ liveHomeScore: 0, liveAwayScore: 0 }), "live"),
    "0 : 0",
    "0:0 interim is shown, not treated as missing",
  );
  assert.equal(
    displayScoreForLiveCard(score({}), "live"),
    "–",
    "live without any score shows dash",
  );
  assert.equal(
    displayScoreForLiveCard(
      score({ homeScore: 1, awayScore: 0 }),
      "live",
    ),
    "1 : 0",
    "live without interim falls back to stored official (legacy/admin)",
  );
  assert.equal(
    displayScoreForLiveCard(
      score({ homeScore: 3, awayScore: 3, liveHomeScore: 1, liveAwayScore: 0 }),
      "live",
    ),
    "1 : 0",
    "interim wins on live card when present",
  );

  // --- completed uses official only, never interim -------------------------
  assert.equal(
    displayScoreForLiveCard(
      score({
        status: "completed",
        homeScore: 3,
        awayScore: 2,
        liveHomeScore: 9,
        liveAwayScore: 9,
      }),
      "completed",
    ),
    "3 : 2",
    "completed shows official, ignores stale interim",
  );
  assert.equal(
    displayScoreForLiveCard(
      score({ status: "completed", liveHomeScore: 4, liveAwayScore: 4 }),
      "completed",
    ),
    "–",
    "completed without official must NOT invent official from interim",
  );
  assert.equal(
    displayScoreForLiveCard(
      score({ status: "scheduled", liveHomeScore: 1, liveAwayScore: 1 }),
      "next",
    ),
    "VS",
    "scheduled/next never shows interim",
  );

  // --- officialScoresOnly ---------------------------------------------------
  assert.equal(
    officialScoresOnly(score({ liveHomeScore: 5, liveAwayScore: 0 })),
    null,
    "live match has no official score even with interim",
  );
  assert.deepEqual(
    officialScoresOnly(score({ status: "completed", homeScore: 2, awayScore: 0 })),
    { home: 2, away: 0 },
  );
  assert.equal(
    officialScoresOnly(
      score({ status: "completed", liveHomeScore: 2, liveAwayScore: 0 }),
    ),
    null,
    "completed without official scores stays null (no promotion)",
  );
  assert.equal(
    isInterimScoreShown(score({ liveHomeScore: 1, liveAwayScore: 0 }), "live"),
    true,
  );
  assert.equal(
    isInterimScoreShown(
      score({ status: "completed", liveHomeScore: 1, liveAwayScore: 0 }),
      "completed",
    ),
    false,
  );

  // --- standings ignore interim --------------------------------------------
  const base = {
    homeExternalTeamId: null,
    awayExternalTeamId: null,
    status: "live",
    homeScore: null,
    awayScore: null,
    homeApplicationId: "a",
    awayApplicationId: "b",
  };
  const rows = computeGroupStandings(
    ["a", "b"],
    [
      {
        ...base,
        liveHomeScore: 5,
        liveAwayScore: 0,
      },
    ] as never,
  );
  assert(
    rows.every((row) => row.played === 0 && row.points === 0),
    "interim score on a live match must not count in standings",
  );

  // --- static wiring -------------------------------------------------------
  const displaySrc = read("src/lib/control/live-score-display.ts");
  assert(
    displaySrc.includes("INVARIANT") && displaySrc.includes("standings"),
    "display module documents interim ≠ official / standings invariant",
  );
  assert(
    !displaySrc.includes('from "@/lib/supabase') && !displaySrc.includes("server-only"),
    "display module is pure",
  );

  const cardSrc = read("src/components/live/LiveMatchCard.tsx");
  assert(
    cardSrc.includes("displayScoreForLiveCard"),
    "LiveMatchCard uses displayScoreForLiveCard",
  );

  const standingsSrc = read("src/lib/schedule/standings.ts");
  assert(
    !/liveHomeScore|liveAwayScore|live_home_score/.test(standingsSrc),
    "standings never read interim fields",
  );

  const qualifierSrc = read("src/lib/db/knockout-qualifier-fill.ts");
  assert(
    !/liveHomeScore|liveAwayScore|live_home_score/.test(qualifierSrc),
    "CL qualifier fill never reads interim fields",
  );

  const typesSrc = read("src/types/schedule.ts");
  for (const field of [
    "liveHomeScore",
    "liveAwayScore",
    "liveHomePenalties",
    "liveAwayPenalties",
    "actualStartedAt",
    "actualEndedAt",
    "pausedAt",
    "pauseTotalSeconds",
    "predictedKickoffAt",
    "rowVersion",
  ]) {
    assert(typesSrc.includes(field), `TournamentMatchRecord has ${field}`);
  }

  const dbSrc = read("src/lib/supabase/database.ts");
  for (const column of [
    "live_home_score",
    "live_away_score",
    "live_home_penalties",
    "live_away_penalties",
    "actual_started_at",
    "actual_ended_at",
    "paused_at",
    "pause_total_seconds",
    "predicted_kickoff_at",
    "row_version",
  ]) {
    assert(dbSrc.includes(column), `TournamentMatchRow has ${column}`);
  }

  const queriesSrc = read("src/lib/db/schedule-queries.ts");
  assert(
    queriesSrc.includes("row.row_version ?? 1"),
    "mapMatch defaults rowVersion to 1",
  );
  for (const mapping of [
    "liveHomeScore: row.live_home_score ?? null",
    "liveAwayScore: row.live_away_score ?? null",
    "pauseTotalSeconds: row.pause_total_seconds ?? 0",
    "predictedKickoffAt: row.predicted_kickoff_at ?? null",
  ]) {
    assert(queriesSrc.includes(mapping), `mapMatch maps ${mapping}`);
  }

  // helper score RPC must not touch official columns
  const migration = read(
    "supabase/migrations/20261206121000_release_7_1_helper_tokens.sql",
  );
  const setScoreBody = migration.slice(
    migration.indexOf("FUNCTION public.helper_set_live_score"),
    migration.indexOf("FUNCTION public.helper_start_match"),
  );
  assert(setScoreBody.length > 200, "helper_set_live_score body found");
  assert(
    !/(?<![a-z_])(home_score|away_score)\s*=/.test(setScoreBody),
    "helper_set_live_score never writes official home_score/away_score",
  );

  // Bambini: scoring action rejects, board hides score buttons
  const liveActions = read("src/lib/db/helper-live-actions.ts");
  assert(
    liveActions.includes("helperTournamentScoringEnabled") &&
      liveActions.includes('"bambini"'),
    "helper score action rejects Bambini",
  );
  const board = read("src/components/helper/HelperFieldBoard.tsx");
  assert(
    board.includes("scoringEnabled") && board.includes("Bambini-Modus"),
    "board hides score controls for Bambini",
  );
}
