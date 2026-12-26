/**
 * Release 7.1.1 P1 — contract checks for multi-field helper access.
 * Pure logic + static checks of migration / admin / helper wiring. The database
 * behaviour itself is covered by supabase/tests/release_7_1_1_helper_multi_field.sql
 * (npm run test:competition-postgres).
 */

import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import {
  HELPER_EXPIRY_OPTION_HOURS,
  buildHelperFieldSwitcherItems,
  formatHelperFieldNames,
  helperCanAccessField,
  helperFieldIdsFromPayload,
  helperFieldLiveState,
  normalizeHelperFieldIds,
  resolveHelperViewField,
} from "@/lib/control/helper-field-access";

const root = process.cwd();

function read(rel: string) {
  return readFileSync(join(root, rel), "utf8").replace(/\r\n/g, "\n");
}

const F1 = "00000000-0000-4000-8000-000000000001";
const F2 = "00000000-0000-4000-8000-000000000002";
const F3 = "00000000-0000-4000-8000-000000000003";

export const MULTI_FIELD_MIGRATION =
  "supabase/migrations/20261210150000_helper_multi_field_access.sql";
export const MULTI_FIELD_PREPARED =
  "Release-7-1-1-Hotfix/PREPARED-20261210150000_helper_multi_field_access.sql";

