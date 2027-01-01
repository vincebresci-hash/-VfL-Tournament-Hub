/**
 * Release 7.1 — Smart Tournament Control (LOCAL ONLY, synthetic data).
 *
 * Covers, against the disposable local Supabase stack seeded by
 * e2e/seed/ci-seed-release-7-1.mjs:
 *
 *   - admin login -> Steuerung (Control HQ): metrics, field boards, nav tab
 *   - Zeitmanagement panel (planned / predicted / actual, recompute, confirm dialog)
 *   - Smart Assistant (conflicts + proposals, information-only vs applicable)
 *   - Live-Nachrichten panel (draft -> preview -> publish -> pin -> withdraw) and
 *     its public / helper audience scoping
 *   - Helfer-Zugänge: issue token + QR via the admin UI, exchange in a clean
 *     browser context (no admin cookies), field board, start / score / pause /
 *     resume / finish, field scoping, revoke
 *   - public live page: interim (LIVE, Zwischenstand) vs official (Beendet)
 *   - negative helper paths (no token, malformed token, unknown token)
 *
 * Viewports (one dedicated tournament each, so nothing races):
 *   desktop  -> project desktop-chromium  (project default viewport)
 *   tablet   -> project desktop-chromium  (820x1180)
 *   mobile   -> project mobile-chromium   (390x844 override of Pixel 7)
 *
 * Screenshots: e2e/screenshots/release-7-1/<scenario>-<name>.png
 *
 * Never point this at a hosted/production URL (playwright.config.ts refuses
 * non-localhost; the optional DB probe below refuses non-local Supabase too).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { runIsolatedOriginLoad } from "./release-7-2-origin-load";
import { computeGroupStandings } from "../src/lib/schedule/standings";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import {
  expect,
  test,
  type Browser,
  type Locator,
  type Page,
  type TestInfo,
} from "@playwright/test";

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? "admin@example.invalid";
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "change-me";
const SLUG_PREFIX = process.env.E2E_SLUG_71 ?? "release71-control";
const SHOT_DIR = path.join("e2e", "screenshots", "release-7-1");

type ScenarioKey = "desktop" | "tablet" | "mobile";

type Scenario = {
  key: ScenarioKey;
  project: string;
  viewport?: { width: number; height: number };
};

const SCENARIOS: Scenario[] = [
  { key: "desktop", project: "desktop-chromium" },
  { key: "tablet", project: "desktop-chromium", viewport: { width: 820, height: 1180 } },
  { key: "mobile", project: "mobile-chromium", viewport: { width: 390, height: 844 } },
];

const controlPath = (slug: string) => `/admin/turniere/${slug}/steuerung`;

// ---------------------------------------------------------------------------
// shared helpers
// ---------------------------------------------------------------------------

async function login(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel(/e-?mail/i).fill(ADMIN_EMAIL);
  await page.getByLabel(/passwort/i).fill(ADMIN_PASSWORD);
  await Promise.all([
    page.waitForURL((url) => url.pathname.startsWith("/admin") && url.pathname !== "/admin/login"),
    page.getByRole("button", { name: /anmelden|login/i }).click(),
  ]);
}

async function shot(page: Page, prefix: string, name: string, mask: Locator[] = []) {
  mkdirSync(SHOT_DIR, { recursive: true });
  await page.screenshot({
    path: path.join(SHOT_DIR, `${prefix}-${name}.png`),
    fullPage: true,
    mask,
  });
}

/**
 * Optional read-only probe of the LOCAL stack (service role is available in CI
 * through GITHUB_ENV). Returns null when no local credentials are configured so
 * the UI assertions still run. Refuses anything that is not the local stack.
 */
function localServiceDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  if (!url || !key) return null;
  const parsed = new URL(url);
  if (
    parsed.protocol !== "http:" ||
    !["127.0.0.1", "localhost"].includes(parsed.hostname) ||
    parsed.port !== "54321" ||
    /ogopebvpojuvheimzged|supabase\.co/i.test(url)
  ) {
    throw new Error("Release 7.1 E2E refuses a non-local Supabase URL");
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

type MatchRow = {
  status: string;
  home_score: number | null;
  away_score: number | null;
  live_home_score: number | null;
  live_away_score: number | null;
  actual_started_at: string | null;
};

async function readMatchRow(matchId: string): Promise<MatchRow | null> {
  const db = localServiceDb();
  if (!db) return null;
  const { data, error } = await db
    .from("tournament_matches")
    .select(
      "status, home_score, away_score, live_home_score, live_away_score, actual_started_at",
    )
    .eq("id", matchId)
    .maybeSingle();
  if (error) throw new Error(`match probe failed: ${error.message}`);
  return (data as MatchRow | null) ?? null;
}

/** Tournament id == public live id. Read from the "Smart Live & QR" card (same as release-7-0). */
async function loadPublicId(page: Page, slug: string) {
  await page.goto(`/admin/turniere/${slug}/bearbeiten`);
  const liveUrlText = await page
    .locator("section")
    .filter({ hasText: "Smart Live & QR" })
    .locator("p.font-mono")
    .first()
    .textContent();
  const publicId = new URL(liveUrlText!.trim()).pathname.split("/").at(-1)!;
  expect(publicId).toMatch(/^[0-9a-f-]{36}$/);
  return publicId;
}

async function controlFields(page: Page) {
  const fields = await page.locator("[data-control-field]").evaluateAll((nodes) =>
    nodes.map((node) => ({
      id: node.getAttribute("data-control-field") ?? "",
      name: node.querySelector("h3")?.textContent?.trim() ?? "",
    })),
  );
  return fields.filter((field) => field.id && field.id !== "unassigned");
}

function metric(page: Page, label: string) {
  return page
    .locator('section[aria-label="Turnierkennzahlen"] > div')
    .filter({ hasText: new RegExp(`^${label}`) })
    .locator("p")
    .nth(1);
}

function fieldCard(page: Page, fieldName: string) {
  return page.locator(`section[aria-label="Feldübersicht ${fieldName}"]`);
}

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, "page must not scroll horizontally").toBeLessThanOrEqual(1);
}

async function openLivePage(browser: Browser, page: Page, publicId: string) {
  const context = await browser.newContext({
    viewport: page.viewportSize() ?? { width: 1280, height: 900 },
  });
  const spectator = await context.newPage();
  await spectator.goto(`/live/${publicId}`);
  return { context, spectator };
}

// ---- Live-Nachrichten panel helpers (labels read from LiveMessagesPanel.tsx) ----

function messagesPanel(page: Page) {
  return page.locator('[data-live-messages-panel="true"]');
}

function messageForm(page: Page) {
  return messagesPanel(page).locator('[data-live-message-form="true"]');
}

function formControl(form: Locator, labelStart: RegExp, tag: "select" | "input" | "textarea") {
  return form.locator("label").filter({ hasText: labelStart }).locator(tag);
}

async function saveMessageDraft(
  page: Page,
  input: { title: string; body: string; audience?: string; fieldName?: string; withPreview?: boolean },
) {
  const form = messageForm(page);
  await expect(form).toBeVisible();
  if (input.audience) {
    await formControl(form, /^Zielgruppe/, "select").selectOption({ label: input.audience });
  }
  if (input.fieldName) {
    await formControl(form, /^Feld/, "select").selectOption({ label: input.fieldName });
  }
  await formControl(form, /^Titel/, "input").fill(input.title);
  await formControl(form, /^Text/, "textarea").fill(input.body);

  if (input.withPreview) {
    await form.getByRole("button", { name: "Vorschau" }).click();
    const preview = form.locator('[data-live-message-preview="true"]');
    await expect(preview).toBeVisible();
    await expect(preview).toContainText(input.title);
  }

  await form.getByRole("button", { name: "Als Entwurf speichern" }).click();
  await expect(messagesPanel(page).getByText(/Entwurf gespeichert/)).toBeVisible();
  const row = messagesPanel(page).locator("[data-live-message-row]").filter({ hasText: input.title });
  await expect(row).toHaveAttribute("data-live-message-status", "draft");
  return row;
}

async function publishMessage(page: Page, row: Locator) {
  await row.getByRole("button", { name: "Veröffentlichen" }).click();
  await expect(messagesPanel(page).getByText("Nachricht veröffentlicht.")).toBeVisible();
  await expect(row).toHaveAttribute("data-live-message-status", "published");
}

// ---------------------------------------------------------------------------
// per-viewport scenarios
// ---------------------------------------------------------------------------

