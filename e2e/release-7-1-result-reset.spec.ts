/**
 * Release 7.1G — Ergebnis-Korrektur / Einzel-Reset / Voll-Reset (LOCAL ONLY).
 *
 * Against the disposable local Supabase stack seeded by
 * e2e/seed/ci-seed-release-7-1.mjs (`<prefix>-reset`):
 *
 *   - result correction (save → change → save again)
 *   - single-match reset with confirmation dialog (accept / dismiss)
 *   - full tournament reset with confirmation dialog
 *   - pairing + scheduled clock remain visible after reset
 *
 * Never points at hosted/production Supabase (playwright.config + probe refuse).
 */
import { mkdirSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page, type TestInfo } from "@playwright/test";

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? "admin@example.invalid";
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "change-me";
const SLUG_PREFIX = process.env.E2E_SLUG_71 ?? "release71-control";
const SLUG = `${SLUG_PREFIX}-reset`;
const SHOT_DIR = path.join("e2e", "screenshots", "release-7-1");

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
    throw new Error("Release 7.1 result-reset E2E refuses a non-local Supabase URL");
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function login(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel(/e-?mail/i).fill(ADMIN_EMAIL);
  await page.getByLabel(/passwort/i).fill(ADMIN_PASSWORD);
  await Promise.all([
    page.waitForURL((url) => url.pathname.startsWith("/admin") && url.pathname !== "/admin/login"),
    page.getByRole("button", { name: /anmelden|login/i }).click(),
  ]);
}

async function shot(page: Page, name: string) {
  mkdirSync(SHOT_DIR, { recursive: true });
  await page.screenshot({
    path: path.join(SHOT_DIR, `result-reset-${name}.png`),
    fullPage: true,
  });
}

function resultRows(page: Page) {
  return page.locator("form").filter({
    has: page.getByRole("button", { name: "Ergebnis speichern", exact: true }),
  });
}

async function readMatchSnapshot() {
  const db = localServiceDb();
  if (!db) return null;
  const { data: tournament, error: tErr } = await db
    .from("tournaments")
    .select("id")
    .eq("slug", SLUG)
    .maybeSingle();
  if (tErr) throw new Error(`tournament lookup failed: ${tErr.message}`);
  if (!tournament?.id) throw new Error(`reset tournament missing: ${SLUG}`);
  const { data, error } = await db
    .from("tournament_matches")
    .select(
      "id, status, home_score, away_score, home_application_id, away_application_id, field_id, scheduled_at, actual_started_at, actual_ended_at",
    )
    .eq("tournament_id", tournament.id)
    .order("sort_order", { ascending: true });
  if (error) throw new Error(`match snapshot failed: ${error.message}`);
  return data ?? [];
}

