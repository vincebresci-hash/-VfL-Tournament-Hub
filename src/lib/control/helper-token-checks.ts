/**
 * Release 7.1B — contract checks for helper tokens / sessions.
 */

import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import {
  HELPER_DEFAULT_EXPIRY_HOURS,
  HELPER_MAX_EXPIRY_HOURS,
  HELPER_MIN_EXPIRY_HOURS,
  HELPER_SESSION_COOKIE,
  buildHelperAccessUrl,
  generateHelperToken,
  hashHelperToken,
  helperExpiryDate,
  helperFieldPath,
  isValidHelperTokenFormat,
  normalizeHelperExpiryHours,
  normalizeHelperLabel,
} from "@/lib/control/helper-tokens";
import { runHelperMultiFieldChecks } from "@/lib/control/helper-multi-field-checks";

const root = process.cwd();

function read(rel: string) {
  return readFileSync(join(root, rel), "utf8");
}

function listSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
    const rel = `${dir}/${entry.name}`;
    if (entry.isDirectory()) {
      out.push(...listSourceFiles(rel));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(rel);
    }
  }
  return out;
}

const MIGRATION = "supabase/migrations/20261206121000_release_7_1_helper_tokens.sql";
const LIVE_MIGRATION = "supabase/migrations/20261206120000_release_7_1_match_live_control.sql";
const AUDIT_MIGRATION = "supabase/migrations/20261206120500_release_7_1_control_audit.sql";