for (const scenario of SCENARIOS) {
  test.describe(`Release 7.1 Steuerung · ${scenario.key}`, () => {
    test.describe.configure({ mode: "serial" });
    if (scenario.viewport) test.use({ viewport: scenario.viewport });

    const slug = `${SLUG_PREFIX}-${scenario.key}`;
    const tag = scenario.key;
    let publicId = "";

    function scenarioTest(
      title: string,
      body: (args: { page: Page; browser: Browser }, info: TestInfo) => Promise<void>,
    ) {
      test(title, async ({ page, browser }, info) => {
        test.skip(
          info.project.name !== scenario.project,
          `${scenario.key} runs in ${scenario.project} only`,
        );
        await body({ page, browser }, info);
      });
    }

    scenarioTest("Control HQ: Kennzahlen, Feldübersicht, Navigation", async ({ page }) => {
      await login(page);
      publicId = await loadPublicId(page, slug);

      // Real navigation path: the "Steuerung" tab of the tournament admin chrome
      // (the chrome links by tournament id, so accept id or slug in the URL).
      await page.goto(`/admin/turniere/${slug}/spielplan`);
      await page.getByRole("navigation", { name: "Turnierbereiche" }).getByRole("link", { name: "Steuerung", exact: true }).click();
      await expect(page).toHaveURL(/\/admin\/turniere\/[^/]+\/steuerung$/);
      await expect(page).toHaveTitle(/Steuerung/);

      const hq = page.locator('[data-control-hq="true"]');
      await expect(hq).toBeVisible();
      await expect(page.getByRole("heading", { name: "Turniersteuerung" })).toBeVisible();
      await expect(hq.getByText("Control HQ", { exact: true })).toHaveCount(0);
      await expect(hq.getByText(/Release 7\.1/)).toHaveCount(0);
      await expect(hq.locator("[data-connection-panel]")).toBeVisible();

      // Seed: 3 fields, 9 scheduled matches, nothing live / finished / unassigned.
      await expect(metric(page, "Gesamt")).toHaveText("9");
      await expect(metric(page, "Geplant")).toHaveText("9");
      await expect(metric(page, "Live")).toHaveText("0");
      await expect(metric(page, "Beendet")).toHaveText("0");
      await expect(metric(page, "Felder")).toHaveText("3");
      await expect(metric(page, "Ohne Feld")).toHaveText("0");
      await expect(hq.getByText("Kein laufendes Spiel").first()).toBeVisible();

      const fields = await controlFields(page);
      expect(fields.map((field) => field.name)).toEqual(["Platz 1", "Platz 2", "Platz 3"]);
      for (const field of fields) {
        const card = fieldCard(page, field.name);
        await expect(card).toBeVisible();
        await expect(card).toContainText("0 live · 3 geplant · 0 beendet");
        await expect(card.getByText("Als Nächstes")).toBeVisible();
      }

      // All five Release-7.1 panels live on this page.
      await expect(page.locator('[data-control-time="true"]')).toBeVisible();
      await expect(page.locator('[data-control-assistant="true"]')).toBeVisible();
      await expect(page.locator('[data-live-messages-panel="true"]')).toBeVisible();
      await expect(page.locator('[data-helper-token-panel="true"]')).toBeVisible();

      await shot(page, tag, "01-control-hq");
    });

    scenarioTest("Zeitmanagement: geplant · Prognose · tatsächlich", async ({ page }) => {
      await login(page);
      await page.goto(controlPath(slug));
      const panel = page.locator('[data-control-time="true"]');
      await expect(panel).toBeVisible();
      await expect(panel.getByRole("heading", { name: "Geplant · Prognose · Tatsächlich" })).toBeVisible();
      for (const label of ["Geplantes Ende", "Prognose Turnierende", "Tatsächlich", "Max. Verzug"]) {
        await expect(panel.getByText(label, { exact: true })).toBeVisible();
      }
      await expect(panel.getByText("0 beendet")).toBeVisible();

      // One forecast row per field.
      await expect.poll(() => panel.locator("[data-time-field]").count()).toBeGreaterThanOrEqual(3);

      const recompute = panel.locator('[data-time-action="recompute"]');
      await expect(recompute).toBeEnabled();
      await recompute.click();
      await expect(panel).toBeVisible();
      await expect(panel.getByRole("alert")).toHaveCount(0);

      const applyPredictOnly = panel.locator('[data-time-action="apply-predict-only"]');
      const openReschedule = panel.locator('[data-time-action="open-reschedule-confirm"]');
      const noDeviation = panel.getByText("Keine Abweichung zum Spielplan – nichts zu übernehmen.");
      if (await noDeviation.isVisible()) {
        // Nothing late -> nothing to apply; the destructive reschedule stays disabled.
        await expect(applyPredictOnly).toBeDisabled();
        await expect(openReschedule).toBeDisabled();
        await expect(panel.locator('[data-time-action="draft-delay-message"]')).toBeDisabled();
      } else {
        // Proposals exist: rescheduling needs an explicit second confirmation, Abbrechen writes nothing.
        await openReschedule.click();
        const dialog = page.locator('[data-reschedule-dialog="true"]');
        await expect(dialog.getByRole("alertdialog")).toBeVisible();
        await expect(dialog.getByText("Spielplan wirklich verschieben?")).toBeVisible();
        await dialog.getByRole("button", { name: "Abbrechen" }).click();
        await expect(dialog).toHaveCount(0);
      }
      await shot(page, tag, "02-time-management");
    });

    scenarioTest("Smart Assistant: Panel, Konfliktliste, kein Auto-Anwenden", async ({ page }) => {
      await login(page);
      await page.goto(controlPath(slug));
      const panel = page.locator('[data-control-assistant="true"]');
      await expect(panel).toBeVisible();
      await expect(panel.getByRole("heading", { name: /Konflikte & Vorschläge/ })).toBeVisible();
      await expect(panel.getByText("Regelbasierte Prüfung ohne KI.", { exact: false })).toBeVisible();
      // Either "no conflicts" or a severity-grouped list - never a blank panel.
      await expect(
        panel.locator("[data-assistant-empty], [data-assistant-issue]").first(),
      ).toBeVisible();
      // Nothing is applied just by looking.
      await expect(panel.locator('[data-assistant-success="true"]')).toHaveCount(0);
      await expect(panel.getByRole("button", { name: "Änderung anwenden" })).toHaveCount(0);
      await shot(page, tag, "03-assistant");
    });

    scenarioTest("Live-Nachrichten: Entwurf → Vorschau → veröffentlichen → anheften → zurückziehen", async ({ page, browser }) => {
      test.setTimeout(120_000);
      await login(page);
      if (!publicId) publicId = await loadPublicId(page, slug);
      await page.goto(controlPath(slug));

      const panel = messagesPanel(page);
      await expect(panel).toBeVisible();
      await expect(panel.getByRole("heading", { name: /Hinweise & Meldungen/ })).toBeVisible();
      await expect(panel.getByText("Nachrichten starten immer als Entwurf.", { exact: false })).toBeVisible();

      const title = `R71 Info ${tag} ${Date.now()}`;
      const row = await saveMessageDraft(page, {
        title,
        body: "Synthetischer Hinweis der Turnierleitung (E2E).",
        withPreview: true,
      });

      // Draft is NOT public yet.
      const { context, spectator } = await openLivePage(browser, page, publicId);
      await expect(spectator.getByText(title)).toHaveCount(0);

      await publishMessage(page, row);
      await spectator.reload();
      const publicBanner = spectator.locator('[data-live-messages="public"]');
      await expect(publicBanner).toBeVisible();
      await expect(publicBanner).toContainText(title);

      await row.getByRole("button", { name: "Anheften" }).click();
      await expect(panel.getByText("Nachricht angeheftet.")).toBeVisible();
      await expect(row).toContainText("Angeheftet");
      await shot(page, tag, "04-live-messages");

      // Withdraw needs a confirmation dialog; it vanishes from the public page afterwards.
      await row.getByRole("button", { name: "Zurückziehen" }).click();
      const dialog = page.locator('[data-withdraw-dialog="true"]');
      await expect(dialog.getByText("Nachricht zurückziehen?")).toBeVisible();
      await dialog.getByRole("button", { name: "Ja, zurückziehen" }).click();
      await expect(panel.getByText("Nachricht zurückgezogen.")).toBeVisible();
      await expect(row).toHaveAttribute("data-live-message-status", "withdrawn");
      await spectator.reload();
      await expect(spectator.getByText(title)).toHaveCount(0);
      await context.close();
    });

    scenarioTest("Helfer: Token → Session → Live-Scoring → öffentlich Zwischenstand vs offiziell → Widerruf", async ({ page, browser }) => {
      test.setTimeout(300_000);
      await login(page);
      if (!publicId) publicId = await loadPublicId(page, slug);
      await page.goto(controlPath(slug));

      const fields = await controlFields(page);
      expect(fields.length).toBe(3);
      const [field1, field2] = fields;

      // ---- 1. audience-scoped messages (helpers + one field), never public ----
      const stamp = Date.now();
      const fieldTitle = `R71 Nur ${field1.name} ${tag} ${stamp}`;
      const helpersTitle = `R71 Alle Helfer ${tag} ${stamp}`;
      const fieldRow = await saveMessageDraft(page, {
        title: fieldTitle,
        body: "Nur für dieses Feld sichtbar.",
        audience: "Nur ein Feld (Helfer)",
        fieldName: field1.name,
      });
      await publishMessage(page, fieldRow);
      const helpersRow = await saveMessageDraft(page, {
        title: helpersTitle,
        body: "Für alle Helfer sichtbar.",
        audience: "Alle Helfer",
      });
      await publishMessage(page, helpersRow);

      // ---- 2. issue helper token via the admin UI ----
      const panel = page.locator('[data-helper-token-panel="true"]');
      await expect(panel.getByRole("heading", { name: "Helfer-Zugänge pro Feld" })).toBeVisible();
      const activeBefore = Number(
        (await panel.getByText(/^Zugänge \(\d+ aktiv\)/).textContent())?.match(/\((\d+) aktiv\)/)?.[1] ?? "0",
      );
      if (activeBefore === 0) {
        await expect(panel.getByRole("button", { name: "Alle deaktivieren" })).toBeDisabled();
      }
      const tokenLabel = `E2E Helfer ${tag} ${stamp}`;
      // Multi-field select (R7.1.1 P1): exactly this one field → single-field access.
      await panel.getByRole("button", { name: "Auswahl löschen" }).click();
      await panel.getByRole("checkbox", { name: field1.name, exact: true }).check();
      const issueButton = panel.getByRole("button", { name: "Zugang erstellen" });
      await expect(issueButton).toBeDisabled(); // label required
      await panel.locator("label").filter({ hasText: /^Bezeichnung/ }).locator("input").fill(tokenLabel);
      await panel.locator("label").filter({ hasText: /^Gültigkeit/ }).locator("select").selectOption({ label: "6 Stunden" });
      await issueButton.click();

      await expect(
        panel.getByText(/Helfer-Zugang erstellt\. QR und Link sind 30 Minuten erneut abrufbar\./),
      ).toBeVisible();
      await expect(panel.locator('[data-helper-reveal-countdown="true"]')).toBeVisible();
      const issued = panel.locator('[data-helper-issued="true"]');
      await expect(issued).toBeVisible();
      await expect(issued.getByAltText(`Helfer-QR für ${field1.name}`)).toBeVisible();
      await expect(issued).toContainText(`${field1.name} · ${tokenLabel}`);
      await expect(issued.getByRole("button", { name: "Link kopieren" })).toBeVisible();
      await expect(issued.getByRole("button", { name: "Drucken" })).toBeVisible();
      const accessText = (await issued.locator("p.break-all").first().textContent())?.trim() ?? "";
      expect(accessText).toContain("/helper?token=");
      const accessUrl = new URL(accessText);
      const tokenRow = panel
        .locator('li[data-helper-token-state="active"]')
        .filter({ hasText: `${field1.name} · ${tokenLabel}` });
      await expect(tokenRow).toHaveCount(1);
      await expect(panel.getByText(`Zugänge (${activeBefore + 1} aktiv)`)).toBeVisible();
      // The one-time link is a credential: keep it out of the screenshot artifact.
      await shot(page, tag, "05-helper-token-panel", [issued.locator("p.break-all"), issued.locator("img")]);

      // ---- 3. helper opens the link in a CLEAN context (no admin cookies) ----
      const viewport = page.viewportSize() ?? { width: 1280, height: 900 };
      const helperContext = await browser.newContext({ viewport });
      const helper = await helperContext.newPage();
      await helper.goto(`${accessUrl.pathname}${accessUrl.search}`);
      await helper.waitForURL(new RegExp(`/helper/feld/${field1.id}$`), { timeout: 30_000 });
      expect(helper.url()).not.toContain("token=");

      const board = helper.locator('[data-helper-board="true"]');
      await expect(board).toBeVisible();
      await expect(helper.getByRole("heading", { level: 1, name: field1.name })).toBeVisible();
      await expect(board).toContainText("R7.1 Steuerung");
      await expect(board.locator("[data-connection-panel]")).toBeVisible();

      // messages: helpers + own field are visible here...
      const helperMessages = helper.locator('[data-helper-messages="true"]');
      await expect(helperMessages).toContainText(fieldTitle);
      await expect(helperMessages).toContainText(helpersTitle);
      await expect(helperMessages.locator('[data-helper-message-audience="fields"]')).toHaveCount(1);
      await expect(helperMessages.locator('[data-helper-message-audience="helpers"]')).toHaveCount(1);

      // ...field scoping: another field's URL redirects back to the own field.
      await helper.goto(`/helper/feld/${field2.id}`);
      await helper.waitForURL(new RegExp(`/helper/feld/${field1.id}$`));
      await expect(helper.getByRole("heading", { level: 1, name: field1.name })).toBeVisible();

      await expect(helper.getByRole("heading", { name: "Nächstes Spiel" })).toBeVisible();
      await expect(helper.getByRole("heading", { name: "Weitere Spiele" })).toBeVisible();
      await expect(helper.getByRole("button", { name: "Spiel starten" })).toBeEnabled();
      if (scenario.key !== "desktop") await expectNoHorizontalOverflow(helper);
      await shot(helper, tag, "06-helper-board-ready");

      // ---- 4. public live page must not leak helper / field messages ----
      const { context: spectatorContext, spectator } = await openLivePage(browser, page, publicId);
      await expect(spectator.getByText(fieldTitle)).toHaveCount(0);
      await expect(spectator.getByText(helpersTitle)).toHaveCount(0);

      // ---- 5. live scoring: start ----
      const scheduledPanel = helper.locator('[data-helper-match][data-helper-status="scheduled"]').first();
      const matchId = await scheduledPanel.getAttribute("data-helper-match");
      expect(matchId).toBeTruthy();
      const matchPanel = helper.locator(`[data-helper-match="${matchId}"]`);

      await helper.getByRole("button", { name: "Spiel starten" }).click();
      await expect(matchPanel).toHaveAttribute("data-helper-status", "live");
      await expect(helper.getByRole("heading", { name: "Aktuelles Spiel" })).toBeVisible();
      await expect(matchPanel.getByText(/Läuft/)).toBeVisible();
      await expect(matchPanel.locator('[data-match-countdown="running"]')).toBeVisible();
      await expect(matchPanel.getByText("Zwischenstand – wird erst mit „Spiel beenden“ offiziell gewertet.")).toBeVisible();
      await expect(matchPanel.locator('[aria-label="Heim: 0"]')).toBeVisible();
      await expect(matchPanel.locator('[aria-label="Gast: 0"]')).toBeVisible();

      // ---- 6. score: Heim +1, Gast +1, Gast −1 -> 1 : 0 ----
      const plusButtons = matchPanel.getByRole("button", { name: /Tor \+1$/ });
      const minusButtons = matchPanel.getByRole("button", { name: /Tor [−-]1$/ });
      if (scenario.key !== "desktop") {
        // touch targets must stay comfortably large on tablet / phone
        const box = await plusButtons.first().boundingBox();
        expect(box).not.toBeNull();
        expect(box!.height).toBeGreaterThanOrEqual(44);
        expect(box!.width).toBeGreaterThanOrEqual(44);
      }
      await plusButtons.first().click();
      await expect(matchPanel.locator('[aria-label="Heim: 1"]')).toBeVisible();
      await plusButtons.nth(1).click();
      await expect(matchPanel.locator('[aria-label="Gast: 1"]')).toBeVisible();
      await minusButtons.nth(1).click();
      await expect(matchPanel.locator('[aria-label="Gast: 0"]')).toBeVisible();
      await expect(matchPanel.locator('[aria-label="Heim: 1"]')).toBeVisible();
      await shot(helper, tag, "07-helper-live-scoring");

      // interim only in the database: official columns untouched
      const interimRow = await readMatchRow(matchId!);
      if (interimRow) {
        expect(interimRow.status).toBe("live");
        expect(interimRow.live_home_score).toBe(1);
        expect(interimRow.live_away_score).toBe(0);
        expect(interimRow.home_score).toBeNull();
        expect(interimRow.away_score).toBeNull();
      }

      // ---- 7. public live page: interim score is LIVE, never "Beendet" ----
      const mainMatch = spectator.locator('section[aria-label="Hauptspiel"] article[aria-label*="Stand 1 : 0"]');
      // The public spectator view may be one 30-second snapshot behind.
      await expect.poll(async () => {
        await spectator.reload();
        return await mainMatch.isVisible();
      }, { timeout: 45_000, intervals: [3_000, 5_000] }).toBe(true);
      await expect(mainMatch).toBeVisible();
      await expect(mainMatch).toContainText("LIVE");
      await expect(mainMatch).not.toContainText("Beendet");
      await expect(spectator.getByText("Läuft gerade").first()).toBeVisible();
      await expect(spectator.locator('article[aria-label*="Stand 1 : 0"]', { hasText: "Beendet" })).toHaveCount(0);
      await shot(spectator, tag, "08-public-live-interim");

      // ---- 8. admin Control HQ + time panel reflect the live match ----
      await page.goto(controlPath(slug));
      await expect(metric(page, "Live")).toHaveText("1");
      await expect(metric(page, "Geplant")).toHaveText("8");
      const card1 = fieldCard(page, field1.name);
      await expect(card1).toContainText("1 live · 2 geplant · 0 beendet");
      await expect(card1.getByText("Aktiv", { exact: true })).toBeVisible();
      const timePanel = page.locator('[data-control-time="true"]');
      await expect(timePanel.locator('[aria-label="Laufende Spiele"]')).toBeVisible();
      await expect(timePanel.locator("[data-match-countdown]").first()).toBeVisible();
      await shot(page, tag, "09-control-hq-live");

      // ---- 9. pause / resume ----
      await matchPanel.getByRole("button", { name: "Pause", exact: true }).click();
      await expect(matchPanel.getByText(/Pausiert/).first()).toBeVisible();
      await expect(matchPanel.locator('[data-match-countdown="paused"]')).toBeVisible();
      await matchPanel.getByRole("button", { name: "Fortsetzen", exact: true }).click();
      await expect(matchPanel.locator('[data-match-countdown="running"]')).toBeVisible();

      // ---- 9b. Spiel zurücksetzen (confirm / cancel / accept) → scheduled, no auto-start ----
      await matchPanel.getByRole("button", { name: "Spiel zurücksetzen" }).click();
      const resetConfirm = matchPanel.locator('[data-helper-reset-confirm="true"]');
      await expect(resetConfirm).toBeVisible();
      await expect(resetConfirm).toContainText("Paarung, Zeit und Feld bleiben erhalten");
      await expect(resetConfirm).toContainText("Das nächste Spiel startet nicht automatisch");
      await resetConfirm.getByRole("button", { name: "Abbrechen" }).click();
      await expect(matchPanel).toHaveAttribute("data-helper-status", "live");
      await matchPanel.getByRole("button", { name: "Spiel zurücksetzen" }).click();
      await expect(matchPanel.locator('[data-helper-reset-confirm="true"]')).toBeVisible();
      await matchPanel.locator('[data-helper-reset-confirm-action="true"]').click();
      await expect(matchPanel).toHaveAttribute("data-helper-status", "scheduled");
      await expect(helper.getByRole("button", { name: "Spiel starten" })).toBeEnabled();
      await expect(helper.getByRole("heading", { name: "Aktuelles Spiel" })).toHaveCount(0);
      const resetRow = await readMatchRow(matchId!);
      if (resetRow) {
        expect(resetRow.status).toBe("scheduled");
        expect(resetRow.live_home_score).toBeNull();
        expect(resetRow.live_away_score).toBeNull();
        expect(resetRow.actual_started_at).toBeNull();
        expect(resetRow.home_score).toBeNull();
        expect(resetRow.away_score).toBeNull();
      }
      await shot(helper, tag, "09b-helper-after-reset");

      // Restart + restore interim 1:0 so the finish path stays unchanged.
      await helper.getByRole("button", { name: "Spiel starten" }).click();
      await expect(matchPanel).toHaveAttribute("data-helper-status", "live");
      await matchPanel.getByRole("button", { name: /Tor \+1$/ }).first().click();
      await expect(matchPanel.locator('[aria-label="Heim: 1"]')).toBeVisible();

      // ---- 10. finish (explicit confirmation) -> official result ----
      await matchPanel.getByRole("button", { name: "Spiel beenden", exact: true }).click();
      await expect(matchPanel.getByRole("button", { name: "Ja, Spiel beenden" })).toBeVisible();
      await matchPanel.getByRole("button", { name: "Abbrechen" }).click(); // cancel keeps it live
      await expect(matchPanel).toHaveAttribute("data-helper-status", "live");
      await matchPanel.getByRole("button", { name: "Spiel beenden", exact: true }).click();
      await matchPanel.getByRole("button", { name: "Ja, Spiel beenden" }).click();

      await expect(helper.locator(`[data-helper-match="${matchId}"]`)).toHaveCount(0);
      const recent = helper.locator("section").filter({ has: helper.getByRole("heading", { name: "Zuletzt beendet" }) });
      // Canonical official label uses "1:0" (and "1:1 (4:3 n.E.)" for shootouts).
      await expect(recent).toContainText("1:0");
      await expect(recent).toContainText("Offizielles Ergebnis");
      // the next match of the field is startable again
      await expect(helper.getByRole("heading", { name: "Nächstes Spiel" })).toBeVisible();
      await expect(helper.getByRole("button", { name: "Spiel starten" })).toBeEnabled();
      await shot(helper, tag, "10-helper-after-finish");

      const officialRow = await readMatchRow(matchId!);
      if (officialRow) {
        expect(officialRow.status).toBe("completed");
        expect(officialRow.home_score).toBe(1);
        expect(officialRow.away_score).toBe(0);
      }

      // ---- 11. public: official result under "Letzte Ergebnisse" ----
      const official = spectator.locator('article[aria-label*="Stand 1 : 0"]', { hasText: "Beendet" }).first();
      await expect.poll(async () => {
        await spectator.reload();
        return await official.isVisible();
      }, { timeout: 45_000, intervals: [3_000, 5_000] }).toBe(true);
      await expect(official).toBeVisible();
      await expect(spectator.getByText("Letzte Ergebnisse").first()).toBeVisible();
      await expect(spectator.locator('article[aria-label*="Stand 1 : 0"]', { hasText: "LIVE" })).toHaveCount(0);
      await shot(spectator, tag, "11-public-live-official");
      await spectatorContext.close();

      // ---- 12. admin: finished match is counted, official score on the board ----
      await page.goto(controlPath(slug));
      await expect(metric(page, "Live")).toHaveText("0");
      await expect(metric(page, "Beendet")).toHaveText("1");
      await expect(fieldCard(page, field1.name)).toContainText("0 live · 2 geplant · 1 beendet");
      await expect(fieldCard(page, field1.name).getByText("Zuletzt beendet")).toBeVisible();
      await expect(fieldCard(page, field1.name)).toContainText("1:0");
      await shot(page, tag, "12-control-hq-after-finish");

      // ---- 13. revoke: session dies, link is dead ----
      const revokePanel = page.locator('[data-helper-token-panel="true"]');
      const activeRow = revokePanel
        .locator('li[data-helper-token-state="active"]')
        .filter({ hasText: `${field1.name} · ${tokenLabel}` });
      await expect(activeRow).toHaveCount(1);
      await activeRow.getByRole("button", { name: "Widerrufen" }).click();
      await expect(revokePanel.getByText(/widerrufen\./)).toBeVisible();
      await expect(
        revokePanel
          .locator('li[data-helper-token-state="revoked"]')
          .filter({ hasText: `${field1.name} · ${tokenLabel}` }),
      ).toHaveCount(1);

      await helper.reload();
      await expect(helper.getByRole("heading", { name: "Zugang abgelaufen" })).toBeVisible();
      await expect(helper.locator('[data-helper-board="true"]')).toHaveCount(0);
      await helperContext.close();

      const retryContext = await browser.newContext({ viewport });
      const retry = await retryContext.newPage();
      await retry.goto(`${accessUrl.pathname}${accessUrl.search}`);
      // scoped to <main>: Next's route announcer is a second role=alert outside it
      await expect(retry.locator('main [role="alert"]')).toContainText("ungültig, abgelaufen oder widerrufen");
      await expect(retry.locator('[data-helper-board="true"]')).toHaveCount(0);
      await shot(retry, tag, "13-helper-revoked-link");
      await retryContext.close();
    });
  });
}

