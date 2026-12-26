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
  hasConfiguredEntryFee,
  READINESS_STATUS_LABELS,
  readinessChipText,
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
    helperServiceConfigured: true,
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
  assert.equal(
    result.checks.find((item) => item.id === "info_sent")?.label,
    "Turnierinformationen versendet",
  );
});

test("unknown is never treated as passed", () => {
  const result = evaluateTournamentReadiness(
    baseInput({
      helpers: null,
      helpersState: "missing",
    }),
  );
  const helpers = result.checks.find((item) => item.id === "helpers");
  const helperQr = result.checks.find((item) => item.id === "helper_qr");
  assert.equal(helpers?.status, "unknown");
  assert.equal(helperQr?.status, "unknown");
  assert.notEqual(result.overall, "ready");
  assert.equal(result.overall, "unknown");
  assert.equal(result.percent, 100, "unknown checks are not scored as defects");
  assert.equal(readinessChipText(result), "100% · Nicht geprüft");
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
  const counted = withoutFee.checks.filter(
    (item) => item.status !== "na" && item.status !== "unknown",
  );
  const passed = counted.filter((item) => item.status === "ready").length;
  assert.equal(withoutFee.percent, Math.round((passed / counted.length) * 100));
  assert.equal(withoutFee.overall, "ready");
  assert.equal(hasConfiguredEntryFee(null), false);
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

test("computeReadinessPercent ignores N/A and unknown", () => {
  assert.equal(
    computeReadinessPercent([
      { id: "capacity", label: "c", status: "ready", detail: "", href: "/", hrefLabel: "x" },
      { id: "payment", label: "p", status: "na", detail: "", href: "/", hrefLabel: "x" },
      { id: "helpers", label: "h", status: "unknown", detail: "", href: "/", hrefLabel: "x" },
    ]),
    100,
  );
});

test("missing helpers do not also fail helper QR", () => {
  const result = evaluateTournamentReadiness(
    baseInput({
      helpers: [],
    }),
  );
  const helpers = result.checks.find((item) => item.id === "helpers");
  const helperQr = result.checks.find((item) => item.id === "helper_qr");
  const publicQr = result.checks.find((item) => item.id === "public_qr");
  assert.equal(helpers?.status, "attention");
  assert.equal(helperQr?.status, "na");
  assert.equal(publicQr?.status, "ready");
  const counted = result.checks.filter(
    (item) => item.status !== "na" && item.status !== "unknown",
  );
  const helperQrCounted = counted.some((item) => item.id === "helper_qr");
  assert.equal(helperQrCounted, false);
});

test("public QR and helper QR are separate checks", () => {
  const result = evaluateTournamentReadiness(baseInput({ livePublishedAt: null }));
  assert.equal(result.checks.find((item) => item.id === "public_qr")?.status, "attention");
  assert.equal(result.checks.find((item) => item.id === "helper_qr")?.status, "ready");
});

test("preview service gap is unknown, not a proven missing helper access", () => {
  const result = evaluateTournamentReadiness(
    baseInput({
      helpers: null,
      helpersState: "missing",
      helperServiceConfigured: false,
    }),
  );
  const helpers = result.checks.find((item) => item.id === "helpers");
  assert.equal(helpers?.status, "unknown");
  assert.match(helpers?.detail ?? "", /Dienstkonfiguration fehlt/);
  assert.notEqual(helpers?.status, "attention");
});

test("readable tokens still score missing helper access on Preview", () => {
  const result = evaluateTournamentReadiness(
    baseInput({
      helpers: [],
      helperServiceConfigured: false,
    }),
  );
  assert.equal(result.checks.find((item) => item.id === "helpers")?.status, "attention");
});

test("open application fees stay Handlungsbedarf even with external teams", () => {
  const result = evaluateTournamentReadiness(
    baseInput({
      confirmedExternalWithoutApplication: 2,
      acceptedPayments: [
        { applicationId: "a1", paymentStatus: "pending" },
        { applicationId: "a2", paymentStatus: "paid" },
      ],
    }),
  );
  assert.equal(result.checks.find((item) => item.id === "payment")?.status, "attention");
  assert.equal(result.overall, "attention");
  assert.ok(result.percent != null);
  assert.match(readinessChipText(result), /% · Handlungsbedarf/);
});

test("loader batches by tournament ids and surfaces are wired", () => {
  const root = process.cwd();
  const loader = readFileSync(
    join(root, "src/lib/db/tournament-readiness-queries.ts"),
    "utf8",
  );
  assert(loader.includes('.in("id", ids)'));
  assert(loader.includes('.in("tournament_id", ids)'));
  assert(loader.includes(".range("));
  assert(loader.includes("isHelperServiceConfigured"));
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
  const panel = readFileSync(
    join(root, "src/components/admin/TournamentReadinessPanel.tsx"),
    "utf8",
  );
  assert(panel.includes("progressbar"));
  assert(panel.includes("Offene Punkte"));
  assert(panel.includes("data-readiness-panel"));
  assert(panel.includes("--readiness-card"));
  assert(panel.includes("info_sent"));
  assert(panel.includes("bewertete Kriterien erfüllt"));
  const css = readFileSync(join(root, "src/app/globals.css"), "utf8");
  assert(css.includes("[data-readiness-panel=\"true\"]"));
  assert(css.includes("--readiness-card: #ffffff"));
  assert(css.includes("--readiness-ink: var(--ink)"));
  assert(css.includes("[data-admin-theme=\"dark\"] [data-readiness-panel=\"true\"]"));
  assert(!css.includes("--readiness-card: var(--helper-card)"));
  assert(!css.includes("[data-readiness-panel=\"true\"] {\n    --helper-card: #121926"));
  assert(panel.includes("var(--readiness-card)"));
  assert(!panel.includes("bg-[#121926]"));
  assert(!panel.includes("bg-navy"));
  const evaluator = readFileSync(
    join(root, "src/lib/admin/tournament-readiness.ts"),
    "utf8",
  );
  assert(evaluator.includes("Turnierinformationen versendet"));
  assert(evaluator.includes("Öffentlicher QR-Code"));
  assert(evaluator.includes("Geschützter Helfer-QR-Code"));
});

test("percent equals passed/counted across all 11 criteria", () => {
  const result = evaluateTournamentReadiness(baseInput());
  assert.equal(result.checks.length, 11);
  assert.equal(
    result.checks.find((item) => item.id === "info_sent")?.label,
    "Turnierinformationen versendet",
  );
  const counted = result.checks.filter(
    (item) => item.status !== "na" && item.status !== "unknown",
  );
  const passed = counted.filter((item) => item.status === "ready");
  assert.equal(result.countedChecks, counted.length);
  assert.equal(result.passedChecks, passed.length);
  assert.equal(result.percent, Math.round((passed.length / counted.length) * 100));
  assert.ok(result.checks.every((item) => item.href && item.hrefLabel));
});
