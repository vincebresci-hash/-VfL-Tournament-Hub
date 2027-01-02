/**
 * Release 7.1E — contract + leak checks for live messages.
 *
 * Behaviour: sanitizer, validation, audience visibility (public vs helper vs
 * field), delay draft builder. Source contracts: migration RLS, the public
 * query/page can never select or render helper/field audiences, admin actions
 * are RBAC-gated and never auto-publish.
 */

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  sanitizeLiveMessageBody,
  sanitizeLiveMessageTitle,
  validateLiveMessageInput,
} from "@/lib/control/live-message-sanitize";
import {
  isPubliclyVisible,
  isVisibleToHelper,
  selectHelperMessages,
  selectPublicMessages,
  sortLiveMessages,
  toPublicLiveMessage,
} from "@/lib/control/live-message-visibility";
import { buildDelayDraftFromPrediction } from "@/lib/control/live-message-draft";
import type { TimePredictionModel } from "@/lib/control/time-predictions";
import type { LiveMessageRecord } from "@/types/live-messages";

const root = process.cwd();

function read(rel: string) {
  return readFileSync(join(root, rel), "utf8");
}

/** Source of one exported function (up to the next top-level export). */
function functionSource(source: string, name: string): string {
  const start = source.search(
    new RegExp(`export (?:async )?function ${name}\\b`),
  );
  assert(start >= 0, `function ${name} exists`);
  const rest = source.slice(start + 1);
  const next = rest.search(/\nexport /);
  return next < 0 ? rest : rest.slice(0, next);
}

const T = "11111111-1111-4111-8111-111111111111";
const OTHER_T = "22222222-2222-4222-8222-222222222222";
const F1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const F2 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const NOW = new Date("2026-06-06T10:00:00.000Z");
const iso = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000).toISOString();

function message(
  id: string,
  overrides: Partial<LiveMessageRecord> = {},
): LiveMessageRecord {
  return {
    id,
    tournamentId: T,
    category: "info",
    audience: "public",
    fieldId: null,
    title: `Titel ${id}`,
    body: `Text ${id}`,
    status: "published",
    pinned: false,
    publishAt: iso(-30),
    expiresAt: null,
    withdrawnAt: null,
    surfaceLive: true,
    surfaceArena: false,
    createdAt: iso(-60),
    updatedAt: iso(-60),
    ...overrides,
  };
}

function checkSanitizer() {
  assert.equal(
    sanitizeLiveMessageTitle("<script>alert(1)</script>Hallo <b>Welt</b>"),
    "Hallo Welt",
    "script + tags are removed",
  );
  assert.equal(
    sanitizeLiveMessageBody('<img src=x onerror="alert(1)">Spiel <a href="javascript:alert(1)">hier</a>'),
    "Spiel hier",
    "attributes/urls never survive",
  );
  const encoded = sanitizeLiveMessageBody("&lt;script&gt;alert(1)&lt;/script&gt;");
  assert(!/[<>]/.test(encoded), "entity-encoded tags are neutralised");
  assert.equal(sanitizeLiveMessageBody("Tor & Co: 3 < 4"), "Tor & Co: 3 < 4", "plain text survives");
  assert.equal(sanitizeLiveMessageTitle("a\u0000b\u202Ec"), "abc", "control/bidi chars removed");
  assert.equal(sanitizeLiveMessageTitle("  viel \n  Platz  "), "viel Platz", "title is one line");
  assert.equal(
    sanitizeLiveMessageBody("Zeile 1\r\n\r\n\r\n\r\nZeile 2"),
    "Zeile 1\n\nZeile 2",
    "body keeps paragraphs, collapses runs",
  );
  assert.equal(sanitizeLiveMessageTitle("x".repeat(500)).length, 120, "title capped");
  assert.equal(sanitizeLiveMessageBody("y".repeat(5000)).length, 1000, "body capped");
}