// ---------------------------------------------------------------------------
// desktop-only: Schnellsteuerung + Meine Mannschaft polish smoke
// ---------------------------------------------------------------------------

test.describe("Release 7.1 Schnellsteuerung + Favoriten", () => {
  test("Ergebnisse hosts Schnellsteuerung; Live shows Meine Mannschaft logos/star", async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "desktop-chromium", "runs once on desktop");
    await login(page);
    const slug = `${SLUG_PREFIX}-desktop`;
    await page.goto(`/admin/turniere/${slug}/ergebnisse`);
    const quick = page.locator('[data-tournament-quick-control="true"]');
    await expect(quick).toBeVisible();
    await expect(quick.getByRole("heading", { name: "Schnellsteuerung" })).toBeVisible();
    await expect(quick.locator("[data-quick-control-field]").first()).toBeVisible();
    await shot(page, "polish", "20-schnellsteuerung");

    const id = await loadPublicId(page, slug);
    await page.goto(`/live/${id}`);
    const favorites = page.locator('section[aria-labelledby="favorite-teams-heading"]');
    await expect(favorites).toBeVisible();
    await expect(favorites.getByRole("heading", { name: "Meine Mannschaft" })).toBeVisible();
    // Team chips only — exclude the share button that appears after selection.
    const firstTeam = favorites.locator("button[aria-pressed]").first();
    await expect(firstTeam).toBeVisible();
    const box = await firstTeam.boundingBox();
    expect(box).not.toBeNull();
    expect((box?.height ?? 0) >= 44).toBeTruthy();
    await firstTeam.click();
    await expect(firstTeam).toHaveAttribute("aria-pressed", "true");
    await shot(page, "polish", "21-meine-mannschaft");
  });
});

