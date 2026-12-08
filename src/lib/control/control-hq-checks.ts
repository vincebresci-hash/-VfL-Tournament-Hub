/**
 * Release 7.1A — static contract checks for Control HQ.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  buildControlHqModel,
  type BuildControlHqModelInput,
} from "@/lib/control/control-hq-model";
import type { TournamentMatchRecord } from "@/types/schedule";

const root = process.cwd();

function read(rel: string) {
  return readFileSync(join(root, rel), "utf8");
}

function sampleMatch(
  overrides: Partial<TournamentMatchRecord> & Pick<TournamentMatchRecord, "id">,
): TournamentMatchRecord {
  return {
    tournamentId: "t1",
    groupId: "g1",
    fieldId: "f1",
    homeApplicationId: "a1",
    awayApplicationId: "a2",
    scheduledAt: "2026-06-01T08:00:00.000Z",
    durationMinutes: 12,
    homeScore: null,
    awayScore: null,
    status: "scheduled",
    phase: "group",
    sortOrder: 1,
    round: null,
    nextMatchId: null,
    nextMatchSlot: null,
    loserNextMatchId: null,
    loserNextMatchSlot: null,
    decidedBy: "regular",
    homePenalties: null,
    awayPenalties: null,
    ...overrides,
  };
}

export function runControlHqContractChecks() {
  const modelSrc = read("src/lib/control/control-hq-model.ts");
  const pageSrc = read("src/app/admin/turniere/[id]/steuerung/page.tsx");
  const uiSrc = read("src/components/admin/control/TournamentControlHq.tsx");
  const chromeSrc = read("src/components/admin/TournamentAdminChrome.tsx");
  const refreshSrc = read("src/components/live/LiveAutoRefresh.tsx");
  const globalsSrc = read("src/app/globals.css");

  assert(
    modelSrc.includes("export function buildControlHqModel"),
    "control hq model export",
  );
  assert(
    !modelSrc.includes(".update(") && !modelSrc.includes("saveMatchResult"),
    "control hq model is read-only",
  );

  assert(pageSrc.includes("buildControlHqModel"), "steuerung page builds model");
  assert(pageSrc.includes('current="control"'), "steuerung sets chrome current");
  assert(
    pageSrc.includes("LiveAutoRefresh") || uiSrc.includes("LiveAutoRefresh"),
    "HQ uses LiveAutoRefresh transport",
  );

  assert(uiSrc.includes('data-control-hq="true"'), "HQ root marker");
  assert(uiSrc.includes("data-connection-panel"), "connection panel marker");

  const resultsPage = read("src/app/admin/turniere/[id]/ergebnisse/page.tsx");
  const quickSrc = read("src/components/admin/control/TournamentQuickControl.tsx");
  assert(resultsPage.includes("TournamentQuickControl"), "results hosts Schnellsteuerung");
  assert(resultsPage.includes("buildControlHqModel"), "results reuses HQ model");
  assert(quickSrc.includes('data-tournament-quick-control="true"'), "quick control marker");
  assert(quickSrc.includes("adminStartMatchAction"), "quick control starts matches");
  assert(quickSrc.includes("nextStartableMatchForField"), "quick control uses next-startable");
  assert(
    quickSrc.includes("resetMatchResultAction") &&
      quickSrc.includes("Spiel zurücksetzen") &&
      quickSrc.includes('data-quick-control-reset="true"') &&
      quickSrc.includes("ADMIN_LIVE_MATCH_RESET_CONFIRM"),
    "quick control reuses admin result-reset for live Spiel zurücksetzen",
  );

  const adminLiveMig = read(
    "supabase/migrations/20261206124000_release_7_1_admin_live_control.sql",
  );
  const fieldLockMig = read(
    "supabase/migrations/20261206125000_release_7_1_field_lock_empty.sql",
  );
  assert(adminLiveMig.includes("assert_field_has_no_other_live_match"), "one-active field guard");
  assert(adminLiveMig.includes("admin_start_match"), "admin start RPC");
  assert(adminLiveMig.includes("helper_start_match"), "helper start patched for field lock");
  assert(
    fieldLockMig.includes("FROM public.tournament_fields") &&
      fieldLockMig.includes("FOR UPDATE") &&
      fieldLockMig.includes("assert_field_has_no_other_live_match"),
    "empty-field start serializes via tournament_fields row lock",
  );
  assert(
    uiSrc.includes("md:grid-cols-2") || uiSrc.includes("lg:grid-cols-"),
    "responsive field grid",
  );
  assert(uiSrc.includes("fieldGridClass") || uiSrc.includes("data-field-count"), "dynamic field layout");
  assert(uiSrc.includes("data-control-progress") || uiSrc.includes("Turnierfortschritt"), "progress bar");
  assert(uiSrc.includes("Ligaphase"), "CL Ligaphase label");
  assert(!uiSrc.includes("Release 7.1"), "no Release 7.1 end-user label in Control HQ");
  assert(uiSrc.includes("brand-yellow") || uiSrc.includes("brand-blue"), "VfL brand classes");
  assert(modelSrc.includes("controlHqDisplayStatus") || uiSrc.includes("controlHqDisplayStatus"), "display status helper");
  const hintSrc = read("src/lib/control/migration-unavailable.ts");
  assert(
    pageSrc.includes("CONTROL_HQ_MIGRATION_UNAVAILABLE_MESSAGE") ||
      pageSrc.includes("MIGRATION_UNAVAILABLE_HINT") ||
      pageSrc.includes("Systemaktualisierung"),
    "user-facing migration hint",
  );
  assert(
    hintSrc.includes("Diese Funktion steht nach der nächsten Systemaktualisierung zur Verfügung.") &&
      !/Supabase SQL|SQL-Migration im Supabase/i.test(hintSrc),
    "central migration hint without technical DB tooling",
  );
  assert(!uiSrc.includes("Control HQ"), "no technical Control HQ label in end-user UI");

  assert(chromeSrc.includes('key: "control"'), "chrome nav control key");
  assert(chromeSrc.includes("/steuerung"), "chrome nav steuerung href");
  assert(chromeSrc.includes("Steuerung"), "chrome nav label");

  assert(refreshSrc.includes('data-live-transport='), "transport status attribute");
  assert(refreshSrc.includes("fallback"), "polling fallback state");

  assert(globalsSrc.includes("--brand-yellow"), "brand yellow token");
  assert(globalsSrc.includes("--brand-blue"), "brand blue token");

  const input: BuildControlHqModelInput = {
    tournamentId: "t1",
    mode: "groups-knockout",
    teamLabels: { a1: "Alpha", a2: "Beta", a3: "Gamma", a4: "Delta" },
    fields: [
      {
        id: "f1",
        tournamentId: "t1",
        name: "Feld 1",
        sortOrder: 1,
      },
      {
        id: "f2",
        tournamentId: "t1",
        name: "Feld 2",
        sortOrder: 2,
      },
    ],
    matches: [
      sampleMatch({
        id: "m-live",
        fieldId: "f1",
        status: "live",
        homeApplicationId: "a1",
        awayApplicationId: "a2",
        scheduledAt: "2026-06-01T07:00:00.000Z",
      }),
      sampleMatch({
        id: "m-next",
        fieldId: "f1",
        status: "scheduled",
        homeApplicationId: "a3",
        awayApplicationId: "a4",
        scheduledAt: "2026-06-01T07:15:00.000Z",
        sortOrder: 2,
      }),
      sampleMatch({
        id: "m-done",
        fieldId: "f2",
        status: "completed",
        homeApplicationId: "a1",
        awayApplicationId: "a3",
        homeScore: 2,
        awayScore: 1,
        scheduledAt: "2026-06-01T06:30:00.000Z",
        sortOrder: 0,
      }),
      sampleMatch({
        id: "m-open",
        fieldId: null,
        status: "scheduled",
        homeApplicationId: "a2",
        awayApplicationId: "a4",
        scheduledAt: "2026-06-01T08:00:00.000Z",
        sortOrder: 9,
      }),
    ],
  };

  const model = buildControlHqModel(input);
  assert.equal(model.metrics.total, 4);
  assert.equal(model.metrics.live, 1);
  assert.equal(model.metrics.scheduled, 2);
  assert.equal(model.metrics.completed, 1);
  assert.equal(model.metrics.unassignedField, 1);
  assert.equal(model.metrics.fieldsConfigured, 2);
  assert.equal(model.scoringEnabled, true);
  assert.equal(model.fields.length, 3, "two fields + unassigned board");
  assert.equal(model.fields[0]?.fieldName, "Feld 1");
  assert.equal(model.fields[0]?.current?.homeLabel, "Alpha");
  assert.equal(model.fields[0]?.upcoming[0]?.id, "m-next");
  assert.equal(model.fields[1]?.recentCompleted[0]?.officialScore, "2:1");
  assert.ok(model.fields.some((f) => f.fieldId == null));
  assert.equal(model.fields[0]?.current?.pausedAt, null);
  assert.equal(model.fields[0]?.current?.delayed, false);

  const delayedInput: BuildControlHqModelInput = {
    ...input,
    matches: [
      sampleMatch({
        id: "m-delayed",
        fieldId: "f1",
        status: "scheduled",
        scheduledAt: "2026-06-01T08:00:00.000Z",
        predictedKickoffAt: "2026-06-01T08:12:00.000Z",
      }),
      sampleMatch({
        id: "m-paused",
        fieldId: "f1",
        status: "live",
        scheduledAt: "2026-06-01T07:00:00.000Z",
        actualStartedAt: "2026-06-01T07:00:00.000Z",
        pausedAt: "2026-06-01T07:05:00.000Z",
        sortOrder: 2,
      }),
    ],
  };
  const delayedModel = buildControlHqModel(delayedInput);
  assert.equal(delayedModel.fields[0]?.upcoming[0]?.delayed, true);
  assert.ok(delayedModel.fields[0]?.current?.pausedAt);

  const bambini = buildControlHqModel({
    ...input,
    mode: "bambini-no-scoring",
  });
  assert.equal(bambini.scoringEnabled, false);
}
