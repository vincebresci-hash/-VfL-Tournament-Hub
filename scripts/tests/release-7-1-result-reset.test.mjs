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
  if (!board.includes("RESULT_RESET_MIGRATION_UNAVAILABLE_MESSAGE") || !board.includes("canResetResults")) {
    throw new Error("results board must gate reset UI when migration is missing");
  }
  if (/Supabase SQL|SQL-Migration im Supabase/i.test(board)) {
    throw new Error("results board must not show technical DB tooling hints");
  }

  if (!actions.includes("RESULT_RESET_MIGRATION_UNAVAILABLE_MESSAGE") || !actions.includes("isResultResetReady")) {
    throw new Error("result-reset actions must probe readiness and use user-facing migration hint");
  }
  if (/Supabase SQL|SQL-Migration im Supabase/i.test(actions)) {
    throw new Error("result-reset actions must not leak technical DB tooling hints");
  }

  const page = readFileSync(
    path.join(repoRoot, "src/app/admin/turniere/[id]/ergebnisse/page.tsx"),
    "utf8",
  );
  if (!page.includes("canResetResults={resultResetReady}") || !page.includes("isResultResetReady")) {
    throw new Error("ergebnisse page must pass canResetResults from readiness probe");
  }

  const hints = readFileSync(
    path.join(repoRoot, "src/lib/control/migration-unavailable.ts"),
    "utf8",
  );
  if (
    !hints.includes("Diese Funktion steht nach der nächsten Systemaktualisierung zur Verfügung.") ||
    /Supabase SQL|SQL-Migration im Supabase/i.test(hints)
  ) {
    throw new Error("central migration-unavailable hints must cover result-reset without technical DB tooling");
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