// ---------------------------------------------------------------------------
// desktop-only: conflict assistant on a dedicated overlapping-fields tournament
// ---------------------------------------------------------------------------

test.describe("Release 7.1 Smart Assistant · Konflikt", () => {
  test("Feldüberschneidung: Kritisch-Gruppe, Info-only-Vorschlag, bestätigungspflichtige Anwendung", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop-chromium", "conflict flow runs once, in the desktop project");
    test.setTimeout(120_000);
    await login(page);
    await page.goto(controlPath(`${SLUG_PREFIX}-conflict`));

    const panel = page.locator('[data-control-assistant="true"]');
    await expect(panel).toBeVisible();
    const critical = panel.locator('[data-assistant-severity="critical"]');
    await expect(critical).toBeVisible();
    await expect(critical).toContainText(/Kritisch \(\d+\)/);

    const issue = critical
      .locator("[data-assistant-issue]")
      .filter({ hasText: /Feldüberschneidung auf Platz 1/ });
    await expect(issue).toHaveCount(1);
    await expect(issue).toContainText("dasselbe Feld zur selben Zeit");
    await shot(page, "conflict", "14-assistant-conflict");

    // Information-only proposal: preview text, never an apply button.
    const manual = issue.getByRole("button", { name: /Manuell prüfen/ });
    await expect(manual).toBeVisible();
    await manual.click();
    await expect(manual).toHaveAttribute("aria-expanded", "true");
    await expect(issue.getByText("Keine automatische Änderung – nur zur Kenntnis.")).toBeVisible();
    await expect(issue.getByRole("button", { name: "Änderung anwenden" })).toHaveCount(0);
    await manual.click();
    await expect(manual).toHaveAttribute("aria-expanded", "false");

    // Applicable proposal (prediction only): needs fresh preview + explicit confirm checkbox.
    const predict = issue.getByRole("button", { name: /Spätere Spiele nur als Prognose verschieben/ });
    if ((await predict.count()) === 0) {
      test.info().annotations.push({
        type: "note",
        description: "prediction proposal not offered for this overlap - apply flow not exercised",
      });
      return;
    }
    await predict.click();
    const confirm = issue.locator('[data-assistant-confirm="true"]');
    const apply = issue.getByRole("button", { name: "Änderung anwenden" });
    await expect(confirm).toBeEnabled({ timeout: 20_000 }); // enabled only after the server preview arrived
    await expect(issue.locator('[data-assistant-impact="true"]')).toBeVisible();
    await expect(apply).toBeDisabled();
    await confirm.check();
    await expect(apply).toBeEnabled();
    await shot(page, "conflict", "15-assistant-preview-confirm");
    await apply.click();

    await expect(panel.locator('[data-assistant-error="true"]')).toHaveCount(0);
    await expect(panel.locator('[data-assistant-success="true"]')).toContainText("Spiel(e) angepasst");
    await expect(panel.locator('[data-assistant-success="true"]')).toContainText("protokolliert");
  });
});

