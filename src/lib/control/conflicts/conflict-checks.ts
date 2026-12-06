/**
 * Release 7.1D — contract checks for the rule-based conflict detector,
 * solution proposals and the confirm-only apply path.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  detectConflicts,
  type ConflictMatchInput,
} from "@/lib/control/conflicts/detect-conflicts";
import {
  analyzeConflicts,
  proposeSolutions,
} from "@/lib/control/conflicts/propose-solutions";
import {
  planAssistantApply,
  previewAssistantSolution,
} from "@/lib/control/conflicts/apply-plan";
import type { ConflictIssue } from "@/lib/control/conflicts/types";

const root = process.cwd();

function read(rel: string) {
  return readFileSync(join(root, rel), "utf8");
}

const T0 = Date.parse("2026-06-06T08:00:00.000Z");
const at = (minutes: number) => new Date(T0 + minutes * 60_000).toISOString();

const FIELDS = [
  { id: "f1", name: "Feld 1" },
  { id: "f2", name: "Feld 2" },
  { id: "f3", name: "Feld 3" },
];

function match(
  overrides: Partial<ConflictMatchInput> & Pick<ConflictMatchInput, "id">,
): ConflictMatchInput {
  return {
    scheduledAt: at(0),
    durationMinutes: 10,
    status: "scheduled",
    actualStartedAt: null,
    actualEndedAt: null,
    pausedAt: null,
    pauseTotalSeconds: 0,
    fieldId: "f1",
    predictedKickoffAt: null,
    sortOrder: 0,
    rowVersion: 1,
    homeTeamId: null,
    awayTeamId: null,
    ...overrides,
  };
}

function find(issues: ConflictIssue[], kind: ConflictIssue["kind"]) {
  return issues.filter((issue) => issue.kind === kind);
}

export function runConflictContractChecks() {
  const now = at(-30);

  // --- critical: overlapping matches on the same field ---------------------
  const overlapMatches = [
    match({ id: "A", scheduledAt: at(0), sortOrder: 1 }),
    match({ id: "B", scheduledAt: at(5), sortOrder: 2 }),
    match({ id: "C", scheduledAt: at(5), fieldId: "f2", sortOrder: 3 }),
  ];
  const overlapIssues = detectConflicts({
    matches: overlapMatches,
    fields: FIELDS,
    nowIso: now,
  });
  const overlaps = find(overlapIssues, "field_overlap");
  assert.equal(overlaps.length, 1, "exactly one field overlap (A/B on f1)");
  assert.equal(overlaps[0]!.severity, "critical");
  assert.deepEqual(overlaps[0]!.matchIds, ["A", "B"]);
  assert.equal(overlaps[0]!.fieldId, "f1");
  assert.equal(overlapIssues[0]!.severity, "critical", "critical sorted first");

  // Back-to-back (touching) windows are NOT an overlap.
  const touching = detectConflicts({
    matches: [
      match({ id: "A", scheduledAt: at(0) }),
      match({ id: "B", scheduledAt: at(10) }),
    ],
    fields: FIELDS,
    nowIso: now,
  });
  assert.equal(find(touching, "field_overlap").length, 0, "touching is fine");

  // Live running into a scheduled slot on the same field is critical.
  const liveOverlap = detectConflicts({
    matches: [
      match({
        id: "L",
        status: "live",
        scheduledAt: at(0),
        actualStartedAt: at(0),
      }),
      match({ id: "S", scheduledAt: at(5) }),
    ],
    fields: FIELDS,
    nowIso: at(2),
  });
  assert.equal(find(liveOverlap, "field_overlap").length, 1, "live vs scheduled");

  // --- critical: team double-booked ----------------------------------------
  const teamIssues = detectConflicts({
    matches: [
      match({ id: "X", fieldId: "f2", homeTeamId: "t1", awayTeamId: "t2" }),
      match({ id: "Y", fieldId: "f3", homeTeamId: "t1", awayTeamId: "t3" }),
      match({ id: "Z", fieldId: "f1", homeTeamId: "t4", awayTeamId: "t5" }),
    ],
    fields: FIELDS,
    nowIso: now,
  });
  const doubles = find(teamIssues, "team_double_booked");
  assert.equal(doubles.length, 1);
  assert.equal(doubles[0]!.severity, "critical");
  assert.deepEqual(doubles[0]!.teamIds, ["t1"]);

  // --- critical: live match without field ----------------------------------
  const liveNoField = detectConflicts({
    matches: [
      match({
        id: "NF",
        status: "live",
        fieldId: null,
        actualStartedAt: at(0),
      }),
    ],
    fields: FIELDS,
    nowIso: at(1),
  });
  const missing = find(liveNoField, "live_missing_field");
  assert.equal(missing.length, 1);
  assert.equal(missing[0]!.severity, "critical");

  // --- warning: delay above threshold --------------------------------------
  const delayMatches = [
    match({
      id: "d-live",
      status: "live",
      scheduledAt: at(0),
      actualStartedAt: at(0),
      durationMinutes: 40,
    }),
    match({ id: "d-next", scheduledAt: at(10), sortOrder: 1 }),
  ];
  const delayIssues = detectConflicts({
    matches: delayMatches,
    fields: FIELDS,
    nowIso: at(5),
  });
  const delays = find(delayIssues, "delay_over_threshold");
  assert.equal(delays.length, 1, "delay of 30 min > 10 min threshold");
  assert.equal(delays[0]!.severity, "warning");
  assert.ok(delays[0]!.matchIds.includes("d-next"));

  const smallDelay = detectConflicts({
    matches: [
      match({ id: "s-live", status: "live", actualStartedAt: at(0), durationMinutes: 18 }),
      match({ id: "s-next", scheduledAt: at(10), sortOrder: 1 }),
    ],
    fields: FIELDS,
    nowIso: at(5),
  });
  assert.equal(
    find(smallDelay, "delay_over_threshold").length,
    0,
    "8 min delay is below threshold",
  );

  // --- warning: rest time below minimum ------------------------------------
  const restIssues = detectConflicts({
    matches: [
      match({ id: "R1", fieldId: "f1", scheduledAt: at(0), homeTeamId: "t1", awayTeamId: "t2" }),
      match({ id: "R2", fieldId: "f2", scheduledAt: at(15), homeTeamId: "t1", awayTeamId: "t3" }),
    ],
    fields: FIELDS,
    nowIso: now,
    settings: { minimumRestMinutes: 15 },
  });
  const rest = find(restIssues, "rest_time_below_minimum");
  assert.equal(rest.length, 1, "5 min rest < 15 min minimum");
  assert.equal(rest[0]!.severity, "warning");
  assert.equal(
    find(
      detectConflicts({
        matches: [
          match({ id: "R1", fieldId: "f1", scheduledAt: at(0), homeTeamId: "t1" }),
          match({ id: "R2", fieldId: "f2", scheduledAt: at(30), homeTeamId: "t1" }),
        ],
        fields: FIELDS,
        nowIso: now,
        settings: { minimumRestMinutes: 15 },
      }),
      "rest_time_below_minimum",
    ).length,
    0,
  );

  // --- warning: predicted end past soft deadline ---------------------------
  const deadlineIssues = detectConflicts({
    matches: [match({ id: "E1", scheduledAt: at(0) })],
    fields: FIELDS,
    nowIso: now,
    settings: { softDeadlineIso: at(5) },
  });
  const deadline = find(deadlineIssues, "predicted_end_after_deadline");
  assert.equal(deadline.length, 1);
  assert.equal(deadline[0]!.severity, "warning");
  assert.equal(
    find(
      detectConflicts({
        matches: [match({ id: "E1" })],
        fields: FIELDS,
        nowIso: now,
      }),
      "predicted_end_after_deadline",
    ).length,
    0,
    "no deadline provided → no warning",
  );

  // --- hints ----------------------------------------------------------------
  const hintIssues = detectConflicts({
    matches: [
      match({ id: "G1", scheduledAt: at(0) }),
      match({ id: "G2", scheduledAt: at(90), sortOrder: 1 }),
      match({ id: "U1", scheduledAt: at(20), fieldId: null, sortOrder: 2 }),
    ],
    fields: FIELDS,
    nowIso: now,
  });
  assert.equal(find(hintIssues, "large_gap")[0]?.severity, "hint");
  assert.equal(find(hintIssues, "unassigned_field_upcoming")[0]?.severity, "hint");

  // Determinism / purity.
  const snapshot = JSON.stringify(overlapMatches);
  const again = detectConflicts({ matches: overlapMatches, fields: FIELDS, nowIso: now });
  assert.deepEqual(
    again.map((i) => i.id),
    overlapIssues.map((i) => i.id),
    "deterministic ids",
  );
  assert.equal(JSON.stringify(overlapMatches), snapshot, "inputs not mutated");

  // --- proposals never touch live / completed / results / pairings ---------
  const mixed: ConflictMatchInput[] = [
    match({
      id: "done",
      status: "completed",
      scheduledAt: at(-60),
      actualStartedAt: at(-60),
      actualEndedAt: at(-50),
      homeTeamId: "t1",
      awayTeamId: "t2",
    }),
    match({
      id: "live",
      status: "live",
      scheduledAt: at(0),
      actualStartedAt: at(0),
      durationMinutes: 40,
      sortOrder: 1,
      homeTeamId: "t3",
      awayTeamId: "t4",
    }),
    match({ id: "s1", scheduledAt: at(10), sortOrder: 2, homeTeamId: "t5", awayTeamId: "t6" }),
    match({ id: "s2", scheduledAt: at(20), sortOrder: 3, homeTeamId: "t7", awayTeamId: "t8" }),
    match({ id: "x", status: "cancelled", scheduledAt: at(10), sortOrder: 4 }),
  ];
  const analysis = analyzeConflicts({
    matches: mixed,
    fields: FIELDS,
    nowIso: at(5),
    settings: { minimumRestMinutes: 15 },
  });
  assert.ok(analysis.proposals.length > 0, "proposals exist");
  const protectedIds = new Set(["done", "live", "x"]);
  let sawApplicable = false;
  for (const proposal of analysis.proposals) {
    assert.deepEqual(
      Object.keys(proposal.impact).sort(),
      ["affectedMatchIds", "entries"],
      "impact preview fields",
    );
    for (const change of proposal.changes) {
      assert.ok(
        !protectedIds.has(change.matchId),
        `proposal ${proposal.id} must not touch ${change.matchId}`,
      );
      // Pairings / results are not even representable in a change.
      assert.deepEqual(Object.keys(change).sort(), [
        "fromFieldId",
        "fromPredictedKickoffAt",
        "fromScheduledAt",
        "matchId",
        "rowVersion",
        "toFieldId",
        "toPredictedKickoffAt",
        "toScheduledAt",
      ]);
      if (proposal.action !== "assign_field") {
        assert.equal(change.toFieldId, change.fromFieldId, "field unchanged");
      }
      if (proposal.action !== "confirm_reschedule_scheduled") {
        assert.equal(change.toScheduledAt, change.fromScheduledAt, "plan unchanged");
      }
    }
    for (const id of proposal.impact.affectedMatchIds) {
      assert.ok(!protectedIds.has(id));
    }
    if (proposal.action === "flag_for_admin") {
      assert.equal(proposal.applicable, false);
      assert.equal(proposal.changes.length, 0);
    } else if (proposal.applicable) {
      sawApplicable = true;
    }
  }
  assert.ok(sawApplicable, "at least one applicable proposal in delay scenario");
  const predictOnly = analysis.proposals.find(
    (p) => p.action === "set_predicted_kickoffs",
  );
  assert.ok(predictOnly, "predict-only proposal for delayed field");
  assert.ok(
    predictOnly!.impact.affectedMatchIds.includes("s1") &&
      predictOnly!.impact.entries.every((e) => e.to != null),
    "impact lists affected scheduled matches with target times",
  );

  // --- assign_field: only with exactly one free field ----------------------
  const unassigned = match({ id: "U", fieldId: null, scheduledAt: at(10) });
  const oneFree = analyzeConflicts({
    matches: [
      unassigned,
      match({ id: "b1", fieldId: "f1", scheduledAt: at(10), sortOrder: 1 }),
      match({ id: "b2", fieldId: "f2", scheduledAt: at(10), sortOrder: 2 }),
    ],
    fields: FIELDS,
    nowIso: now,
  });
  const assign = oneFree.proposals.find((p) => p.action === "assign_field");
  assert.ok(assign, "single free field → assign proposal");
  assert.equal(assign!.changes[0]!.toFieldId, "f3");
  assert.equal(assign!.changes[0]!.fromFieldId, null);

  const manyFree = analyzeConflicts({
    matches: [unassigned],
    fields: FIELDS,
    nowIso: now,
  });
  assert.equal(
    manyFree.proposals.some((p) => p.action === "assign_field"),
    false,
    "several free fields → no guess",
  );

  // --- apply planner: confirm flag + revalidation --------------------------
  const base = {
    matches: mixed,
    fields: FIELDS,
    nowIso: at(5),
    settings: { minimumRestMinutes: 15 },
  };
  const target = predictOnly!;

  for (const bad of [false, undefined, "true", 1, null]) {
    const rejected = planAssistantApply({
      ...base,
      solutionId: target.id,
      fingerprint: target.fingerprint,
      confirmed: bad,
    });
    assert.equal(rejected.ok, false);
    assert.equal(
      rejected.ok === false ? rejected.code : null,
      "confirm-required",
      `confirmed=${String(bad)} rejected`,
    );
  }

  const planned = planAssistantApply({
    ...base,
    solutionId: target.id,
    fingerprint: target.fingerprint,
    confirmed: true,
  });
  assert.equal(planned.ok, true);
  if (planned.ok) {
    assert.equal(planned.action, "set_predicted_kickoffs");
    for (const write of planned.writes) {
      assert.equal(write.patch.kind, "predicted");
      assert.deepEqual(Object.keys(write.patch).sort(), [
        "kind",
        "predicted_kickoff_at",
      ]);
      assert.ok(!protectedIds.has(write.matchId));
    }
  }

  // Stale preview (row_version changed since preview) → rejected.
  const stale = planAssistantApply({
    ...base,
    matches: mixed.map((m) => (m.id === "s1" ? { ...m, rowVersion: 2 } : m)),
    solutionId: target.id,
    fingerprint: target.fingerprint,
    confirmed: true,
  });
  assert.equal(stale.ok, false);
  assert.equal(stale.ok === false ? stale.code : null, "stale");

  // Resolved conflict (match started meanwhile) → solution no longer exists.
  const resolved = planAssistantApply({
    ...base,
    matches: mixed.map((m) =>
      m.id === "live" ? { ...m, status: "completed" as const, actualEndedAt: at(6) } : m,
    ),
    solutionId: target.id,
    fingerprint: target.fingerprint,
    confirmed: true,
  });
  assert.equal(resolved.ok, false);

  // flag_for_admin can never be applied.
  const flag = analysis.proposals.find((p) => p.action === "flag_for_admin")!;
  const flagged = planAssistantApply({
    ...base,
    solutionId: flag.id,
    fingerprint: flag.fingerprint,
    confirmed: true,
  });
  assert.equal(flagged.ok, false);
  assert.equal(flagged.ok === false ? flagged.code : null, "forbidden-action");

  // Unknown solution ids are rejected, previews revalidate.
  assert.equal(
    previewAssistantSolution({ ...base, solutionId: "nope::set_predicted_kickoffs" }).ok,
    false,
  );
  assert.equal(previewAssistantSolution({ ...base, solutionId: target.id }).ok, true);

  // proposeSolutions is exported and pure.
  assert.deepEqual(
    proposeSolutions({
      issues: analysis.issues,
      matches: mixed,
      fields: FIELDS,
      nowIso: at(5),
    }).map((p) => p.id),
    analysis.proposals.map((p) => p.id),
  );

  runSourceContractChecks();
}

function runSourceContractChecks() {
  const action = read("src/lib/db/control-assistant-actions.ts");
  assert.match(action, /^"use server";/);
  assert.match(action, /export async function previewAssistantSolutionAction/);
  assert.match(action, /export async function applyAssistantSolutionAction/);
  assert.match(action, /requireScheduleManage/);

  // No apply without confirmed: true, checked before any I/O.
  assert.match(action, /confirmed !== true/);
  assert.ok(
    action.indexOf("confirmed !== true") <
      action.indexOf("await requireScheduleManage()", action.indexOf("applyAssistantSolutionAction")),
    "confirm check runs first in apply",
  );

  // Revalidation (re-detect) is part of both preview and apply.
  assert.match(action, /Revalidate/i);
  assert.match(action, /loadFreshContext/);
  assert.match(action, /previewAssistantSolution\(/);
  assert.match(action, /planAssistantApply\(/);

  // Guards on every write.
  assert.match(action, /\.eq\("status", "scheduled"\)/);
  assert.match(action, /\.eq\("row_version", write\.expectedVersion\)/);
  assert.match(action, /\.is\("field_id", null\)/);
  assert.match(action, /tournament_control_audit/);

  // Never writes pairings, results, status or knockout links.
  for (const forbidden of [
    "home_application_id",
    "away_application_id",
    "home_external_team_id",
    "away_external_team_id",
    "home_score",
    "away_score",
    "home_penalties",
    "away_penalties",
    "decided_by",
    "next_match_id",
    "loser_next_match_id",
    "actual_started_at",
    "actual_ended_at",
    "live_home_score",
    "live_away_score",
  ]) {
    assert.ok(
      !action.includes(forbidden),
      `assistant action must not reference ${forbidden}`,
    );
  }
  assert.ok(!/\.delete\(/.test(action), "no deletes");
  assert.ok(!/status: "(completed|live)"/.test(action), "never sets match status");

  // Allowed actions are exactly the three safe ones.
  const types = read("src/lib/control/conflicts/types.ts");
  assert.match(types, /APPLICABLE_SOLUTION_ACTIONS[\s\S]*?"set_predicted_kickoffs"[\s\S]*?"confirm_reschedule_scheduled"[\s\S]*?"assign_field"/);

  const plan = read("src/lib/control/conflicts/apply-plan.ts");
  assert.match(plan, /input\.confirmed !== true/);
  assert.match(plan, /previewAssistantSolution\(input\)/);
  assert.match(plan, /match\.status !== "scheduled"/);
  assert.match(plan, /match\.fieldId != null/);

  const propose = read("src/lib/control/conflicts/propose-solutions.ts");
  assert.match(propose, /match\?\.status === "scheduled"/);

  const panel = read("src/components/admin/control/ControlAssistantPanel.tsx");
  assert.match(panel, /data-assistant-confirm/);
  assert.match(panel, /type="checkbox"/);
  assert.match(panel, /disabled=\{\s*pending \|\| locked \|\| !confirmed/);
  assert.match(panel, /applyAssistantSolutionAction/);
  assert.match(panel, /previewAssistantSolutionAction/);
  assert.match(panel, /data-assistant-error/);
  assert.match(panel, /data-assistant-success/);

  const page = read("src/app/admin/turniere/[id]/steuerung/page.tsx");
  assert.match(page, /ControlAssistantPanel/);
}