function checkValidation() {
  const base = { category: "info", audience: "public", title: "Hi", body: "Text" };
  assert.equal(validateLiveMessageInput(base).ok, true);
  assert.equal(validateLiveMessageInput({ ...base, category: "weird" }).ok, false, "category enum");
  assert.equal(validateLiveMessageInput({ ...base, audience: "everyone" }).ok, false, "audience enum");
  assert.equal(validateLiveMessageInput({ ...base, audience: "fields" }).ok, false, "fields needs field_id");
  assert.equal(
    validateLiveMessageInput({ ...base, audience: "fields", fieldId: "not-a-uuid" }).ok,
    false,
    "field_id must be uuid",
  );
  const fields = validateLiveMessageInput({ ...base, audience: "fields", fieldId: F1 });
  assert(fields.ok && fields.value.fieldId === F1, "fields keeps field_id");
  const publicWithField = validateLiveMessageInput({ ...base, fieldId: F1 });
  assert(
    publicWithField.ok && publicWithField.value.fieldId === null,
    "non-field audiences drop field_id",
  );
  assert.equal(validateLiveMessageInput({ ...base, title: "<b></b>" }).ok, false, "empty title after sanitize");
  assert.equal(
    validateLiveMessageInput({ ...base, publishAt: iso(10), expiresAt: iso(5) }).ok,
    false,
    "expiry after publish",
  );
  assert.equal(validateLiveMessageInput({ ...base, expiresAt: "kaputt" }).ok, false, "invalid date");
  const defaults = validateLiveMessageInput(base);
  assert(
    defaults.ok &&
      defaults.value.surfaceLive === true &&
      defaults.value.surfaceArena === false &&
      defaults.value.pinned === false,
    "surface/pin defaults",
  );
}

function checkVisibility() {
  const all: LiveMessageRecord[] = [
    message("pub-old"),
    message("pub-new", { publishAt: iso(-5) }),
    message("pub-pinned", { pinned: true, publishAt: iso(-90) }),
    message("pub-draft", { status: "draft" }),
    message("pub-withdrawn", { status: "withdrawn", withdrawnAt: iso(-1) }),
    message("pub-expired", { expiresAt: iso(-1) }),
    message("pub-scheduled", { publishAt: iso(15) }),
    message("pub-no-surface", { surfaceLive: false }),
    message("helpers-1", { audience: "helpers", category: "helper" }),
    message("field-1", { audience: "fields", fieldId: F1 }),
    message("field-2", { audience: "fields", fieldId: F2 }),
    message("other-tournament", { tournamentId: OTHER_T, audience: "helpers" }),
  ];

  const publicIds = selectPublicMessages(all, NOW).map((m) => m.id);
  assert.deepEqual(
    publicIds,
    ["pub-pinned", "pub-new", "pub-old"],
    "public: only published+due+unexpired+surface_live, pinned first then newest",
  );
  for (const forbidden of [
    "helpers-1",
    "field-1",
    "field-2",
    "pub-draft",
    "pub-withdrawn",
    "pub-expired",
    "pub-scheduled",
    "pub-no-surface",
  ]) {
    assert(!publicIds.includes(forbidden), `public must not contain ${forbidden}`);
  }

  // LEAK: the public DTO never carries audience / field / author data.
  const dto = toPublicLiveMessage(message("dto", { audience: "public" }));
  for (const key of ["audience", "fieldId", "field_id", "createdBy", "created_by", "status"]) {
    assert(!(key in dto), `public DTO has no ${key}`);
  }

  // Not public even if everything else is valid:
  assert.equal(isPubliclyVisible(message("h", { audience: "helpers" }), NOW), false);
  assert.equal(isPubliclyVisible(message("f", { audience: "fields", fieldId: F1 }), NOW), false);

  const ctx1 = { tournamentId: T, fieldId: F1 };
  const helper1 = selectHelperMessages(all, ctx1, NOW).map((m) => m.id);
  assert(helper1.includes("pub-new"), "helper sees public");
  assert(helper1.includes("helpers-1"), "helper sees helpers audience");
  assert(helper1.includes("field-1"), "helper sees own field message");
  assert(!helper1.includes("field-2"), "helper never sees another field's message");
  assert(!helper1.includes("other-tournament"), "helper never sees another tournament");
  assert(!helper1.includes("pub-draft"), "helper never sees drafts");
  assert(!helper1.includes("pub-withdrawn"), "helper never sees withdrawn");
  assert(!helper1.includes("pub-expired"), "helper never sees expired");

  const helper2 = selectHelperMessages(all, { tournamentId: T, fieldId: F2 }, NOW).map((m) => m.id);
  assert(helper2.includes("field-2") && !helper2.includes("field-1"), "field isolation both ways");
  assert.equal(
    isVisibleToHelper(message("x", { audience: "fields", fieldId: null }), ctx1, NOW),
    false,
    "fields audience without field is never shown",
  );

  const sorted = sortLiveMessages([
    message("a", { publishAt: iso(-10) }),
    message("b", { publishAt: iso(-20), pinned: true }),
    message("c", { publishAt: iso(-5) }),
  ]).map((m) => m.id);
  assert.deepEqual(sorted, ["b", "c", "a"], "pinned first, then newest");
}