// ---------------------------------------------------------------------------
// desktop-only: negative helper / auth paths (no token, malformed, unknown)
// ---------------------------------------------------------------------------

test.describe("Release 7.1.1 Helfer · Multi-Field", () => {
  test("2 Felder: Admin-Multi-Select → Link/QR → Übersicht → Einzelfeld → Widerruf", async ({
    browser,
    page,
  }, info) => {
    test.skip(
      info.project.name !== "desktop-chromium",
      "multi-field browser proof runs once in the desktop project (isolated local seed)",
    );
    test.setTimeout(180_000);

    const slug = `${SLUG_PREFIX}-desktop`;
    await login(page);
    await page.goto(controlPath(slug));
    const fields = await controlFields(page);
    expect(fields.length).toBeGreaterThanOrEqual(2);
    const [field1, field2] = fields;

    const panel = page.locator('[data-helper-token-panel="true"]');
    await expect(panel.getByRole("heading", { name: "Helfer-Zugänge pro Feld" })).toBeVisible();
    const stamp = Date.now();
    const tokenLabel = `E2E Multi ${stamp}`;
    await panel.getByRole("button", { name: "Auswahl löschen" }).click();
    await panel.getByRole("checkbox", { name: field1.name, exact: true }).check();
    await panel.getByRole("checkbox", { name: field2.name, exact: true }).check();
    await panel.locator("label").filter({ hasText: /^Bezeichnung/ }).locator("input").fill(tokenLabel);
    await panel.locator("label").filter({ hasText: /^Gültigkeit/ }).locator("select").selectOption({
      label: "1 Stunde",
    });
    await panel.getByRole("button", { name: "Zugang erstellen" }).click();
    await expect(
      panel.getByText(/Helfer-Zugang erstellt\. QR und Link sind 30 Minuten erneut abrufbar\./),
    ).toBeVisible();
    const issued = panel.locator('[data-helper-issued="true"]');
    await expect(issued).toBeVisible();
    await expect(issued).toContainText(field1.name);
    await expect(issued).toContainText(field2.name);
    await expect(issued).toContainText(tokenLabel);
    const accessText = (await issued.locator("p.break-all").first().textContent())?.trim() ?? "";
    expect(accessText).toContain("/helper?token=");
    const accessUrl = new URL(accessText);
    // Issued QR must list both real field names (admin multi-select → one link).
    await expect(issued.locator("p").filter({ hasText: tokenLabel }).first()).toContainText(
      field1.name,
    );
    await expect(issued.locator("p").filter({ hasText: tokenLabel }).first()).toContainText(
      field2.name,
    );

    const helperContext = await browser.newContext({
      viewport: page.viewportSize() ?? { width: 1280, height: 900 },
    });
    const helper = await helperContext.newPage();
    await helper.goto(`${accessUrl.pathname}${accessUrl.search}`);
    await helper.waitForURL(/\/helper\/uebersicht$/, { timeout: 30_000 });
    expect(helper.url()).not.toContain("token=");
    await expect(helper.locator('[data-helper-overview="true"]')).toBeVisible();
    await expect(helper.getByRole("heading", { name: "Meine Felder" })).toBeVisible();
    await expect(helper.locator('[data-helper-overview-live="true"]')).toHaveCount(1);
    await expect(helper.locator('[data-helper-overview-field]')).toHaveCount(2);
    await expect(helper.locator('[data-helper-board-chrome="overview-card"]')).toHaveCount(2);
    await expect(helper.locator('[data-connection-panel]')).toHaveCount(1);
    await expect(helper.locator('[data-helper-field-switcher="true"]')).toBeVisible();
    await expect(helper.locator('[data-helper-overview-link="true"]')).toBeVisible();
    await shot(helper, "multi-field", "01-overview-2-fields");

    await helper.getByRole("link", { name: "Nur dieses Feld" }).first().click();
    await helper.waitForURL(new RegExp(`/helper/feld/(${field1.id}|${field2.id})$`));
    await expect(helper.locator('[data-helper-board-chrome="standalone"]')).toBeVisible();
    await expect(helper.locator('[data-helper-field-switcher="true"]')).toBeVisible();
    await helper.locator('[data-helper-overview-link="true"]').click();
    await helper.waitForURL(/\/helper\/uebersicht$/);
    await expect(helper.locator('[data-helper-overview="true"]')).toBeVisible();
    await helperContext.close();

    // Best-effort cleanup (list refresh can race with parallel control tests).
    await page.goto(controlPath(slug));
    const revokeBtn = page
      .locator('[data-helper-token-panel="true"] li')
      .filter({ hasText: tokenLabel })
      .getByRole("button", { name: "Widerrufen" });
    if (await revokeBtn.count()) {
      await revokeBtn.first().click();
    }
  });
});

test.describe("Release 7.1 Helfer · Negativpfade", () => {
  test("ohne Anmeldung, ohne Token, ungültiger und unbekannter Token", async ({ browser, page }, info) => {
    test.skip(info.project.name !== "desktop-chromium", "negative paths run once, in the desktop project");

    // Control HQ is admin-only.
    await page.goto(controlPath(`${SLUG_PREFIX}-desktop`));
    await expect(page).toHaveURL(/\/admin\/login/);

    const context = await browser.newContext();
    const anon = await context.newPage();

    // no token, no session
    await anon.goto("/helper");
    await expect(anon.getByRole("heading", { name: "Helfer-Zugang" })).toBeVisible();
    await expect(anon.getByText("Kein aktiver Helfer-Zugang.")).toBeVisible();

    // field board without a session
    await anon.goto("/helper/feld/00000000-0000-4000-8000-000000000000");
    await expect(anon.getByRole("heading", { name: "Zugang abgelaufen" })).toBeVisible();

    // malformed token (fails the format check on the server page, no exchange call)
    await anon.goto("/helper?token=nicht%20gueltig!");
    await expect(anon.getByText("Der Helfer-Link ist ungültig.")).toBeVisible();

    // well-formed but unknown token -> generic 401 message from the exchange API
    await anon.goto(`/helper?token=${"A".repeat(43)}`);
    await expect(anon.locator('main [role="alert"]')).toContainText("ungültig, abgelaufen oder widerrufen");
    await expect(anon.locator('[data-helper-board="true"]')).toHaveCount(0);
    expect(anon.url()).not.toContain("token=");
    await shot(anon, "negative", "16-helper-unknown-token");

    await context.close();
  });

  test("Exchange-API: Fehlerantworten ohne Token-Echo, kein Caching", async ({ request }, info) => {
    test.skip(info.project.name !== "desktop-chromium", "API contract runs once, in the desktop project");

    const bad = await request.post("/api/helper/exchange", { data: { token: "!!not valid!!" } });
    expect(bad.status()).toBe(400);
    expect(bad.headers()["cache-control"]).toContain("no-store");
    const badBody = await bad.json();
    expect(badBody.ok).toBe(false);
    expect(JSON.stringify(badBody)).not.toContain("not valid");

    const unknownToken = "B".repeat(43);
    const unknown = await request.post("/api/helper/exchange", { data: { token: unknownToken } });
    expect(unknown.status()).toBe(401);
    expect(unknown.headers()["cache-control"]).toContain("no-store");
    expect(JSON.stringify(await unknown.json())).not.toContain(unknownToken);
    expect(unknown.headers()["set-cookie"] ?? "").not.toContain("vfl_helper_session");
  });
});

