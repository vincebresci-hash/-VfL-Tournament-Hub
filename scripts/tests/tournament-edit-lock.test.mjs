import assert from "node:assert/strict";
import test from "node:test";
import {
  TOURNAMENT_ARCHIVED_EDIT_LOCK_REASON,
  TOURNAMENT_COMPLETED_EDIT_LOCK_REASON,
  isTournamentCompetitionLocked,
  tournamentCompetitionEditLock,
} from "@/lib/schedule/tournament-edit-lock";

test("active, coming-soon and full tournaments are editable", () => {
  for (const status of ["coming-soon", "active", "full", null, undefined]) {
    const lock = tournamentCompetitionEditLock({ status });
    assert.equal(lock.locked, false, `status=${status}`);
    assert.equal(lock.reason, null);
  }
});

test("a completed tournament is locked with the reopen hint", () => {
  const lock = tournamentCompetitionEditLock({ status: "completed" });
  assert.equal(lock.locked, true);
  assert.equal(lock.reason, TOURNAMENT_COMPLETED_EDIT_LOCK_REASON);
  assert.equal(isTournamentCompetitionLocked({ status: "completed" }), true);
});

test("a completed lifecycle_state locks even if marketing status lags", () => {
  const lock = tournamentCompetitionEditLock({ status: "active", lifecycleState: "completed" });
  assert.equal(lock.locked, true);
  assert.equal(lock.reason, TOURNAMENT_COMPLETED_EDIT_LOCK_REASON);
});

test("non-completed lifecycle states do not lock", () => {
  for (const lifecycleState of ["setup", "group_stage", "knockout_stage", null]) {
    assert.equal(
      tournamentCompetitionEditLock({ status: "active", lifecycleState }).locked,
      false,
      `lifecycle=${lifecycleState}`,
    );
  }
});

test("an archived tournament is locked regardless of status", () => {
  const lock = tournamentCompetitionEditLock({ status: "active", archivedAt: "2026-12-03T00:00:00Z" });
  assert.equal(lock.locked, true);
  assert.equal(lock.reason, TOURNAMENT_ARCHIVED_EDIT_LOCK_REASON);
});

test("archived takes precedence over completed in the reason", () => {
  const lock = tournamentCompetitionEditLock({
    status: "completed",
    archivedAt: "2026-12-03T00:00:00Z",
  });
  assert.equal(lock.locked, true);
  assert.equal(lock.reason, TOURNAMENT_ARCHIVED_EDIT_LOCK_REASON);
});
