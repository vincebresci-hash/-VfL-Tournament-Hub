/**
 * Release 7.1.1 Hotfix — Bambini draft → preview → apply → reload.
 * Seed: e2e/seed/ci-seed-release-7-1.mjs (`<prefix>-bambini`).
 *
 * Clock / live-hide / scoring-reject / legacy / mode-switch are covered by
 * `npm run test:bambini-priority2-711` (no prod writes).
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
  });
});