// Real HTTP traffic on the isolated CI app, paced as 100–1500 spectators
// refreshing once per minute. Three real helper browser sessions remain active.
// No hosted URL is accepted; no production DB or WAF is exercised by this test.
test("Spectator snapshot load and three helper fields (local only)", async ({ browser, page, baseURL }, info) => {
  test.skip(info.project.name !== "desktop-chromium", "load runs once in the desktop project");
  test.setTimeout(14 * 60_000);
  const origin = new URL(baseURL ?? "http://localhost:3000");
  if (origin.protocol !== "http:" || !["localhost", "127.0.0.1"].includes(origin.hostname) || origin.port !== "3000") {
    throw new Error("Spectator load refuses non-local application");
  }
  if (!localServiceDb()) throw new Error("Spectator load requires disposable local Supabase");
  const slug = `${SLUG_PREFIX}-spectator-load`;
  await login(page);
  const publicId = await loadPublicId(page, slug);
  // Enable opt-in through the real admin controls (disposable seeded tournament).
  const tickerSettings=page.locator("section").filter({has:page.getByRole("heading",{name:"Live-Ticker & Toranimation",exact:true})});
  await tickerSettings.getByRole("checkbox",{name:"Toranimation",exact:true}).check();
  await tickerSettings.getByRole("checkbox",{name:"Aufklappbarer Torverlauf",exact:true}).check();
  await tickerSettings.getByRole("button",{name:"Einstellungen speichern"}).click();
  await expect(tickerSettings.getByRole("status")).toHaveText("Gespeichert.");
  await page.goto(controlPath(slug));
  const fields = await controlFields(page);
  expect(fields).toHaveLength(3);
  const panel = page.locator('[data-helper-token-panel="true"]');
  const helpers: { context: Awaited<ReturnType<Browser["newContext"]>>; page: Page; id: string }[] = [];
  try {
    for (const field of fields) {
      const label = `Load helper ${field.name} ${Date.now()}`;
      await panel.getByRole("button", { name: "Auswahl löschen" }).click();
      await panel.getByRole("checkbox", { name: field.name, exact: true }).check();
      await panel.locator("label").filter({ hasText: /^Bezeichnung/ }).locator("input").fill(label);
      await panel.locator("label").filter({ hasText: /^Gültigkeit/ }).locator("select").selectOption({ label: "6 Stunden" });
      await panel.getByRole("button", { name: "Zugang erstellen" }).click();
      const issued = panel.locator('[data-helper-issued="true"]').filter({ hasText: label });
      await expect(issued).toBeVisible();
      const access = new URL((await issued.locator("p.break-all").first().textContent())!.trim());
      const context = await browser.newContext({ baseURL: origin.origin });
      const helper = await context.newPage();
      await helper.goto(access.pathname + access.search);
      await helper.waitForURL(new RegExp(`/helper/feld/${field.id}$`));
      const match = helper.locator('[data-helper-match][data-helper-status="scheduled"]').first();
      const id = await match.getAttribute("data-helper-match");
      expect(id).toBeTruthy();
      helpers.push({ context, page: helper, id: id! });
      // Settings stay off the scoring surface until opened, and only affect this field.
      const tickerButton=helper.locator("[data-helper-goal-ticker-button]");
      await expect(tickerButton).toBeVisible();
      if (helpers.length===1) {
        await tickerButton.click();
        const tickerPanel=tickerButton.locator("..");
        await tickerPanel.getByRole("combobox",{name:"Tor-Sponsor"}).selectOption("none");
        await tickerPanel.getByRole("button",{name:"Speichern",exact:true}).click();
        await expect(tickerPanel.getByText("Gespeichert.",{exact:true})).toBeVisible();
        const fieldSettings=await localServiceDb()!.from("tournament_goal_ticker_fields").select("enabled,sponsor_mode").eq("field_id",field.id).single();
        expect(fieldSettings.error).toBeNull();
        expect(fieldSettings.data).toEqual({enabled:true,sponsor_mode:"none"});
        await tickerButton.click();
      }
      await helper.getByRole("button", { name: "Spiel starten" }).click();
      await expect(helper.locator(`[data-helper-match="${id}"]`)).toHaveAttribute("data-helper-status", "live");
      // Helper table must be available without public navigation.
      await expect(helper.locator('[data-helper-table-link="true"]')).toBeVisible();
      await helper.getByRole("link", { name: "Turniertabelle" }).click();
      await expect(helper.getByRole("heading", { name: "R7.1 Zuschauerlast (isoliert) · Tabelle", exact: true })).toBeVisible();
      await helper.getByRole("link", { name: /Feldsteuerung/ }).click();
      await expect(helper.locator(`[data-helper-match="${id}"]`)).toHaveAttribute("data-helper-status", "live");
      if (helpers.length === 1) {
        const denied = await page.request.get("/helper/tabelle/daten");
        expect(denied.status()).toBe(401);
        const initialTable = await helper.request.get("/helper/tabelle/daten");
        expect(initialTable.status()).toBe(200);
        expect(initialTable.headers()["cache-control"]).toContain("no-store");
        const tableData = await initialTable.json();
        expect(tableData.groups.flatMap((group: { standings: { played: number }[] }) => group.standings).every((row: { played: number }) => row.played === 0)).toBe(true);
        const table = await context.newPage();
        try {
          await table.clock.install();
          let calls = 0;
          let fail = false;
          let invalid = false;
          await table.route("**/helper/tabelle/daten", async route => {
            calls++;
            if (invalid) {
              await route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ error: "invalid_access" }) });
            } else if (fail) {
              await route.fulfill({ status: 503, headers: { "Retry-After": "60" }, body: "unavailable" });
            } else {
              await route.fulfill({ json: { ...tableData, qualification: { ...tableData.qualification,
                mode: "champions-league", cutoff: 4, showMarks: true,
                phase: calls === 1 ? "provisional" : "official",
                legend: calls === 1 ? "Aktueller Qualifikationsplatz" : "Für die K.-o.-Runde qualifiziert" },
                generatedAt: new Date(Date.parse(tableData.generatedAt) + calls * 1000).toISOString() } });
            }
          });
          await table.goto("/helper/tabelle");
          const stamp = table.locator("[data-helper-table-generated-at]");
          await expect(table.locator('[data-helper-qualification-mark="provisional"], [data-helper-qualification-mark="qualified"]')).toHaveCount(0);
          await table.getByRole("button", { name: "Tabelle aktualisieren" }).click();
          await expect.poll(() => calls).toBe(1);
          await expect(stamp).toHaveAttribute("data-helper-table-generated-at", new Date(Date.parse(tableData.generatedAt) + 1000).toISOString());
          await expect(table.locator('[data-helper-qualification-mark="provisional"]')).toHaveCount(4);
          await expect(table.locator('[data-helper-qualification-boundary="true"]')).toHaveCount(1);
          await table.clock.fastForward(31_000);
          await expect.poll(() => calls).toBe(2);
          await expect(stamp).toHaveAttribute("data-helper-table-generated-at", new Date(Date.parse(tableData.generatedAt) + 2000).toISOString());
          await expect(table.locator('[data-helper-qualification-mark="qualified"]')).toHaveCount(4);
          const lastGood = await stamp.getAttribute("data-helper-table-generated-at");
          await table.evaluate(() => {
            Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
            document.dispatchEvent(new Event("visibilitychange"));
          });
          await table.clock.fastForward(60_000);
          expect(calls).toBe(2);
          fail = true;
          await table.evaluate(() => {
            Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
            document.dispatchEvent(new Event("visibilitychange"));
          });
          await expect.poll(() => calls).toBe(3);
          await expect(table.getByText(/letzter Tabellenstand bleibt sichtbar/i)).toBeVisible();
          await expect(stamp).toHaveAttribute("data-helper-table-generated-at", lastGood!);
          await table.clock.fastForward(30_000);
          expect(calls).toBe(3);
          fail = false;
          invalid = true;
          await table.clock.fastForward(61_000);
          await expect(table.getByText(/Helfer-Zugang ungültig oder abgelaufen/)).toBeVisible();
          await expect(stamp).toHaveCount(0);
        } finally { await table.close(); }
      }
    }

    // Three-field overview: the same private session opens the standings once
    // and exposes one independent ticker control per granted field.
    const allLabel = "Load all fields " + Date.now();
    await panel.getByRole("button",{name:"Auswahl löschen"}).click();
    for (const field of fields) await panel.getByRole("checkbox",{name:field.name,exact:true}).check();
    await panel.locator("label").filter({hasText:/^Bezeichnung/}).locator("input").fill(allLabel);
    await panel.locator("label").filter({hasText:/^Gültigkeit/}).locator("select").selectOption({label:"6 Stunden"});
    await panel.getByRole("button",{name:"Zugang erstellen"}).click();
    const allIssued=panel.locator('[data-helper-issued="true"]').filter({hasText:allLabel});
    await expect(allIssued).toBeVisible();
    const allAccess=new URL((await allIssued.locator("p.break-all").first().textContent())!.trim());
    const allContext=await browser.newContext({baseURL:origin.origin});
    try {
      const all=await allContext.newPage();
      await all.goto(allAccess.pathname+allAccess.search);
      await all.waitForURL(/\/helper\/uebersicht$/);
      await expect(all.locator('[data-helper-table-link="true"]')).toHaveCount(1);
      await expect(all.locator('[data-helper-overview-field]')).toHaveCount(3);
      await expect(all.locator('[data-helper-goal-ticker-button]')).toHaveCount(3);
      for (const field of fields) {
        const card=all.locator(`[data-helper-overview-field="${field.id}"]`);
        const button=card.locator("[data-helper-goal-ticker-button]");
        await expect(button).toBeVisible();
        await button.click();
        await expect(card.getByRole("combobox",{name:"Tor-Sponsor"})).toBeVisible();
      }
      await all.getByRole("link",{name:"Turniertabelle"}).click();
      await expect(all.getByRole("heading",{name:"R7.1 Zuschauerlast (isoliert) · Tabelle",exact:true})).toBeVisible();
      await all.getByRole("link",{name:/Feldsteuerung/}).click();
      await all.waitForURL(/\/helper\/uebersicht$/);
      await expect(all.locator('[data-helper-overview-field]')).toHaveCount(3);
    } finally { await allContext.close(); }

    const endpoint = new URL(`/live/snapshot/${publicId}`, origin);
    const initialResponse = await fetch(endpoint, { redirect: "error", signal: AbortSignal.timeout(18_000) });
    expect(initialResponse.status).toBe(200);
    expect(initialResponse.headers.get("set-cookie")).toBeNull();
    const initial = await initialResponse.json();
    expect(initial.data.participants).toHaveLength(18);
    expect(initial.data.stage.fields).toHaveLength(3);
    expect(initial.data.stage.matches).toHaveLength(45);
    expect(initial.data.goalTicker.settings).toMatchObject({animation:true,history:true,sponsor_mode:"main"});
    expect(initial.data.stage.matches.every((m: Record<string, unknown>) => !("rowVersion" in m))).toBe(true);
    const wrong = await fetch(new URL("/live/snapshot/00000000-0000-4000-8000-000000000000", origin));
    expect(wrong.status).toBe(404);
    expect(wrong.headers.get("cache-control")).toContain("no-store");
    await wrong.text();

    // Fresh publication authorization must hold even with a warm origin cache.
    // Only the disposable synthetic fixture, never a hosted database.
    if (process.env.GITHUB_ACTIONS === "true") {
      const db = localServiceDb()!;
      const hidden = await db.from("tournaments").update({live_published_at:null})
        .eq("id",publicId).eq("slug",slug).select("id").single();
      expect(hidden.error).toBeNull();
      expect(hidden.data?.id).toBe(publicId);
      const revoked = await Promise.all(Array.from({length:20}, async () => {
        const response = await fetch(endpoint,{redirect:"error",signal:AbortSignal.timeout(18_000)});
        return {status:response.status,cache:response.headers.get("cache-control"),body:await response.json()};
      }));
      for (const response of revoked) {
        expect(response.status).toBe(404);
        expect(response.cache).toContain("no-store");
        expect(response.body).toEqual({error:"not_found"});
      }
      const newGeneration = new Date().toISOString();
      const published = await db.from("tournaments").update({live_published_at:newGeneration})
        .eq("id",publicId).eq("slug",slug).select("live_published_at").single();
      expect(published.error).toBeNull();
      const republished = await fetch(endpoint,{redirect:"error",signal:AbortSignal.timeout(18_000)});
      expect(republished.status).toBe(200);
      const restored = await republished.json();
      expect(restored.data.primary.livePublishedAt).toBe(published.data?.live_published_at);
      expect(restored.data.primary.livePublishedAt).not.toBe(initial.data.primary.livePublishedAt);
    }

    const spectatorContext = await browser.newContext({ baseURL: origin.origin });
    try {
      const spectator = await spectatorContext.newPage();
      await spectator.goto(`/live/${publicId}`);
      const snapshotTime = spectator.locator("[data-public-live-generated-at]");
      const lastGood = await snapshotTime.getAttribute("data-public-live-generated-at");
      await spectator.route("**/live/snapshot/**", route => route.fulfill({ status: 429, headers: { "Retry-After": "120" }, body: "rate limited" }));
      await spectator.getByRole("button", { name: "Jetzt aktualisieren" }).click();
      await expect(spectator.getByText(/letzter erfolgreicher Datenstand bleibt sichtbar/i)).toBeVisible();
      await expect(snapshotTime).toHaveAttribute("data-public-live-generated-at", lastGood!);
      await expect(spectator.getByRole("heading", { name: /R7.1 Zuschauerlast/ }).first()).toBeVisible();
    } finally { await spectatorContext.close(); }

    // Real authenticated board, same three games, no spectator snapshot route.
    // Every measured helper score must propagate during the isolated load.
    let hallSpectatorRequests = 0;
    await page.route("**/live/snapshot/**",route => {
      hallSpectatorRequests++;
      return route.fulfill({status:429,body:"rate limited"});
    });
    await page.goto(`/admin/turniere/${publicId}/hallenanzeige`);
    const hallScores=page.locator("[data-hall-display] [data-hall-score]");
    await expect(hallScores).toHaveCount(3);
    await expect(hallScores).toHaveText(["0:0","0:0","0:0"]);
    let expectedLiveScore = 0;
    for (const count of [100, 300, 500, 1000, 1500]) {
      expectedLiveScore++;
      const began = Date.now();
      const durations: number[] = [];
      const failures: string[] = [];
      const requests = Array.from({ length: count }, (_, i) => new Promise<void>(resolve => {
        setTimeout(async () => {
          const start = Date.now();
          try {
            const response = await fetch(endpoint, { redirect: "error", signal: AbortSignal.timeout(18_000) });
            const body = await response.text();
            if (response.status !== 200 || !body.includes(publicId)) failures.push(`status ${response.status}`);
            else if (i%50===0) {
              const snapshot=JSON.parse(body);
              const ticker=snapshot.data.goalTicker;
              if(!ticker) failures.push("ticker missing");
              else for(const m of snapshot.data.stage.matches) {
                const last=ticker.matches[m.id]?.at(-1);
                if(last && (last.home!==m.liveHomeScore || last.away!==m.liveAwayScore)) failures.push("inconsistent ticker score");
              }
            }
          } catch { failures.push("request failed"); }
          durations.push(Date.now() - start);
          resolve();
        }, Math.floor(i * 60_000 / count));
      }));
      // Three independent helper writes while the requests are arriving.
      await Promise.all(helpers.map(async ({ page: helper, id }) => {
        const card = helper.locator(`[data-helper-match="${id}"]`);
        await card.getByRole("button", { name: /Tor \+1$/ }).first().click();
        await expect(card.locator(`[aria-label="Heim: ${expectedLiveScore}"]`)).toBeVisible();
        await expect(card).toHaveAttribute("data-helper-status", "live");
      }));
      const confirmedAt = Date.now();
      await expect(hallScores).toHaveText(Array(3).fill(`${expectedLiveScore}:0`),{timeout:12_000});
      console.log(`local hall score update after helper confirmation: spectators=${count} observed=${Date.now()-confirmedAt}ms`);
      expect(hallSpectatorRequests).toBe(0);
      await Promise.all(requests);
      durations.sort((a, b) => a - b);
      console.log(`local spectator load: n=${count} failed=${failures.length} p95=${durations[Math.floor(durations.length * .95)]}ms elapsed=${Date.now() - began}ms`);
      expect(failures, `local load ${count}`).toEqual([]);
      for (const helper of helpers) {
        const row = await readMatchRow(helper.id);
        expect(row?.status).toBe("live");
        expect(row?.home_score).toBeNull();
        expect(row?.live_home_score).toBe(expectedLiveScore);
        const ticker=await localServiceDb()!.from("tournament_goal_ticker_events").select("events").eq("match_id",helper.id).single();
        expect(ticker.error).toBeNull();
        expect(ticker.data?.events).toHaveLength(expectedLiveScore);
        expect(ticker.data?.events.at(-1)).toMatchObject({home:expectedLiveScore,away:0,side:"home"});
      }
    }
    await page.goto("about:blank");
    if (process.env.GITHUB_ACTIONS === "true") {
      const metricsDir = info.outputPath("release-7-2-origin");
      mkdirSync(metricsDir, { recursive: true });
      await runIsolatedOriginLoad(publicId, (name, metrics) => {
        writeFileSync(path.join(metricsDir, `${name}.json`), JSON.stringify(metrics, null, 2));
      });
    }
    // A minus click is a correction, not a new event or official result.
    const first=helpers[0];
    const card=first.page.locator(`[data-helper-match="${first.id}"]`);
    await card.getByRole("button",{name:/Tor −1$/}).first().click();
    await expect(card.locator(`[aria-label="Heim: ${expectedLiveScore-1}"]`)).toBeVisible();
    const corrected=await localServiceDb()!.from("tournament_goal_ticker_events").select("events").eq("match_id",first.id).single();
    expect(corrected.error).toBeNull();
    expect(corrected.data?.events).toHaveLength(expectedLiveScore-1);
    expect((await readMatchRow(first.id))?.home_score).toBeNull();
  } finally { await Promise.all(helpers.map(({ context }) => context.close())); }
});