export function runHelperTokenContractChecks() {
  // --- token primitives ----------------------------------------------------
  assert.equal(HELPER_SESSION_COOKIE, "vfl_helper_session");
  assert.equal(HELPER_DEFAULT_EXPIRY_HOURS, 12);

  const token = generateHelperToken();
  assert(isValidHelperTokenFormat(token), "generated token passes format check");
  assert(token.length >= 40, "token has high entropy length");
  assert.notEqual(token, generateHelperToken(), "tokens are random");

  const hash = hashHelperToken(token);
  assert.match(hash, /^[0-9a-f]{64}$/, "hash is 64-char hex (matches DB check)");
  assert(!hash.includes(token) && hash !== token, "hash is not the plaintext");
  assert.equal(hashHelperToken(` ${token} `), hash, "hash trims whitespace");

  for (const bad of ["", "   ", "a b", "x".repeat(129), "tok/en", "tok?en", null, 12]) {
    assert.equal(isValidHelperTokenFormat(bad), false, `rejects ${String(bad)}`);
  }

  assert.equal(
    buildHelperAccessUrl("https://example.org/", "abc_DEF-123"),
    "https://example.org/helper?token=abc_DEF-123",
  );
  assert.equal(helperFieldPath("f1"), "/helper/feld/f1");

  assert.equal(normalizeHelperExpiryHours(undefined), 12);
  assert.equal(normalizeHelperExpiryHours("abc"), 12);
  assert.equal(normalizeHelperExpiryHours(0), HELPER_MIN_EXPIRY_HOURS);
  assert.equal(normalizeHelperExpiryHours(10_000), HELPER_MAX_EXPIRY_HOURS);
  assert.equal(normalizeHelperExpiryHours(6.9), 6);
  const now = new Date("2026-06-01T08:00:00.000Z");
  assert.equal(helperExpiryDate(12, now).toISOString(), "2026-06-01T20:00:00.000Z");
  assert.equal(normalizeHelperLabel("  Helfer   Vormittag "), "Helfer Vormittag");
  assert.equal(normalizeHelperLabel(""), null);
  assert.equal(normalizeHelperLabel("x".repeat(81)), null);

  // --- migration: hash only, grants ---------------------------------------
  const migration = read(MIGRATION);
  assert(migration.includes("token_hash text NOT NULL"), "tokens table stores token_hash");
  assert(
    !/\b(token|plaintext_token|secret)\s+text\b/i.test(migration),
    "no plaintext token column in migration",
  );
  assert(migration.includes("session_hash text NOT NULL"), "sessions store session_hash");
  assert(
    migration.includes("ENABLE ROW LEVEL SECURITY"),
    "helper tables have RLS enabled",
  );
  assert(
    migration.includes("REVOKE ALL ON TABLE public.tournament_helper_tokens FROM anon"),
    "anon has no table access to tokens",
  );
  assert(
    !/GRANT\s+(INSERT|UPDATE|DELETE|ALL)[^;]*tournament_helper_(tokens|sessions)[^;]*TO\s+(anon|authenticated)/i.test(
      migration,
    ),
    "no write grants on helper tables for anon/authenticated",
  );

  for (const fn of [
    "exchange_tournament_helper_token(text, text, integer)",
    "resolve_helper_session(text)",
    "helper_set_live_score(text, uuid, integer, integer, integer, integer, integer)",
    "helper_start_match(text, uuid, integer)",
    "helper_pause_resume_match(text, uuid, integer, boolean)",
    "helper_finish_match(text, uuid, integer, integer, integer, text, integer, integer)",
  ]) {
    assert(
      migration.includes(`REVOKE ALL ON FUNCTION public.${fn} FROM PUBLIC`),
      `${fn} revoked from PUBLIC`,
    );
    assert(
      migration.includes(`GRANT EXECUTE ON FUNCTION public.${fn} TO service_role`),
      `${fn} granted to service_role`,
    );
    assert(
      !new RegExp(
        `GRANT EXECUTE ON FUNCTION public\\.${fn.replace(/[()]/g, "\\$&")} TO (anon|authenticated)`,
      ).test(migration),
      `${fn} NOT granted to anon/authenticated`,
    );
  }
  const resetMigration = read(
    "supabase/migrations/20261208160000_release_7_1_1_helper_reset_live_match.sql",
  );
  const resetFn = "helper_reset_live_match_to_unplayed(text, uuid, integer)";
  assert(
    resetMigration.includes(`REVOKE ALL ON FUNCTION public.${resetFn} FROM PUBLIC`),
    `${resetFn} revoked from PUBLIC`,
  );
  assert(
    resetMigration.includes(`GRANT EXECUTE ON FUNCTION public.${resetFn} TO service_role`),
    `${resetFn} granted to service_role`,
  );
  assert(
    !/GRANT EXECUTE ON FUNCTION public\.helper_reset_live_match_to_unplayed[^;]*TO (anon|authenticated)/i.test(
      resetMigration,
    ),
    `${resetFn} NOT granted to anon/authenticated`,
  );
  assert(
    resetMigration.includes("status IS DISTINCT FROM 'live'") &&
      resetMigration.includes("status = 'scheduled'") &&
      resetMigration.includes("Field scope violation") &&
      resetMigration.includes("helper.reset.live_match"),
    "helper live reset: live-only, scheduled clear, field scope, audit",
  );
  assert(
    !resetMigration.includes("home_application_id = NULL") &&
      !resetMigration.includes("p_clear_knockout_participants"),
    "helper live reset never clears KO participants",
  );
  for (const fn of [
    "issue_tournament_helper_token(uuid, uuid, text, text, timestamptz)",
    "revoke_tournament_helper_token(uuid)",
    "revoke_all_tournament_helper_tokens(uuid)",
    "renew_tournament_helper_token(uuid, text, timestamptz)",
  ]) {
    assert(
      migration.includes(`GRANT EXECUTE ON FUNCTION public.${fn} TO authenticated`),
      `${fn} granted to authenticated (RBAC checked inside)`,
    );
  }

  assert(read(LIVE_MIGRATION).includes("row_version"), "live-control migration exists");
  assert(
    read(LIVE_MIGRATION).includes(
      "GRANT EXECUTE ON FUNCTION public.finish_live_match_result",
    ),
    "finish_live_match_result grant present",
  );
  assert(
    existsSync(join(root, AUDIT_MIGRATION)),
    "control audit migration exists",
  );

  // --- server modules ------------------------------------------------------
  const sessionSrc = read("src/lib/control/helper-session.ts");
  assert(sessionSrc.startsWith('import "server-only"'), "helper-session is server-only");
  assert(sessionSrc.includes("httpOnly: true"), "cookie HttpOnly");
  assert(sessionSrc.includes('sameSite: "lax"'), "cookie SameSite=Lax");
  assert(sessionSrc.includes('path: "/"'), "cookie path=/");
  assert(
    sessionSrc.includes('secure: process.env.NODE_ENV === "production"'),
    "cookie Secure in production",
  );
  assert(sessionSrc.includes("hashSecureAccessToken"), "session secret is hashed");
  assert(sessionSrc.includes("consumeHelperExchangeAttempt"), "exchange rate limit exists");

  const tokensSrc = read("src/lib/control/helper-tokens.ts");
  assert(
    tokensSrc.includes('from "@/lib/cancellations/tokens"'),
    "reuses cancellation token crypto",
  );

  const exchangeSrc = read("src/app/api/helper/exchange/route.ts");
  assert(exchangeSrc.includes("consumeHelperExchangeAttempt"), "exchange rate limits");
  assert(exchangeSrc.includes("isValidHelperTokenFormat"), "exchange validates format");
  assert(exchangeSrc.includes("hashHelperToken"), "exchange hashes token");
  assert(
    exchangeSrc.includes("exchange_tournament_helper_token") &&
      exchangeSrc.includes("createServiceRoleClientIfConfigured"),
    "exchange uses service-role RPC",
  );
  assert(
    exchangeSrc.includes("alignHelperSessionToTokenExpiry") &&
      exchangeSrc.includes("loadHelperTokenAccessWindow") &&
      exchangeSrc.includes("token_expires_at") &&
      exchangeSrc.includes("secondsUntilHelperExpiry"),
    "exchange aligns cookie/window to token.expires_at (table or RPC)",
  );
  assert(
    (() => {
      const migrationPath = join(
        root,
        "supabase/migrations/20261208190000_helper_token_session_bind.sql",
      );
      if (!existsSync(migrationPath)) return false;
      const migration = read(
        "supabase/migrations/20261208190000_helper_token_session_bind.sql",
      );
      const prepared = read(
        "Release-7-1-1-Hotfix/PREPARED-20261208190000_helper_token_session_bind.sql",
      );
      const rpcOnly = (sql: string) =>
        sql.includes("v_expires := v_token.expires_at") &&
        sql.includes("token_expires_at") &&
        !/GRANT\s+(SELECT|UPDATE).*tournament_helper_/i.test(sql);
      return rpcOnly(migration) && rpcOnly(prepared);
    })(),
    "session-bind migration applied is RPC-only (no table grants); prepared archive matches",
  );
  assert(
    exchangeSrc.includes("helperLandingPath") ||
      exchangeSrc.includes("helperFieldPath") ||
      exchangeSrc.includes("/helper/feld/"),
    "exchange redirects via helperLandingPath (overview for multi-field, field for single)",
  );
  assert(!/console\.(log|info|warn|error|debug)/.test(exchangeSrc), "exchange never logs");
  assert(
    read("src/lib/control/helper-session-align.ts").includes("expires_at: access.expiresAt"),
    "session align never exceeds token.expires_at",
  );
  assert(
    read("src/components/helper/HelperAccessValidity.tsx").includes("formatHelperCountdown"),
    "helper validity countdown UI present",
  );

  const adminActions = read("src/lib/db/helper-token-actions.ts");
  assert(adminActions.startsWith('"use server"'), "token actions are server actions");
  assert(adminActions.includes("hashHelperToken(plaintext)"), "only hash sent to RPC");
  assert(
    adminActions.includes("issue_tournament_helper_token") &&
      adminActions.includes("renew_tournament_helper_token") &&
      adminActions.includes("revoke_tournament_helper_token") &&
      adminActions.includes("revoke_all_tournament_helper_tokens"),
    "admin actions use RPCs",
  );
  assert(
    adminActions.includes("requireAnyPermissionAccess") &&
      adminActions.includes('"results.manage"') &&
      adminActions.includes('"schedule.manage"'),
    "admin actions require schedule/results manage",
  );
  assert(
    !adminActions.includes("createServiceRoleClient(") &&
      !adminActions.includes("createServiceRoleClientIfConfigured"),
    "admin token actions use the user-scoped client, not service role client",
  );
  assert(
    adminActions.includes("isHelperServiceConfigured") &&
      adminActions.includes("HELPER_SERVICE_UNAVAILABLE_ADMIN_MESSAGE") &&
      adminActions.includes("requireHelperServiceForIssuance") &&
      adminActions.includes("helper-service-config"),
    "issue/renew fail closed without service-role configuration",
  );
  const helperServiceConfig = read("src/lib/control/helper-service-config.ts");
  assert(
    helperServiceConfig.includes("export function isHelperServiceConfigured") &&
      helperServiceConfig.includes("HELPER_SERVICE_UNAVAILABLE_ADMIN_MESSAGE") &&
      helperServiceConfig.includes("SUPABASE_SERVICE_ROLE_KEY"),
    "helper service readiness lives outside use-server exports",
  );
  assert(
    !/\.select\([^)]*token_hash/.test(adminActions),
    "token list never selects token_hash",
  );
  assert(!/console\./.test(adminActions), "admin token actions never log");

  const liveActions = read("src/lib/db/helper-live-actions.ts");
  assert(liveActions.startsWith('"use server"'), "live actions are server actions");
  assert(liveActions.includes('import "server-only"'), "live actions import server-only");
  for (const name of [
    "helperStartMatchAction",
    "helperSetLiveScoreAction",
    "helperPauseResumeAction",
    "helperFinishMatchAction",
    "helperResetLiveMatchAction",
    "helperAssignKnockoutParticipantsAction",
  ]) {
    assert(liveActions.includes(`export async function ${name}`), `${name} exported`);
  }
  for (const rpc of [
    "helper_start_match",
    "helper_set_live_score",
    "helper_pause_resume_match",
    "helper_finish_match",
    "helper_reset_live_match_to_unplayed",
    "helper_assign_knockout_participants",
  ]) {
    assert(liveActions.includes(`"${rpc}"`), `${rpc} called`);
  }
  assert(
    liveActions.includes("runPostFinishKnockoutControl"),
    "finish triggers knockout fill and winner advance",
  );
  assert(
    liveActions.includes("helper.context.sessionHash"),
    "helper KO assignment stays session-scoped",
  );
  assert(!/console\./.test(liveActions), "live actions never log");

  // --- no service role in client components --------------------------------
  const clientFiles = [...listSourceFiles("src")].filter((file) => {
    const head = read(file).trimStart().slice(0, 40);
    return head.startsWith('"use client"') || head.startsWith("'use client'");
  });
  assert(clientFiles.length > 0, "found client components");
  for (const file of clientFiles) {
    const src = read(file);
    assert(
      !/createServiceRoleClient|SUPABASE_SERVICE_ROLE_KEY|supabase\/service-role/.test(src),
      `${file}: no service role in client component`,
    );
    assert(
      !/node:crypto|helper-session|cancellations\/tokens/.test(src),
      `${file}: no server crypto/session import in client component`,
    );
  }
  for (const required of [
    "src/components/helper/HelperFieldBoard.tsx",
    "src/components/helper/HelperTokenExchange.tsx",
    "src/components/admin/control/HelperTokenPanel.tsx",
  ]) {
    assert(clientFiles.includes(required), `${required} is a client component`);
  }

  // --- URL strip + pages ---------------------------------------------------
  assert(existsSync(join(root, "src/app/helper/page.tsx")), "helper entry page exists");
  assert(
    existsSync(join(root, "src/app/helper/feld/[fieldId]/page.tsx")),
    "helper field page exists",
  );
  const entry = read("src/app/helper/page.tsx");
  assert(entry.includes("searchParams") && entry.includes("HelperTokenExchange"), "entry reads ?token=");
  assert(entry.includes('referrer: "no-referrer"'), "entry sets no-referrer");
  const exchangeClient = read("src/components/helper/HelperTokenExchange.tsx");
  assert(exchangeClient.includes("/api/helper/exchange"), "client posts to exchange");
  assert(
    exchangeClient.includes("history.replaceState") && exchangeClient.includes("router.replace"),
    "token is stripped from URL (replaceState + router.replace)",
  );
  assert(!/console\./.test(exchangeClient), "exchange client never logs");

  const fieldQueries = read("src/lib/db/helper-field-queries.ts");
  assert(
    fieldQueries.includes('from "@/lib/supabase/server"') &&
      fieldQueries.includes("createClient") &&
      fieldQueries.includes("tournament_public_roster"),
    "helper field view reads via public client + tournament_public_roster",
  );
  assert(
    !fieldQueries.includes('.from("applications")'),
    "helper field view never SELECTs applications via service_role (prod GRANT gap)",
  );
  assert(
    fieldQueries.includes("resolve_helper_session") &&
      fieldQueries.includes("createServiceRoleClientIfConfigured"),
    "session resolve stays on service_role RPC",
  );

  const fieldPage = read("src/app/helper/feld/[fieldId]/page.tsx");
  assert(fieldPage.includes("resolveHelperContext"), "field page requires helper session");
  assert(
    fieldPage.includes("resolveHelperViewField") &&
      fieldPage.includes("fieldIds: resolved.context.fieldIds") &&
      fieldPage.includes("redirect(helperFieldPath(access.redirectFieldId))"),
    "field page enforces field scope (membership in granted fieldIds, else redirect to primary)",
  );
  assert(
    fieldPage.includes("HelperFieldSwitcher") &&
      !/exchange_tournament_helper_token|\/api\/helper\/exchange/.test(fieldPage),
    "field page renders the picker and never re-runs the token exchange",
  );
  runHelperMultiFieldChecks();
  const board = read("src/components/helper/HelperFieldBoard.tsx");
  assert(board.includes("LiveAutoRefresh"), "board uses LiveAutoRefresh");
  assert(board.includes("navigator.onLine"), "board is offline-aware");
  assert(board.includes("NICHT gespeichert"), "offline message is honest");
  assert(board.includes("min-h-16") || board.includes("min-h-20"), "big touch targets");
  assert(board.includes("brand-yellow") && board.includes("text-navy"), "VfL tokens");
  assert(board.includes("ParticipantClubLogo"), "board shows club logos from shared identity");
  assert(board.includes('variant="helper"'), "board uses helper countdown with progress");
  assert(
    fieldQueries.includes("club_logo_urls") && fieldQueries.includes("homeLogoUrl"),
    "helper field view loads logos via club_logo_urls / roster",
  );
  assert(
    board.includes("helperResetLiveMatchAction") &&
      board.includes("Spiel zurücksetzen") &&
      board.includes('data-helper-reset="true"') &&
      board.includes("HELPER_LIVE_MATCH_RESET_CONFIRM"),
    "board wires live match reset with Owner confirm copy",
  );
  const globalsCss = read("src/app/globals.css");
  assert(
    globalsCss.includes("color-scheme: light") &&
      !/html\s*\{\s*color-scheme:\s*light dark/i.test(globalsCss),
    "html color-scheme stays light (Public/Admin/Club must not inherit dark scheme)",
  );
  assert(
    !/@media\s*\(prefers-color-scheme:\s*dark\)\s*\{\s*:root\s*\{[\s\S]*?--surface:/.test(
      globalsCss,
    ),
    "dark mode must not override global :root --surface (Public/Admin regression guard)",
  );
  assert(
    !/@media\s*\(prefers-color-scheme:\s*dark\)\s*\{\s*:root\s*\{[\s\S]*?--background:/.test(
      globalsCss,
    ),
    "dark mode must not override global :root --background",
  );
  assert(
    globalsCss.includes("[data-helper-theme]") &&
      read("src/app/helper/layout.tsx").includes('data-helper-theme="true"'),
    "helper dark tokens are scoped to [data-helper-theme] / helper layout",
  );
  const resetCopy = read("src/lib/control/live-match-reset.ts");
  assert(
    resetCopy.includes("Das nächste Spiel startet nicht automatisch") &&
      resetCopy.includes("Paarung, Zeit und Feld bleiben erhalten"),
    "shared live-reset confirm copy documents Owner semantics",
  );

  // --- admin wiring --------------------------------------------------------
  const control = read("src/app/admin/turniere/[id]/steuerung/page.tsx");
  assert(
    control.includes("HelperTokenPanel") && control.includes("listHelperTokens"),
    "steuerung page wires HelperTokenPanel",
  );
  assert(
    control.includes("isHelperServiceConfigured") &&
      control.includes("helperServiceAvailable=") &&
      control.includes("helper-service-config"),
    "steuerung passes helper service readiness to panel",
  );
  const panel = read("src/components/admin/control/HelperTokenPanel.tsx");
  assert(panel.includes('from "qrcode"'), "panel renders QR via qrcode package");
  assert(
    panel.includes('data-helper-service-unavailable="true"'),
    "panel shows unavailable banner when service missing",
  );
  for (const label of [
    "Zugang erstellen",
    "Erneuern",
    "Widerrufen",
    "Alle deaktivieren",
    "Drucken",
    "Ausblenden",
    "QR erneut anzeigen",
  ]) {
    assert(panel.includes(label), `panel UI: ${label}`);
  }
  assert(
    panel.includes("HELPER_TOKEN_REVEAL_MINUTES") &&
      panel.includes("formatHelperRevealCountdown") &&
      panel.includes("revealHelperTokenAccessAction") &&
      panel.includes('data-helper-reveal-countdown="true"'),
    "panel wires 30-minute temporary QR reveal countdown",
  );
  assert(
    !/\blocalStorage\b/.test(panel) && !/\bsessionStorage\b/.test(panel),
    "panel never stores tokens in web storage",
  );

  const revealConstants = read("src/lib/control/helper-token-reveal-constants.ts");
  assert(
    revealConstants.includes("HELPER_TOKEN_REVEAL_MINUTES = 30") &&
      revealConstants.includes("formatHelperRevealCountdown"),
    "reveal constants expose 30-minute absolute window helpers",
  );
  const revealSrc = read("src/lib/control/helper-token-reveal.ts");
  const revealCrypto = read("src/lib/control/helper-token-reveal-crypto.ts");
  assert(revealSrc.startsWith('import "server-only"'), "reveal store is server-only");
  assert(
    revealCrypto.includes("aes-256-gcm") &&
      revealCrypto.includes("upsertHelperTokenRevealEntries") &&
      revealSrc.includes("httpOnly: true") &&
      revealSrc.includes('path: "/admin"') &&
      revealSrc.includes("HELPER_TOKEN_REVEAL_COOKIE") &&
      revealSrc.includes("upsertHelperTokenRevealEntries"),
    "reveal uses sealed HttpOnly admin cookie (AES-GCM) with multi-entry upsert",
  );
  assert(
    !/\blocalStorage\b/.test(revealSrc) &&
      !revealSrc.includes('.from("tournament_helper_tokens")'),
    "reveal never persists plaintext via DB table writes or browser storage",
  );
  assert(
    adminActions.includes("upsertHelperTokenReveal") &&
      adminActions.includes("revealHelperTokenAccessAction") &&
      adminActions.includes("invalidateHelperTokenReveals") &&
      adminActions.includes("listHelperTokenRevealsAction"),
    "admin actions seal/reveal/invalidate temporary QR access",
  );
  assert(
    read("src/lib/auth/actions.ts").includes("clearHelperTokenRevealCookie"),
    "logout clears temporary helper QR reveal cookie",
  );
  assert(
    control.includes("listHelperTokenRevealsAction") &&
      control.includes("initialReveals="),
    "steuerung passes sealed reveal metadata into HelperTokenPanel",
  );
  assert(
    globalsCss.includes(".bg-helper-panel h1") &&
      globalsCss.includes("-webkit-text-fill-color: var(--helper-panel-ink)"),
    "helper panel headings force light ink on dark header (mobile contrast)",
  );
  assert(
    board.includes("grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]") &&
      board.includes("whitespace-nowrap") &&
      board.includes("data-helper-further-toggle"),
    "Weitere Spiele row keeps clock+VS layout without horizontal overflow traps",
  );
}