test.describe("Release 7.1G Ergebnis-Reset (Desktop)", () => {
  test.beforeEach(({}, info: TestInfo) => {
    test.skip(info.project.name !== "desktop-chromium", "Reset-Board einmal auf Desktop");
  });

  test("Korrektur, Einzel-Reset, Voll-Reset inkl. Confirm-Dialoge", async ({ page }) => {
    test.setTimeout(120_000);
    await login(page);
    await page.goto(`/admin/turniere/${SLUG}/ergebnisse`);
    await expect(page.getByRole("heading", { name: /Ergebnisse zurücksetzen/i })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByRole("button", { name: "Alle Ergebnisse zurücksetzen" })).toBeVisible();

    const rows = resultRows(page);
    await expect(rows).toHaveCount(3);

    const first = rows.first();
    const second = rows.nth(1);
    const clockBefore = await first.locator("p").first().textContent();
    expect(clockBefore).toBeTruthy();

    // ---- Result entry + correction ----
    await first.getByLabel("Heimtore").fill("2");
    await first.getByLabel("Gasttore").fill("1");
    await first.getByRole("button", { name: "Ergebnis speichern", exact: true }).click();
    await expect(first.getByText(/Gespeichert/)).toBeVisible({ timeout: 15_000 });
    await expect(first.getByRole("button", { name: "Reset", exact: true })).toBeVisible();

    await first.getByLabel("Heimtore").fill("3");
    await first.getByLabel("Gasttore").fill("0");
    await first.getByRole("button", { name: "Ergebnis speichern", exact: true }).click();
    await expect(first.getByText(/Gespeichert/)).toBeVisible({ timeout: 15_000 });
    await expect(first.getByLabel("Heimtore")).toHaveValue("3");
    await expect(first.getByLabel("Gasttore")).toHaveValue("0");
    await shot(page, "after-correction");

    const beforeSingle = await readMatchSnapshot();
    if (beforeSingle) {
      const scored = beforeSingle.find((m) => m.home_score === 3 && m.away_score === 0);
      expect(scored?.status).toBe("completed");
    }

    // ---- Confirm dismiss keeps result ----
    page.once("dialog", async (dialog) => {
      expect(dialog.message()).toMatch(/ungespielt zurücksetzen/i);
      await dialog.dismiss();
    });
    await first.getByRole("button", { name: "Reset", exact: true }).click();
    await expect(first.getByLabel("Heimtore")).toHaveValue("3");
    await expect(first.getByLabel("Gasttore")).toHaveValue("0");

    // ---- Single reset accept ----
    page.once("dialog", async (dialog) => {
      expect(dialog.message()).toMatch(/Paarung, Zeit und Feld bleiben/i);
      await dialog.accept();
    });
    await first.getByRole("button", { name: "Reset", exact: true }).click();
    await expect(first.getByLabel("Heimtore")).toHaveValue("", { timeout: 15_000 });
    await expect(first.getByLabel("Gasttore")).toHaveValue("");
    await expect(first.getByRole("button", { name: "Reset", exact: true })).toHaveCount(0);
    const clockAfterSingle = await first.locator("p").first().textContent();
    const scheduledClock = String(clockBefore ?? "")
      .split("·")
      .map((part) => part.trim())
      .find((part) => /^\d{1,2}:\d{2}/.test(part));
    expect(scheduledClock).toBeTruthy();
    expect(clockAfterSingle ?? "").toContain(scheduledClock!);
    await expect(first.getByText(/Ungespielt/)).toBeVisible();
    await shot(page, "after-single-reset");

    const afterSingle = await readMatchSnapshot();
    if (afterSingle && beforeSingle) {
      const beforeRow = beforeSingle[0];
      const afterRow = afterSingle.find((m) => m.id === beforeRow.id);
      expect(afterRow?.status).toBe("scheduled");
      expect(afterRow?.home_score).toBeNull();
      expect(afterRow?.away_score).toBeNull();
      expect(afterRow?.actual_started_at).toBeNull();
      expect(afterRow?.home_application_id).toBe(beforeRow.home_application_id);
      expect(afterRow?.away_application_id).toBe(beforeRow.away_application_id);
      expect(afterRow?.field_id).toBe(beforeRow.field_id);
      expect(afterRow?.scheduled_at).toBe(beforeRow.scheduled_at);
    }

    // Seed a second result for full reset coverage.
    await second.getByLabel("Heimtore").fill("1");
    await second.getByLabel("Gasttore").fill("1");
    await second.getByRole("button", { name: "Ergebnis speichern", exact: true }).click();
    await expect(second.getByText(/Gespeichert/)).toBeVisible({ timeout: 15_000 });
    await expect(second.getByRole("button", { name: "Reset", exact: true })).toBeVisible();

    // ---- Full reset dismiss ----
    page.once("dialog", async (dialog) => {
      expect(dialog.message()).toMatch(/Alle Ergebnisse.*ungespielt/i);
      await dialog.dismiss();
    });
    await page.getByRole("button", { name: "Alle Ergebnisse zurücksetzen" }).click();
    await expect(second.getByLabel("Heimtore")).toHaveValue("1");

    // ---- Full reset accept ----
    page.once("dialog", async (dialog) => {
      expect(dialog.message()).toMatch(/Spielplan, Paarungen, Felder, Seeds/i);
      await dialog.accept();
    });
    await page.getByRole("button", { name: "Alle Ergebnisse zurücksetzen" }).click();
    await expect(page.getByText(/Zurückgesetzt:/i)).toBeVisible({ timeout: 20_000 });
    // Re-query rows after refresh so stale locator state cannot mask the sync.
    const rowsAfterFull = resultRows(page);
    await expect(rowsAfterFull.nth(1).getByLabel("Heimtore")).toHaveValue("", { timeout: 15_000 });
    await expect(rowsAfterFull.nth(1).getByLabel("Gasttore")).toHaveValue("");
    await expect(page.getByRole("button", { name: "Reset", exact: true })).toHaveCount(0);
    await shot(page, "after-full-reset");

    const afterFull = await readMatchSnapshot();
    if (afterFull && beforeSingle) {
      expect(afterFull).toHaveLength(beforeSingle.length);
      for (let i = 0; i < beforeSingle.length; i += 1) {
        const before = beforeSingle[i];
        const after = afterFull.find((m) => m.id === before.id);
        expect(after?.status).toBe("scheduled");
        expect(after?.home_score).toBeNull();
        expect(after?.away_score).toBeNull();
        expect(after?.home_application_id).toBe(before.home_application_id);
        expect(after?.away_application_id).toBe(before.away_application_id);
        expect(after?.field_id).toBe(before.field_id);
        expect(after?.scheduled_at).toBe(before.scheduled_at);
      }
    }
  });
});