// Real server actions through three independent browser sessions. Only CI's
// disposable DB is used. 42 synthetic official results are prepared directly;
// the final three are started, scored and completed through actual helper UI.
test("Soccer-Teck: 18 teams, three simultaneous helper finishes and full KO seeding (local only)", async ({browser,page,baseURL}, info) => {
  test.skip(info.project.name !== "desktop-chromium" || process.env.GITHUB_ACTIONS !== "true", "isolated CI only");
  test.setTimeout(240_000);
  const origin = new URL(baseURL ?? "http://localhost:3000");
  if (!["http://localhost:3000","http://127.0.0.1:3000"].includes(origin.origin)) throw Error("non-local app");
  for (const key of ["SUPABASE_ACCESS_TOKEN","SUPABASE_DB_PASSWORD","DATABASE_URL"]) {
    if (process.env[key]) throw Error("hosted environment detected");
  }
  const db = localServiceDb()!;
  if (!db) throw Error("disposable database required");
  const slug = `${SLUG_PREFIX}-soccer-teck-ko`;
  await login(page);
  const publicId = await loadPublicId(page,slug);
  const fixture = await db.from("tournaments").select("id").eq("slug",slug).eq("id",publicId).single();
  expect(fixture.error).toBeNull();
  expect(fixture.data?.id).toBe(publicId);
  await page.goto(`/admin/turniere/${slug}/spielplan`);
  await page.getByLabel("Wettbewerbsmodus").selectOption("champions-league");
  await page.getByLabel("Spielzeit in Minuten").fill("9");
  await page.getByLabel("Pause zwischen Spielen").fill("1");
  await page.getByLabel("Mindestruhezeit").fill("0");
  await page.getByRole("button",{name:"Einstellungen speichern"}).click();
  await expect(page.getByText("Die Spielplan-Einstellungen wurden gespeichert.")).toBeVisible();
  await page.getByLabel("Spiele pro Team").fill("5");
  await page.getByLabel("K.-o.-Qualifikation").selectOption("16");
  await page.getByRole("checkbox",{name:/Mannschaften desselben Vereins/}).uncheck();
  await page.getByRole("button",{name:/Vorschau erstellen|Vorschau aktualisieren/}).click();
  await expect(page.getByText(/45\s*\/\s*45 Ligabegegnungen/).first()).toBeVisible({timeout:30_000});
  await page.getByRole("button",{name:"Spielplan übernehmen",exact:true}).click();
  const replace = page.getByRole("button",{name:"Spielplan ersetzen",exact:true});
  if (await replace.isVisible().catch(()=>false)) await replace.click();
  await expect(page.getByText("Der Spielplan wurde erfolgreich übernommen.")).toBeVisible({timeout:30_000});
  await page.goto(`/admin/turniere/${slug}/ko-runde`);
  await page.getByRole("button",{name:/Endrunde vorab planen/}).click();
  await expect(page.getByText(/Endrundenspiele mit Platzhaltern geplant/)).toBeVisible({timeout:30_000});

  const readAll = async () => {
    const result = await db.from("tournament_matches").select("id,field_id,phase,status,home_application_id,away_application_id,home_score,away_score,home_seed,away_seed,scheduled_at,row_version")
      .eq("tournament_id",publicId).order("scheduled_at",{ascending:false});
    expect(result.error).toBeNull();
    return result.data!;
  };
  const initial = await readAll();
  const league = initial.filter(m=>m.phase==="group");
  const bracket = initial.filter(m=>m.phase==="knockout");
  expect(league).toHaveLength(45);
  expect(bracket).toHaveLength(16);
  const seeded = bracket.filter(m=>m.home_seed!=null && m.away_seed!=null);
  expect(seeded).toHaveLength(8);
  expect(seeded.every(m=>m.home_application_id==null && m.away_application_id==null)).toBe(true);
  const fields = [...new Set(league.map(m=>m.field_id))];
  expect(fields).toHaveLength(3);
  const perField=fields.map(field=>league.filter(m=>m.field_id===field));
  let chosen: typeof league = [];
  outer: for (const a of perField[0]) for (const b of perField[1]) for (const c of perField[2]) {
    const teams=[a,b,c].flatMap(m=>[m.home_application_id,m.away_application_id]);
    if (teams.every(Boolean) && new Set(teams).size===6) {chosen=[a,b,c];break outer;}
  }
  expect(chosen).toHaveLength(3);
  const ids = chosen.map(m=>m.id);
  const prepared = await db.from("tournament_matches").update({
    status:"completed",home_score:2,away_score:0,decided_by:"regular",
    actual_started_at:new Date(Date.now()-1200_000).toISOString(),
    actual_ended_at:new Date(Date.now()-600_000).toISOString()
  }).eq("tournament_id",publicId).in("id",league.filter(m=>!ids.includes(m.id)).map(m=>m.id)).select("id");
  expect(prepared.error).toBeNull();
  expect(prepared.data).toHaveLength(42);
  await page.goto(controlPath(slug));
  const controls = await controlFields(page);
  expect(controls).toHaveLength(3);
  const panel = page.locator('[data-helper-token-panel="true"]');
  const helpers: {context:Awaited<ReturnType<Browser["newContext"]>>;page:Page;id:string}[]=[];
  try {
    for (const field of controls) {
      const match = chosen.find(m=>m.field_id===field.id);
      expect(match).toBeTruthy();
      const label = `KO concurrency ${field.name} ${Date.now()}`;
      await panel.getByRole("button",{name:"Auswahl löschen"}).click();
      await panel.getByRole("checkbox",{name:field.name,exact:true}).check();
      await panel.locator("label").filter({hasText:/^Bezeichnung/}).locator("input").fill(label);
      await panel.locator("label").filter({hasText:/^Gültigkeit/}).locator("select").selectOption({label:"6 Stunden"});
      await panel.getByRole("button",{name:"Zugang erstellen"}).click();
      const issued = panel.locator('[data-helper-issued="true"]').filter({hasText:label});
      await expect(issued).toBeVisible();
      const access = new URL((await issued.locator("p.break-all").first().textContent())!.trim());
      const context = await browser.newContext({baseURL:origin.origin});
      const helper=await context.newPage();
      helpers.push({context,page:helper,id:match!.id});
      await helper.goto(access.pathname+access.search);
      await helper.waitForURL(new RegExp(`/helper/feld/${field.id}$`));
      const card=helper.locator(`[data-helper-match="${match!.id}"]`);
      await expect(card).toHaveAttribute("data-helper-status","scheduled");
      await card.getByRole("button",{name:"Spiel starten",exact:true}).click();
      await expect(card).toHaveAttribute("data-helper-status","live");
      await card.getByRole("button",{name:/Tor \+1$/}).first().click();
      await expect(card.locator('[aria-label="Heim: 1"]')).toBeVisible();
      await card.getByRole("button",{name:"Spiel beenden",exact:true}).click();
      await expect(card.getByRole("button",{name:"Ja, Spiel beenden"})).toBeVisible();
    }
    const before = await readAll();
    expect(before.filter(m=>m.phase==="group"&&m.status==="completed")).toHaveLength(42);
    expect(before.filter(m=>m.phase==="knockout").every(m=>m.home_application_id==null && m.away_application_id==null)).toBe(true);
    // Release confirmations together, rather than awaiting each full server action.
    await Promise.all(helpers.map(h=>h.page.locator(`[data-helper-match="${h.id}"]`).getByRole("button",{name:"Ja, Spiel beenden"}).click()));
    await Promise.all(helpers.map(h=>expect(h.page.locator(`[data-helper-match="${h.id}"]`)).toHaveCount(0,{timeout:30_000})));
    const after = await readAll();
    const official = after.filter(m=>m.phase==="group");
    expect(official).toHaveLength(45);
    expect(official.every(m=>m.status==="completed"&&m.home_score!=null&&m.away_score!=null)).toBe(true);
    for(const id of ids) expect(official.find(m=>m.id===id)).toMatchObject({home_score:1,away_score:0});
    const members=[...new Set(official.flatMap(m=>[m.home_application_id,m.away_application_id]))] as string[];
    expect(members).toHaveLength(18);
    const standings=computeGroupStandings(members,official.map(m=>({
      homeApplicationId:m.home_application_id,awayApplicationId:m.away_application_id,
      homeExternalTeamId:null,awayExternalTeamId:null,homeScore:m.home_score,awayScore:m.away_score,status:m.status
    })));
    expect(standings.every(row=>row.played===5)).toBe(true);
    const afterKO=after.filter(m=>m.phase==="knockout");
    expect(afterKO).toHaveLength(16);
    const afterSeeded=afterKO.filter(m=>m.home_seed!=null&&m.away_seed!=null);
    expect(afterSeeded).toHaveLength(8);
    const placed=afterSeeded.flatMap(m=>[m.home_application_id,m.away_application_id]);
    expect(new Set(placed).size).toBe(16);
    for (const m of afterSeeded) {
      expect(m.home_application_id).toBe(standings[m.home_seed-1].applicationId);
      expect(m.away_application_id).toBe(standings[m.away_seed-1].applicationId);
    }
    for (const m of afterKO) {
      expect(m.status).toBe("scheduled");
      expect(m.scheduled_at).toBe(bracket.find(old=>old.id===m.id)?.scheduled_at);
    }
    console.log("[release72 KO] 45 official + 16 unique seeded qualifiers; three independent helper finishes");
  } finally { await Promise.all(helpers.map(h=>h.context.close())); }
});