function checkDelayDraft() {
  const model = (delay: number): TimePredictionModel => ({
    now: NOW.toISOString(),
    matches: [],
    fields: [
      {
        fieldId: F1,
        delayMinutes: delay,
        nextMatchId: null,
        nextPlannedKickoff: null,
        nextPredictedKickoff: null,
        predictedFieldEnd: null,
      },
    ],
    summary: {
      plannedTournamentEnd: iso(120),
      predictedTournamentEnd: iso(120 + delay),
      tournamentDelayMinutes: delay,
      maxDelayMinutes: delay,
      liveCount: 0,
      scheduledCount: 3,
      completedCount: 1,
      delayedScheduledCount: 2,
    },
  });
  const fields = [{ id: F1, name: "Feld 1" }];

  const none = buildDelayDraftFromPrediction(model(0), fields);
  assert(!none.ok && none.reason === "no-delay", "no delay -> no draft");

  const draft = buildDelayDraftFromPrediction(model(12), fields);
  assert(draft.ok, "delay -> draft input");
  assert.equal(draft.input.category, "delay");
  assert.equal(draft.input.audience, "public");
  assert(draft.input.body.includes("12 Minuten"), "body states the delay");
  assert(draft.input.body.includes("Feld 1"), "body names the delayed field");
  assert(!("status" in draft.input), "builder output has no status (cannot publish)");
  assert.equal(validateLiveMessageInput(draft.input).ok, true, "draft passes validation");
}

function checkMigration() {
  const rel = "supabase/migrations/20261206122000_release_7_1_live_messages.sql";
  assert(existsSync(join(root, rel)), "migration file exists");
  const sql = read(rel);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.tournament_live_messages/);
  assert.match(sql, /category IN \('delay', 'info', 'emergency', 'helper', 'system'\)/);
  assert.match(sql, /audience IN \('public', 'helpers', 'fields'\)/);
  assert.match(sql, /status IN \('draft', 'published', 'withdrawn'\)/);
  assert.match(sql, /\(audience = 'fields'\) = \(field_id IS NOT NULL\)/, "field_id iff audience=fields");
  assert.match(sql, /surface_live boolean NOT NULL DEFAULT true/);
  assert.match(sql, /surface_arena boolean NOT NULL DEFAULT false/);
  for (const column of ["pinned", "publish_at", "expires_at", "withdrawn_at"]) {
    assert(sql.includes(column), `column ${column}`);
  }
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/);

  const publicPolicy = sql.match(
    /CREATE POLICY tournament_live_messages_public_select[\s\S]*?\);\r?\n/,
  );
  assert(publicPolicy, "public select policy exists");
  const body = publicPolicy[0];
  assert.match(body, /TO anon, authenticated/);
  assert.match(body, /FOR SELECT/);
  assert.match(body, /audience = 'public'/, "anon policy requires audience=public");
  assert.match(body, /status = 'published'/);
  assert.match(body, /withdrawn_at IS NULL/);
  assert.match(body, /expires_at IS NULL OR expires_at > now\(\)/);
  assert(!/helpers|fields/.test(body), "anon policy never mentions helper/field audiences");

  assert.match(sql, /FOR ALL\s+TO authenticated/, "admin manage policy");
  assert.match(sql, /has_rbac_permission\('schedule\.manage'\)/);
  assert.match(sql, /has_rbac_permission\('tournaments\.manage'\)/);
  assert.match(sql, /GRANT SELECT ON TABLE public\.tournament_live_messages TO anon;/);
  assert(
    !/GRANT[^;]*(INSERT|UPDATE|DELETE)[^;]*TO anon/i.test(sql),
    "anon has no write grants",
  );
  assert.match(sql, /ALTER PUBLICATION supabase_realtime ADD TABLE public\.tournament_live_messages/);
  assert.match(sql, /pubname = 'supabase_realtime'/, "realtime guarded by publication existence");
  assert(!/DROP TABLE|DROP COLUMN/i.test(sql), "migration is additive");
  assert.match(sql, /tournament_fields AS f[\s\S]*f\.tournament_id = NEW\.tournament_id/, "field must belong to tournament");
}

