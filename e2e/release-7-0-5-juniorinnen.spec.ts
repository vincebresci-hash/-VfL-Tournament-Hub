import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? "admin@example.invalid";
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "change-me";
const SLUG_PREFIX = process.env.E2E_SLUG_B ?? "release705";

const viewportKey = (info: TestInfo) => {
  if (info.project.name.startsWith("mobile")) return "mobile";
  if (info.project.name.startsWith("tablet")) return "tablet";
  return "desktop";
};

async function login(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel(/e-?mail/i).fill(ADMIN_EMAIL);
  await page.getByLabel(/passwort/i).fill(ADMIN_PASSWORD);
  await Promise.all([
    page.waitForURL(
      (url) => url.pathname.startsWith("/admin") && url.pathname !== "/admin/login",
    ),
    page.getByRole("button", { name: /anmelden|login/i }).click(),
  ]);
}

async function shot(page: Page, name: string) {
  mkdirSync("e2e/screenshots", { recursive: true });
  await page.screenshot({ path: `e2e/screenshots/${name}.png`, fullPage: true });
}

function imageChoice(page: Page, src: string) {
  return page.locator(`[role="radio"][data-image-src="${src}"]`);
}

test.describe.configure({ mode: "serial" });

test("Release 7.0.5: Juniorinnen Sommercup gallery + persistence", async ({ page }, info) => {
  test.setTimeout(120_000);
  await login(page);
  const viewport = viewportKey(info);
  const slug = `${SLUG_PREFIX}-juniorinnen-u11-${viewport}`;
  const name = `Release 705 Juniorinnen U11 ${viewport}`;

  const pageErrors: string[] = [];
  page.on("pageerror", (error) => {
    pageErrors.push(error.message);
  });

  // Regression: 7.0.4 admin filter getSnapshot must stay stable.
  await page.goto("/admin/turniere");
  await expect(page.getByTestId("admin-tournaments-filter-bar")).toBeVisible();
  const filterBar = page.getByTestId("admin-tournaments-filter-bar");
  await filterBar.getByText("Serie", { exact: true }).locator("..").locator("select").selectOption(
    "juniorinnen-sommercup",
  );
  await filterBar.getByText("Altersklasse", { exact: true }).locator("..").locator("select").selectOption(
    "U11",
  );
  await page.getByTestId("admin-tournaments-search").fill("juniorinnen");
  await expect(filterBar).toBeVisible();
  await page.getByTestId("admin-tournaments-reset-filters").click();
  expect(pageErrors, pageErrors.join("\n")).toEqual([]);

  await page.goto("/admin/turniere/neu");
  await expect(page.getByTestId("tournament-image-group-standard")).toBeVisible();
  await expect(page.getByTestId("tournament-image-group-ksk")).toBeVisible();
  await expect(page.getByTestId("tournament-image-group-sommercup")).toBeVisible();
  await expect(page.getByTestId("tournament-image-group-nlz-cup")).toBeVisible();
  await expect(page.getByTestId("tournament-image-group-juniorinnen-sommercup")).toBeVisible();

  await expect(imageChoice(page, "/juniorinnen-sommercup-u11.webp")).toBeVisible();
  await expect(imageChoice(page, "/juniorinnen-sommercup-u13.webp")).toBeVisible();
  await expect(
    page.getByRole("radio", { name: "U11 Juniorinnen – Sommercup 2027" }),
  ).toBeVisible();
  await expect(
    page.getByRole("radio", { name: "U13 Juniorinnen – Sommercup 2027" }),
  ).toBeVisible();

  // Existing libraries remain selectable (regression).
  await expect(imageChoice(page, "/sommercup-u11.webp")).toBeVisible();
  await expect(imageChoice(page, "/nlz-cup-u13.webp")).toBeVisible();
  await expect(imageChoice(page, "/ksk-u11.webp")).toBeVisible();

  await page.getByLabel("Turniername").fill(name);
  await page.getByLabel("Slug").fill(slug);
  // Selection independent of age class: U13 age + U11 Juniorinnen image.
  await page.getByLabel("Altersklasse").selectOption("U13");
  // Homepage only shows FEATURED_TOURNAMENT_LIMIT (4) cards, sorted active-first
  // then by date. Init + CI seed already fill Sept–Dec 2026 coming-soon/active
  // slots — a far-future date never reaches "/". Use an early active date so
  // Start + Übersicht both render the Juniorinnen card attribute.
  await page.getByLabel("Datum").fill("2026-08-15");
  await page.getByLabel("Öffentlicher Turnierstatus").selectOption("active");
  await imageChoice(page, "/juniorinnen-sommercup-u11.webp").click();
  await expect(page.getByLabel("Bild-URL")).toHaveValue("/juniorinnen-sommercup-u11.webp");
  await shot(page, `r705-juniorinnen-picker-${viewport}`);

  await Promise.all([
    page.waitForURL(/\/admin\/turniere\/[0-9a-f-]+\/bearbeiten$/),
    page.getByRole("button", { name: "Turnier anlegen" }).click(),
  ]);
  await page.reload();
  await expect(page.getByLabel("Bild-URL")).toHaveValue("/juniorinnen-sommercup-u11.webp");
  await expect(page.getByLabel("Altersklasse")).toHaveValue("U13");
  await expect(page.getByLabel("Öffentlicher Turnierstatus")).toHaveValue("active");

  await page.goto(`/turniere/${slug}`);
  const hero = page.getByAltText(name);
  await expect(hero).toBeVisible();
  await expect(hero).toHaveAttribute("src", /juniorinnen-sommercup-u11\.webp/i);
  await expect(hero).toHaveClass(/object-cover/);
  await shot(page, `r705-juniorinnen-detail-${viewport}`);

  await page.goto("/turniere");
  await expect(page.locator('[data-card-juniorinnen-sommercup="true"]').first()).toBeVisible();
  await shot(page, `r705-juniorinnen-cards-${viewport}`);

  await page.goto("/");
  await expect(page.locator('[data-card-juniorinnen-sommercup="true"]').first()).toBeVisible();
  await shot(page, `r705-juniorinnen-start-${viewport}`);
});
