import assert from "node:assert/strict";
import test from "node:test";
import { publicTournamentCardBadges } from "@/lib/public-application-state";

const APPLICATION_STATES = ["coming-soon", "open", "waitlist", "closed"];
const TOURNAMENT_STATUSES = ["coming-soon", "active", "full", "completed"];

test("an active tournament shows only the deadline-aware application badge", () => {
  // Regression for the E2 contradiction: active + passed deadline must NOT show
  // a tournament "Bewerbung offen" badge next to the "Bewerbung geschlossen" one.
  const closed = publicTournamentCardBadges("active", "closed");
  assert.deepEqual(closed, [{ kind: "application", state: "closed" }]);

  const open = publicTournamentCardBadges("active", "open");
  assert.deepEqual(open, [{ kind: "application", state: "open" }]);

  const waitlist = publicTournamentCardBadges("active", "waitlist");
  assert.deepEqual(waitlist, [{ kind: "application", state: "waitlist" }]);
});

test("non-active statuses show the status badge plus a non-contradicting application badge", () => {
  assert.deepEqual(publicTournamentCardBadges("full", "waitlist"), [
    { kind: "status", status: "full" },
    { kind: "application", state: "waitlist" },
  ]);
  // completed never duplicates a "Bewerbung geschlossen" application badge.
  assert.deepEqual(publicTournamentCardBadges("completed", "closed"), [
    { kind: "status", status: "completed" },
  ]);
});

test("no card ever shows an active status badge together with a closed application badge", () => {
  for (const status of TOURNAMENT_STATUSES) {
    for (const state of APPLICATION_STATES) {
      const badges = publicTournamentCardBadges(status, state);
      const hasActiveStatus = badges.some(
        (b) => b.kind === "status" && b.status === "active",
      );
      const hasClosedApplication = badges.some(
        (b) => b.kind === "application" && b.state === "closed",
      );
      assert.ok(
        !(hasActiveStatus && hasClosedApplication),
        `contradiction for ${status}/${state}`,
      );
      // At least one badge is always present.
      assert.ok(badges.length >= 1, `no badge for ${status}/${state}`);
    }
  }
});