function checkPublicSurfaceContracts() {
  const queries = read("src/lib/db/live-message-queries.ts");
  const publicFn = functionSource(queries, "listPublicForTournament");
  assert(publicFn.includes('.eq("audience", "public")'), "public query filters audience=public");
  assert(publicFn.includes('.eq("status", "published")'), "public query filters published");
  assert(publicFn.includes('.is("withdrawn_at", null)'), "public query excludes withdrawn");
  assert(publicFn.includes("selectPublicMessages"), "public query re-applies visibility in code");
  assert(!/helpers/.test(publicFn), "public query never references helpers audience");
  assert(!/["'`]fields["'`]/.test(publicFn), "public query never references fields audience");
  assert(!/field_id|fieldId/.test(publicFn), "public query never touches field scope");
  assert(!/createServiceRole/.test(publicFn), "public query never uses service role");
  assert(!publicFn.includes('select("*")'), "public query uses explicit columns");

  const columns = queries.match(/const PUBLIC_COLUMNS =\s*"([^"]+)"/);
  assert(columns, "PUBLIC_COLUMNS declared");
  for (const forbidden of ["audience", "field_id", "created_by", "updated_by", "surface_arena"]) {
    assert(!columns[1].includes(forbidden), `PUBLIC_COLUMNS excludes ${forbidden}`);
  }

  const helperFn = functionSource(queries, "listForHelper");
  assert(helperFn.includes("createServiceRoleClientIfConfigured"), "helper reads are server-side");
  assert(helperFn.includes("isLiveMessageUuid(context.fieldId)"), "helper field id validated before filter");
  assert(helperFn.includes("selectHelperMessages"), "helper query re-applies visibility");
  assert(helperFn.includes("field_id.eq.${context.fieldId}"), "helper query scopes fields audience to its field");

  const adminFn = functionSource(queries, "listForAdmin");
  assert(adminFn.includes("requireLiveMessagesManage"), "admin list is RBAC-gated");

  const livePage = read("src/app/live/[publicId]/page.tsx");
  const snapshot = read("src/lib/db/public-live-snapshot.ts");
  assert(livePage.includes("getPublicLiveSnapshotById(publicId)"), "live page loads the public snapshot");
  assert(snapshot.includes("withAnonymousPublicRead(() => listPublicForTournament(data.primary!.id), OPTIONAL_READ_MS)"), "public snapshot loads public messages in an independent bounded anonymous scope");
  assert(snapshot.includes("withAnonymousPublicRead"), "public snapshot uses anonymous read scope");
  const liveClient = read("src/components/live/PublicLiveClient.tsx");
  const wire = read("src/lib/live/public-live-wire.ts");
  const endpoint = read("src/app/live/snapshot/[id]/route.ts");
  assert(livePage.includes("<PublicLiveClient initial={toPublicLiveWire(result)}"), "live page passes the public snapshot to the spectator renderer");
  assert(liveClient.includes("<LiveMessagesBanner messages={snapshot.liveMessages.filter"), "spectator renderer displays public snapshot messages and filters expired messages");
  assert(liveClient.includes("fetch(`/live/snapshot/"), "spectator refresh uses the public snapshot endpoint");
  assert(endpoint.includes("getPublicLiveSnapshotById(id)") && endpoint.includes("getPublicLiveOverviewSnapshot()") &&
    endpoint.includes("toPublicLiveWire(snapshot)"), "public JSON endpoint uses the same publication-gated public snapshot");
  assert(wire.includes("liveMessages: PublicLiveMessage[]") && wire.includes("liveMessages: liveMessages ?? []"),
    "wire carries only the public snapshot message DTO");
  for (const source of [livePage, snapshot, liveClient, wire, endpoint]) {
    assert(
      !source.includes("listForHelper") && !source.includes("listForAdmin") && !source.includes("createServiceRole"),
      "public page and snapshot never load helper/admin lists or bypass RLS",
    );
  }

  const banner = read("src/components/live/LiveMessagesBanner.tsx");
  assert(!banner.includes("dangerouslySetInnerHTML"), "banner renders plain text only");
  assert(!/audience|fieldId|HelperLiveMessage|LiveMessageRecord/.test(banner), "banner only knows the public DTO");
  assert(banner.includes("PublicLiveMessage"), "banner typed with public DTO");

  const helperPage = read("src/app/helper/feld/[fieldId]/page.tsx");
  assert(helperPage.includes("listForHelper"), "helper page loads helper messages");
  assert(
    /listForHelper\(\{\s*tournamentId: resolved\.context\.tournamentId,\s*fieldId: view\.fieldId,/.test(helperPage) &&
      helperPage.includes("resolveHelperViewField") &&
      helperPage.includes("fieldIds: resolved.context.fieldIds"),
    "helper messages are scoped to a field granted by the validated session (membership-checked), not the raw URL",
  );
  const helperList = read("src/components/helper/HelperMessages.tsx");
  assert(!helperList.includes("dangerouslySetInnerHTML"), "helper list renders plain text only");

  const refresh = read("src/components/live/LiveAutoRefresh.tsx");
  assert(refresh.includes("watchMessages"), "realtime message refresh is opt-in");
  assert(refresh.includes("tournament_live_messages"), "realtime watches live messages");
}

function checkActionContracts() {
  const actions = read("src/lib/db/live-message-actions.ts");
  assert(actions.trimStart().startsWith('"use server"'), "actions are server actions");
  assert(actions.includes("requireLiveMessagesManage"), "actions are RBAC-gated");
  assert(!actions.includes("createServiceRoleClient"), "admin actions use session client + RLS");

  const access = read("src/lib/rbac/action-access.ts");
  assert(
    /requireLiveMessagesManage[\s\S]*?"tournaments\.manage", "schedule\.manage"/.test(access),
    "tournaments.manage OR schedule.manage",
  );

  const create = functionSource(actions, "createLiveMessageAction");
  assert(create.includes("insertDraft"), "create goes through the draft insert");
  const insertDraft = actions.slice(actions.indexOf("async function insertDraft"));
  assert(
    /status: "draft"/.test(insertDraft.slice(0, insertDraft.indexOf("export async function"))),
    "inserts are always status=draft",
  );
  assert(!/status: "published"/.test(create), "create never publishes");

  const delay = functionSource(actions, "draftDelayMessageFromPrediction");
  assert(delay.includes("buildDelayDraftFromPrediction"), "delay draft uses the prediction engine");
  assert(delay.includes("insertDraft"), "delay draft is stored as draft");
  assert(!/published|publishLiveMessage/.test(delay), "delay draft never publishes");

  const publish = functionSource(actions, "publishLiveMessageAction");
  assert(/status: "published"/.test(publish), "publish is an explicit action");
  for (const name of [
    "previewLiveMessageAction",
    "updateLiveMessageAction",
    "withdrawLiveMessageAction",
    "setLiveMessagePinnedAction",
    "setLiveMessageExpiryAction",
    "deleteLiveMessageDraftAction",
  ]) {
    assert(actions.includes(`export async function ${name}`), `${name} exported`);
  }
  assert(
    functionSource(actions, "deleteLiveMessageDraftAction").includes('.eq("status", "draft")'),
    "only drafts are deletable",
  );

  const sanitize = read("src/lib/control/live-message-sanitize.ts");
  assert(sanitize.includes("sanitize-html"), "reuses sanitize-html");
  assert(sanitize.includes("allowedTags: []"), "no tags allowed");
}

function checkUiContracts() {
  const panel = read("src/components/admin/control/LiveMessagesPanel.tsx");
  assert(panel.startsWith('"use client"'));
  for (const marker of [
    "createLiveMessageAction",
    "updateLiveMessageAction",
    "publishLiveMessageAction",
    "withdrawLiveMessageAction",
    "setLiveMessagePinnedAction",
    "setLiveMessageExpiryAction",
    "previewLiveMessageAction",
    "deleteLiveMessageDraftAction",
    "data-withdraw-dialog",
  ]) {
    assert(panel.includes(marker), `panel uses ${marker}`);
  }
  assert(!panel.includes("dangerouslySetInnerHTML"), "panel renders plain text only");
  assert(!/arena.*(tv|fullscreen)|tv-modus/i.test(panel), "no TV mode UI in 7.1E");

  const page = read("src/app/admin/turniere/[id]/steuerung/page.tsx");
  assert(page.includes("LiveMessagesPanel") && page.includes("listForAdmin"), "Steuerung renders the panel");

  const time = read("src/components/admin/control/ControlTimePanel.tsx");
  assert(time.includes("Verspätungshinweis entwerfen"), "time panel offers the draft button");
  assert(time.includes("draftDelayMessageFromPrediction"), "time panel calls the draft action");

  assert(!existsSync(join(root, "src/app/arena")), "Phase F / Arena TV is not part of 7.1E");

  const pkg = JSON.parse(read("package.json")) as { scripts: Record<string, string> };
  assert(
    pkg.scripts["test:release7-1-messages"]?.includes("release-7-1-messages.test.mjs"),
    "package script test:release7-1-messages",
  );
}

export function runLiveMessageContractChecks() {
  checkSanitizer();
  checkValidation();
  checkVisibility();
  checkDelayDraft();
  checkMigration();
  checkPublicSurfaceContracts();
  checkActionContracts();
  checkUiContracts();
}
