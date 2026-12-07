/**
 * Release 7.1.1 Hotfix — Bambini draft → preview → apply → reload.
 * Seed: e2e/seed/ci-seed-release-7-1.mjs (`<prefix>-bambini`).
 */
import { expect, test, type Page } from "@playwright/test";

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? "admin@example.invalid";
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "change-me";
const SLUG = `${process.env.E2E_SLUG_71 ?? "release71-control"}-bambini`;

async function login(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel(/e-?mail/i).fill(ADMIN_EMAIL);
  await page.getByLabel(/passwort/i).fill(ADMIN_PASSWORD);
  await Promise.all([
    page.waitForURL(
      (url) => url.pathname.startsWith("/admin") && url.pathname !== "/admin/login",
      { timeout: 20_000 },
    ),
    page.getByRole("button", { name: /anmelden|login/i }).click(),
  ]);
}

test.describe("Release 7.1.1 Bambini workflow", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test("select Bambini → preview → apply → reload keeps stored mode", async ({ page }) => {
    await page.goto(`/admin/turniere/${SLUG}/spielplan`);
    await expect(page.getByLabel("Wettbewerbsmodus")).toBeVisible({ timeout: 20_000 });

    await page.getByLabel("Wettbewerbsmodus").selectOption("bambini");
    await expect(
      page.getByText(/Bambini \/ Kinderfestival ist ein eigenständiger Modus/),
    ).toBeVisible();

    const previewBtn = page.getByRole("button", {
      name: /Vorschau erstellen|Vorschau aktualisieren/,
    });
    await expect(previewBtn).toBeEnabled();
    await previewBtn.click();

    await expect(page.getByRole("heading", { name: "Spielplan-Vorschau" })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText(/Die Vorschau konnte nicht geladen werden/)).toHaveCount(0);

    const applyBtn = page.getByRole("button", { name: "Spielplan übernehmen", exact: true });
    await expect(applyBtn).toBeEnabled();
    await applyBtn.click();
    const replace = page.getByRole("button", { name: "Spielplan ersetzen", exact: true });
    if (await replace.isVisible().catch(() => false)) {
      await replace.click();
    }
    await expect(
      page.getByText("Der Spielplan wurde erfolgreich übernommen.", { exact: true }),
    ).toBeVisible({ timeout: 25_000 });

    await page.reload();
    await expect(page.getByLabel("Wettbewerbsmodus")).toHaveValue("bambini");
    await expect(page.locator("#duration")).toHaveValue("8");
    await expect(page.locator("#break")).toHaveValue("2");
    await expect(
      page.getByRole("button", { name: "Spiel speichern", exact: true }).first(),
    ).toBeVisible({ timeout: 15_000 });

    await page.goto(`/admin/turniere/${SLUG}/steuerung`);
    await expect(
      page.getByText(/Bambini-Modus: Steuerung ohne Wertung/i),
    ).toBeVisible({ timeout: 20_000 });
    // Clock start is only rendered when a startable next match exists; Priority-2
    // units cover start/pause/resume. Here assert scoring UI stays off.
    await expect(page.getByRole("button", { name: "Zwischenstand" })).toHaveCount(0);
    await expect(
      page.locator('[data-tournament-quick-control="true"] input[type="number"]'),
    ).toHaveCount(0);

    await page.goto(`/admin/turniere/${SLUG}/bearbeiten`);
    const liveUrlText = await page
      .locator("section")
      .filter({ hasText: "Smart Live & QR" })
      .locator("p.font-mono")
      .first()
      .textContent();
    const publicId = new URL(liveUrlText!.trim()).pathname.split("/").at(-1)!;
    expect(publicId).toMatch(/^[0-9a-f-]{36}$/i);

    const spectator = await page.context().browser()!.newContext();
    const live = await spectator.newPage();
    await live.goto(`/live/${publicId}`);
    await expect(live.getByRole("link", { name: /^Tabellen$/i })).toHaveCount(0);
    await expect(live.getByRole("link", { name: /^K\.-o\.$/i })).toHaveCount(0);
    await expect(live.getByText(/Zwischenstand/i)).toHaveCount(0);
    // Score-less match cards render "VS" when fixtures exist after apply.
    const vs = live.getByText(/^VS$/);
    if ((await vs.count()) > 0) {
      await expect(vs.first()).toBeVisible();
    }
    await spectator.close();
  });
});
