import test from "node:test";
import { runResultResetChecks } from "../../src/lib/control/result-reset-checks.ts";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

test("release-7.1G result reset planning", () => {
  runResultResetChecks();
});

test("release-7.1G reset migration and actions exist (contract only)", () => {
  const migration = readFileSync(
    path.join(repoRoot, "supabase/migrations/20261206123000_release_7_1_result_reset.sql"),
    "utf8",
  );
  if (!migration.includes("reset_match_result_to_unplayed")) {
    throw new Error("missing single-match reset RPC");
  }
  if (!migration.includes("reset_tournament_results_to_unplayed")) {
    throw new Error("missing full tournament reset RPC");
  }
  if (!migration.includes("has_rbac_permission('results.manage')")) {
    throw new Error("reset RPCs must require results.manage");
  }
  if (!/status = 'scheduled'/.test(migration) || /home_score = 0/.test(migration)) {
    throw new Error("reset must go to unplayed (scheduled/null), never 0:0");
  }

  const actions = readFileSync(path.join(repoRoot, "src/lib/db/result-reset-actions.ts"), "utf8");
  if (!actions.includes("requireResultsManage")) {
    throw new Error("actions must use results.manage");
  }
  if (!actions.includes("cascadeConfirmed")) {
    throw new Error("actions must support cascade confirm");
  }

  const board = readFileSync(
    path.join(repoRoot, "src/components/admin/TournamentResultsBoard.tsx"),
    "utf8",
  );
  if (board.includes('teamLabel(teamLabels, match.homeApplicationId, "Heim")')) {
    throw new Error("false Heim placeholder must be removed");
  }
  if (!board.includes("matchSideParticipantId") || !board.includes("resetMatchResultAction")) {
    throw new Error("results board must use participant ids and reset actions");
  }

  // Runtime BEFORE/AFTER coverage lives in disposable PG + Playwright, not here.
  const pgRuntime = readFileSync(
    path.join(repoRoot, "supabase/tests/release_7_1_result_reset.sql"),
    "utf8",
  );
  if (!pgRuntime.includes("app.disposable_competition_test")) {
    throw new Error("PG runtime suite must refuse non-disposable clusters");
  }
  if (/ogopebvpojuvheimzged|supabase\.co/i.test(pgRuntime)) {
    throw new Error("PG runtime suite must never target prod/hosted Supabase");
  }
  if (!pgRuntime.includes("standings before single reset") || !pgRuntime.includes("full reset preserves")) {
    throw new Error("PG runtime suite must compare before/after values");
  }
  const e2e = readFileSync(path.join(repoRoot, "e2e/release-7-1-result-reset.spec.ts"), "utf8");
  if (!e2e.includes("Alle Ergebnisse zurücksetzen") || !e2e.includes("dialog")) {
    throw new Error("Playwright E2E must cover full reset + confirmation dialogs");
  }
});