export function runHelperMultiFieldChecks() {
  // --- pure membership / BC logic -------------------------------------------
  assert.deepEqual([...HELPER_EXPIRY_OPTION_HOURS], [1, 6, 12, 24], "validity options 1/6/12/24");

  assert.deepEqual(normalizeHelperFieldIds([F1, F2, F1, "nope", 7, null]), [F1, F2]);
  assert.deepEqual(normalizeHelperFieldIds("x"), []);
  assert.deepEqual(normalizeHelperFieldIds([]), []);

  // Single-field BC: RPC without field_ids (pre-migration DB) → [field_id].
  assert.deepEqual(helperFieldIdsFromPayload({ field_id: F1 }), [F1]);
  assert.deepEqual(helperFieldIdsFromPayload({ field_id: F1, field_ids: null }), [F1]);
  assert.deepEqual(helperFieldIdsFromPayload({ field_id: F1, field_ids: [] }), [F1]);
  assert.deepEqual(helperFieldIdsFromPayload({ field_id: F1, field_ids: [F1] }), [F1]);
  // Multi-field: keeps the granted set, primary always included.
  assert.deepEqual(helperFieldIdsFromPayload({ field_id: F2, field_ids: [F1, F2] }), [F1, F2]);
  assert.deepEqual(helperFieldIdsFromPayload({ field_id: F2, field_ids: [F1] }), [F2, F1]);
  assert.deepEqual(helperFieldIdsFromPayload({}), []);
  // Defensive: JSON-string / Postgres array literal / case-insensitive membership.
  assert.deepEqual(
    helperFieldIdsFromPayload({ field_id: F1, field_ids: JSON.stringify([F1, F2]) }),
    [F1, F2],
  );
  assert.deepEqual(
    helperFieldIdsFromPayload({ field_id: F1, field_ids: `{${F1},${F2}}` }),
    [F1, F2],
  );
  assert.equal(helperCanAccessField([F1, F2], F2), true);
  assert.equal(helperCanAccessField([F1, F2], F2.toUpperCase()), true);
  assert.equal(helperCanAccessField([F1, F2], F3), false, "ungranted field is not accessible");
  assert.equal(helperCanAccessField([F1], F2), false, "single-field: other field denied");

  assert.deepEqual(
    resolveHelperViewField({ requestedFieldId: F2, primaryFieldId: F1, fieldIds: [F1, F2] }),
    { allowed: true, fieldId: F2 },
  );
  assert.deepEqual(
    resolveHelperViewField({ requestedFieldId: F3, primaryFieldId: F1, fieldIds: [F1, F2] }),
    { allowed: false, redirectFieldId: F1 },
    "non-member field redirects to primary",
  );
  assert.deepEqual(
    resolveHelperViewField({ requestedFieldId: F2, primaryFieldId: F1, fieldIds: [F1] }),
    { allowed: false, redirectFieldId: F1 },
    "single-field access behaves like before",
  );

  const matches = [
    { fieldId: F1, status: "live", pausedAt: null },
    { fieldId: F2, status: "live", pausedAt: "2026-12-10T10:00:00Z" },
    { fieldId: F2, status: "scheduled", pausedAt: null },
    { fieldId: F3, status: "completed", pausedAt: null },
  ];
  assert.equal(helperFieldLiveState(matches, F1), "live");
  assert.equal(helperFieldLiveState(matches, F2), "paused");
  assert.equal(helperFieldLiveState(matches, F3), null);
  const items = buildHelperFieldSwitcherItems({
    fieldIds: [F1, F2, F3],
    names: new Map([
      [F1, "Feld 1"],
      [F2, "Feld 2"],
    ]),
    matches,
  });
  assert.deepEqual(items, [
    { id: F1, name: "Feld 1", state: "live" },
    { id: F2, name: "Feld 2", state: "paused" },
  ]);
  assert.equal(
    formatHelperFieldNames([F1, F2], (id) => (id === F1 ? "Feld 1" : "Feld 2")),
    "Feld 1, Feld 2",
  );

  // --- migration ---------------------------------------------------------------
  const tokens = read("src/lib/control/helper-tokens.ts");
  assert(
    tokens.includes("helperOverviewPath") &&
      tokens.includes("helperLandingPath") &&
      /helperLandingPath\(/.test(tokens),
    "helperLandingPath routes multi-field to overview",
  );
  const overviewPage = read("src/app/helper/uebersicht/page.tsx");
  assert(
    overviewPage.includes('data-helper-overview="true"') &&
      overviewPage.includes('chrome="overview-card"') &&
      overviewPage.includes("redirect(helperFieldPath") &&
      overviewPage.includes("LiveAutoRefresh") &&
      overviewPage.includes('data-helper-overview-live="true"'),
    "overview page embeds field boards + one shared LiveAutoRefresh; single-field redirects",
  );
  assert(
    overviewPage.includes("max-w-[90rem]") &&
      overviewPage.includes("max-w-[100rem]") &&
      overviewPage.includes("md:grid-cols-2") &&
      overviewPage.includes("lg:grid-cols-3") &&
      !overviewPage.includes('max-w-7xl", overviewGridClass'),
    "overview uses wider shells + equal 2/3-column grids (not narrow max-w-7xl only)",
  );
  const boardSrc = read("src/components/helper/HelperFieldBoard.tsx");
  assert(
    boardSrc.includes('chrome?: "standalone" | "overview-card"') &&
      boardSrc.includes("!isOverviewCard") &&
      boardSrc.includes("N cards must not"),
    "overview-card boards do not mount their own LiveAutoRefresh (no channel clash)",
  );
  assert(
    boardSrc.includes('data-helper-board-layout={isOverviewCard ? "overview-stack"') &&
      boardSrc.includes("overview-stack") &&
      boardSrc.includes("<details") &&
      boardSrc.includes('data-helper-further-matches="true"') &&
      boardSrc.includes("hyphens-none"),
    "overview stacks Weitere/Zuletzt below; Weitere collapsible; no mid-word hyphenation class",
  );
  const livePage = read("src/components/live/LivePageView.tsx");
  assert(
    livePage.includes("selectLiveMatches") &&
      livePage.includes('data-live-equal-grid="true"') &&
      livePage.includes("multiLive") &&
      !livePage.includes("Läuft jetzt"),
    "public live: equal multi-live grid under Läuft gerade (no secondary Läuft jetzt)",
  );
  const liveCard = read("src/components/live/LiveMatchCard.tsx");
  assert(
    liveCard.includes('data-live-match-grid="stack-vertical"') &&
      liveCard.includes('data-live-match-grid="row-vs"') &&
      liveCard.includes('data-live-match-grid="row-score"') &&
      liveCard.includes("hyphens-none") &&
      liveCard.includes("@container") &&
      liveCard.includes("equalMultiLive"),
    "public live cards: explicit layouts + multi-live stack-vertical",
  );
  assert(
    livePage.includes("equalMultiLive") &&
      livePage.includes('data-live-equal-grid="true"'),
    "multi-live equal grid enables equalMultiLive optical alignment",
  );
  assert(
    read("src/lib/live/public-match-layout.ts").includes("resolvePublicMatchLayout"),
    "shared public-match-layout resolver",
  );
  const phaseLabel = read("src/lib/schedule/competition-phase-label.ts");
  assert(
    phaseLabel.includes('champions-league") return "Ligaphase"') &&
      phaseLabel.includes('return "Gruppenphase"') &&
      read("src/components/helper/HelperFieldBoard.tsx").includes("matchPhaseDisplayLabel"),
    "helper + public share competition-mode phase labels (Ligaphase vs Gruppenphase)",
  );
  const exchange = read("src/app/api/helper/exchange/route.ts");
  assert(
    exchange.includes("helperLandingPath") &&
      exchange.includes("helperFieldIdsFromPayload"),
    "exchange redirects via helperLandingPath using field_ids",
  );

  assert(existsSync(join(root, MULTI_FIELD_MIGRATION)), "multi-field migration exists");
  const migration = read(MULTI_FIELD_MIGRATION);
  assert.equal(
    read(MULTI_FIELD_PREPARED),
    migration,
    "PREPARED copy is identical to the migration",
  );

  const files = readdirSync(join(root, "supabase/migrations")).sort();
  assert(
    files.includes("20261210150000_helper_multi_field_access.sql"),
    "multi-field migration remains present",
  );
  assert(
    files[files.length - 1] >= "20261210150000_helper_multi_field_access.sql",
    "later prepared migrations may follow the helper multi-field tip",
  );
  assert(
    "20261210150000" > "20261208200000",
    "timestamp after 20261208200000",
  );

  assert(
    /CREATE TABLE IF NOT EXISTS public\.tournament_helper_token_fields \(\s*token_id uuid NOT NULL REFERENCES public\.tournament_helper_tokens \(id\) ON DELETE CASCADE,\s*field_id uuid NOT NULL REFERENCES public\.tournament_fields \(id\) ON DELETE CASCADE,\s*PRIMARY KEY \(token_id, field_id\)/.test(
      migration,
    ),
    "join table with cascading FKs and composite PK",
  );
  assert(
    migration.includes("ALTER TABLE public.tournament_helper_token_fields ENABLE ROW LEVEL SECURITY") &&
      migration.includes("tournament_helper_token_fields_admin_select") &&
      migration.includes("REVOKE ALL ON TABLE public.tournament_helper_token_fields FROM anon") &&
      !/GRANT\s+(INSERT|UPDATE|DELETE|ALL)[^;]*tournament_helper_token_fields[^;]*TO/i.test(migration),
    "join table: RLS admin-select, no anon, no write grants",
  );
  assert(
    migration.includes("INSERT INTO public.tournament_helper_token_fields (token_id, field_id)\nSELECT t.id, t.field_id"),
    "backfill from existing field_id",
  );
  assert(
    migration.includes("DROP INDEX IF EXISTS public.tournament_helper_tokens_active_field_label_uidx") &&
      migration.includes("ON public.tournament_helper_tokens (tournament_id, label)\n  WHERE revoked_at IS NULL"),
    "unique active label per tournament replaces (tournament, field, label)",
  );
  assert(
    !/ALTER TABLE public\.tournament_helper_tokens[^;]*(DROP COLUMN|ALTER COLUMN field_id DROP NOT NULL)/i.test(
      migration,
    ),
    "tournament_helper_tokens.field_id stays NOT NULL (primary field, BC)",
  );
  assert(
    migration.includes("issue_tournament_helper_token_multi(") &&
      migration.includes("p_field_ids uuid[]") &&
      migration.includes("At least one field is required") &&
      migration.includes("Field does not belong to tournament") &&
      migration.includes("ORDER BY sort_order, name, id\n  LIMIT 1"),
    "issue (multi): >= 1 field, tournament membership, primary = lowest sort_order",
  );
  assert(
    migration.includes("RETURN public.issue_tournament_helper_token_multi(") &&
      migration.includes("ARRAY[p_field_id]::uuid[]"),
    "old single-field signature is a wrapper over the multi issue",
  );
  assert(
    /renew_tournament_helper_token[\s\S]*INSERT INTO public\.tournament_helper_token_fields \(token_id, field_id\)\s*SELECT v_new_id, x FROM unnest\(v_field_ids\)/.test(
      migration,
    ),
    "renew copies ALL join rows to the new token",
  );
  assert(
    (migration.match(/'field_ids', to_jsonb\(/g) ?? []).length >= 5 &&
      /exchange_tournament_helper_token[\s\S]*'field_ids', to_jsonb\(v_field_ids\)/.test(migration) &&
      /resolve_helper_session[\s\S]*'field_ids', to_jsonb\(public\.helper_token_field_ids/.test(migration) &&
      migration.includes("v_expires := v_token.expires_at"),
    "exchange + resolve return field_id and field_ids; session bind preserved",
  );
  for (const fn of [
    "helper_set_live_score(text,uuid,integer,integer,integer,integer,integer)",
    "helper_start_match(text,uuid,integer)",
    "helper_pause_resume_match(text,uuid,integer,boolean)",
    "helper_finish_match(text,uuid,integer,integer,integer,text,integer,integer)",
    "helper_reset_live_match_to_unplayed(text,uuid,integer)",
    "helper_start_extra_time(text,uuid,integer)",
  ]) {
    assert(migration.includes(`'${fn}'`), `membership patch covers ${fn}`);
  }
  assert(
    migration.includes("OR NOT public.helper_ctx_allows_field(v_ctx, v_match.field_id)") &&
      migration.includes("still compares ctx field_id by equality"),
    "mutation RPCs: equality replaced by membership, fail-closed if pattern missing",
  );
  assert(
    migration.includes("GRANT EXECUTE ON FUNCTION public.helper_ctx_allows_field(jsonb, uuid) TO service_role") &&
      migration.includes("GRANT EXECUTE ON FUNCTION public.exchange_tournament_helper_token(text, text, integer) TO service_role") &&
      migration.includes("GRANT EXECUTE ON FUNCTION public.resolve_helper_session(text) TO service_role"),
    "helper RPCs stay service_role-only",
  );
  assert(
    !/GRANT[^;]*\b(helper_|exchange_tournament|resolve_helper)[^;]*TO\s+(anon|authenticated|PUBLIC)\b/i.test(
      migration.replace(/GRANT EXECUTE ON FUNCTION public\.(issue|renew)_tournament_helper_token[^;]*TO authenticated;/g, ""),
    ),
    "no anon/authenticated grants on helper session RPCs",
  );
  assert(!/supabase db push|\-\-remote/.test(migration.replace(/^--.*$/gm, "")), "migration contains no push command");

  // --- admin wiring ------------------------------------------------------------
  const actions = read("src/lib/db/helper-token-actions.ts");
  assert(
    /issueHelperTokenAction\(\s*tournamentId: string,\s*fieldIds: string\[\],/.test(actions) &&
      actions.includes("issue_tournament_helper_token_multi") &&
      actions.includes("p_field_ids: grantedFieldIds") &&
      actions.includes("Bitte mindestens ein Feld auswählen."),
    "issueHelperTokenAction takes fieldIds[] (>= 1)",
  );
  assert(
    actions.includes("fieldIds: string[]") &&
      actions.includes("tournament_helper_token_fields(field_id)"),
    "token summaries expose all granted fields",
  );
  assert(
    actions.includes('rpc("issue_tournament_helper_token", {') &&
      actions.includes("grantedFieldIds.length === 1"),
    "single-field issue falls back to the legacy RPC when the migration is not applied",
  );
  const revealCrypto = read("src/lib/control/helper-token-reveal-crypto.ts");
  assert(
    /fieldId: string;/.test(revealCrypto) && !/fieldIds/.test(revealCrypto),
    "reveal cookie payload keeps the primary fieldId only",
  );

  const panel = read("src/components/admin/control/HelperTokenPanel.tsx");
  assert(
    panel.includes('type="checkbox"') &&
      panel.includes("Alle auswählen") &&
      panel.includes("Auswahl löschen") &&
      panel.includes("selectedFieldIds.length === 0") &&
      panel.includes("HELPER_EXPIRY_OPTION_HOURS"),
    "panel: field checkboxes, select all / clear, >= 1 required",
  );
  assert(!panel.includes("48 Stunden") && !panel.includes("hours: 48"), "48h validity option removed");
  assert(
    panel.includes("tokenFieldNames(token)"),
    "panel lists all field names per token",
  );

  // --- helper wiring ------------------------------------------------------------
  const queries = read("src/lib/db/helper-field-queries.ts");
  assert(
    /export type HelperContext = \{[\s\S]*fieldId: string;[\s\S]*fieldIds: string\[\];/.test(queries) &&
      queries.includes("helperFieldIdsFromPayload(payload)") &&
      queries.includes("helperCanAccessField(context.fieldIds, fieldId)"),
    "HelperContext.fieldIds with [fieldId] fallback; view requires membership",
  );
  assert(
    queries.includes('.eq("field_id", fieldId)') && !queries.includes('.eq("field_id", context.fieldId)'),
    "loadHelperFieldView stays field-scoped to the viewed field",
  );
  const switcher = read("src/components/helper/HelperFieldSwitcher.tsx").replace(
    /\/\*[\s\S]*?\*\//g,
    "",
  );
  assert(
    switcher.includes("fields.length < 2") &&
      switcher.includes("return null") &&
      switcher.includes("/helper/feld/${field.id}") &&
      !/fetch\(|exchange|helperStart|helperFinish|helperSetLive|helperReset|helperPause/.test(switcher),
    "switcher: hidden for single field, plain read-only links, no mutations/exchange",
  );
  const liveActions = read("src/lib/db/helper-live-actions.ts");
  assert(
    !liveActions.includes("fieldIds.includes") && liveActions.includes("helper.context.sessionHash"),
    "mutations rely on the DB membership check (session hash), not client field state",
  );
}
