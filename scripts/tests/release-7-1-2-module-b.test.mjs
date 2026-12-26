/**
 * Release 7.1.2 Module B — readiness evaluator tests.
 * Isolated; no DB writes; no helper tokens.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  computeReadinessPercent,
  deriveOverallReadiness,
  evaluateTournamentReadiness,
  READINESS_STATUS_LABELS,
  unknownTournamentReadiness,
} from "@/lib/admin/tournament-readiness.ts";

const NOW = "2026-12-20T10:00:00.000Z";
const TODAY = "2026-12-20";

function baseInput(overrides = {}) {
  return {
    tournamentId: "tid",
    slug: "cup",
    status: "active",
    date: "2026-12-29",
    archivedAt: null,
    maxTeams: 2,
    entryFee: "15 €",
    livePublishedAt: "2026-12-18T10:00:00.000Z",
    minimumRestMinutes: 0,
    todayIso: TODAY,
    nowIso: NOW,
    confirmedTeams: 2,
    confirmedTeamsState: "ok",
    confirmedExternalWithoutApplication: 0,
    acceptedPayments: [
      { applicationId: "a1", paymentStatus: "paid" },
      { applicationId: "a2", paymentStatus: "paid" },
    ],
    paymentsState: "ok",
    matches: [
      {
        id: "m1",
        status: "scheduled",
        fieldId: "f1",
        scheduledAt: "2026-12-29T13:00:00.000Z",
        durationMinutes: 12,
        homeApplicationId: "a1",
        awayApplicationId: "a2",
        homeExternalTeamId: null,
        awayExternalTeamId: null,
        actualStartedAt: null,
        actualEndedAt: null,
        pausedAt: null,
        pauseTotalSeconds: 0,
        predictedKickoffAt: null,
        sortOrder: 1,
        rowVersion: 1,
      },
    ],
    matchesState: "ok",
    fields: [{ id: "f1", name: "Feld 1" }],
    fieldsState: "ok",
    helpers: [
      {
        expiresAt: "2026-12-30T20:00:00.000Z",
        revokedAt: null,
        fieldIds: ["f1"],
      },
    ],
    helpersState: "ok",
    communications: [
      {
        type: "tournament-info",
        status: "sent",
        sentAt: "2026-12-10T10:00:00.000Z",
        sentCount: 2,
      },
    ],
    communicationsState: "ok",
    ...overrides,
  };
}

test("status labels are the approved German set — no invented codes", () => {
  assert.equal(READINESS_STATUS_LABELS.ready, "Bereit");
  assert.equal(READINESS_STATUS_LABELS.attention, "Handlungsbedarf");
  assert.equal(READINESS_STATUS_LABELS.blocked, "Kritischer Fehler");
  assert.equal(READINESS_STATUS_LABELS.unknown, "Nicht geprüft");
  assert.equal(READINESS_STATUS_LABELS.na, "Nicht zutreffend");
});

test("complete fixture evaluates to Bereit", () => {
  const result = evaluateTournamentReadiness(baseInput());
  assert.equal(result.overall, "ready");
  assert.equal(result.overallLabel, "Bereit");
  assert.equal(result.percent, 100);
  assert.equal(result.issues.length, 0);
});

test("unknown is never treated as passed", () => {
  const result = evaluateTournamentReadiness(
    baseInput({
      helpers: null,
      helpersState: "missing",
    }),
  );
  const helpers = result.checks.find((item) => item.id === "helpers");
  assert.equal(helpers?.status, "unknown");
  assert.notEqual(result.overall, "ready");
  assert.equal(result.overall, "unknown");
  assert.ok(result.percent != null && result.percent < 100);
});

test("N/A is excluded from percent", () => {
  const withoutFee = evaluateTournamentReadiness(
    baseInput({
      entryFee: null,
      acceptedPayments: [],
    }),
  );
  const payment = withoutFee.checks.find((item) => item.id === "payment");
  assert.equal(payment?.status, "na");
  const counted = withoutFee.checks.filter((item) => item.status !== "na");
  const passed = counted.filter((item) => item.status === "ready").length;
  assert.equal(withoutFee.percent, Math.round((passed / counted.length) * 100));
  assert.equal(withoutFee.overall, "ready");
});

test("critical errors are not hidden by a high percent", () => {
  const result = evaluateTournamentReadiness(
    baseInput({
      matches: [
        {
          id: "m1",
          status: "scheduled",
          fieldId: "f1",
          scheduledAt: "2026-12-29T13:00:00.000Z",
          durationMinutes: 20,
          homeApplicationId: "a1",
          awayApplicationId: "a2",
          homeExternalTeamId: null,
          awayExternalTeamId: null,
          actualStartedAt: null,
          actualEndedAt: null,
          pausedAt: null,
          pauseTotalSeconds: 0,
          predictedKickoffAt: null,
          sortOrder: 1,
          rowVersion: 1,
        },
        {
          id: "m2",
          status: "scheduled",
          fieldId: "f1",
          scheduledAt: "2026-12-29T13:05:00.000Z",
          durationMinutes: 20,
          homeApplicationId: "a3",
          awayApplicationId: "a4",
          homeExternalTeamId: null,
          awayExternalTeamId: null,
          actualStartedAt: null,
          actualEndedAt: null,
          pausedAt: null,
          pauseTotalSeconds: 0,
          predictedKickoffAt: null,
          sortOrder: 2,
          rowVersion: 1,
        },
      ],
      confirmedTeams: 4,
      maxTeams: 4,
      acceptedPayments: [
        { applicationId: "a1", paymentStatus: "paid" },
        { applicationId: "a2", paymentStatus: "paid" },
        { applicationId: "a3", paymentStatus: "paid" },
        { applicationId: "a4", paymentStatus: "paid" },
      ],
    }),
  );
  const conflicts = result.checks.find((item) => item.id === "conflicts");
  assert.equal(conflicts?.status, "blocked");
  assert.equal(result.overall, "blocked");
  assert.equal(result.overallLabel, "Kritischer Fehler");
  assert.ok(result.percent != null && result.percent >= 80);
  assert.equal(
    deriveOverallReadiness(result.checks),
    "blocked",
    "blocked wins even if most checks pass",
  );
});

test("missing data stays unknown — never a fake green", () => {
  const result = evaluateTournamentReadiness(
    baseInput({
      matches: null,
      matchesState: "missing",
      confirmedTeams: null,
      confirmedTeamsState: "missing",
    }),
  );
  assert.equal(result.overall, "unknown");
  assert.notEqual(result.overall, "ready");
  assert.ok(result.checks.some((item) => item.status === "unknown"));
  const fallback = unknownTournamentReadiness("tid");
  assert.equal(fallback.overall, "unknown");
  assert.equal(fallback.percent, null);
});

test("computeReadinessPercent ignores N/A and does not count unknown as pass", () => {
  assert.equal(
    computeReadinessPercent([
      { id: "capacity", label: "c", status: "ready", detail: "", href: "/", hrefLabel: "x" },
      { id: "payment", label: "p", status: "na", detail: "", href: "/", hrefLabel: "x" },
      { id: "helpers", label: "h", status: "unknown", detail: "", href: "/", hrefLabel: "x" },
    ]),
    50,
  );
});

test("loader batches by tournament ids and surfaces are wired", () => {
  const root = process.cwd();
  const loader = readFileSync(
    join(root, "src/lib/db/tournament-readiness-queries.ts"),
    "utf8",
  );
  assert(loader.includes('.in("id", ids)'));
  assert(loader.includes('.in("tournament_id", ids)'));
  assert(!loader.includes(".insert("));
  assert(!loader.includes(".update("));
  assert(!loader.includes(".delete("));
  for (const file of [
    "src/app/admin/page.tsx",
    "src/app/admin/turniere/page.tsx",
    "src/app/admin/steuerung/page.tsx",
  ]) {
    const source = readFileSync(join(root, file), "utf8");
    assert(source.includes("listTournamentReadiness"), `${file} loads readiness`);
  }
});
