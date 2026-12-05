import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? "admin@example.invalid";
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "change-me";
const SLUG_PREFIX = process.env.E2E_SLUG_B ?? "release704";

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

test("Release 7.0.4: Sommercup gallery + admin tournament filters", async ({ page }, info) => {
  test.setTimeout(120_000);
  await login(page);
  const viewport = viewportKey(info);
  const slug = `${SLUG_PREFIX}-sommercup-u11-${viewport}`;
  const name = `Release 704 Sommercup U11 ${viewport}`;

  const pageErrors: string[] = [];
  page.on("pageerror", (error) => {
    pageErrors.push(error.message);
  });

  await page.goto("/admin/turniere");
  await expect(page.getByTestId("admin-tournaments-filter-bar")).toBeVisible();
  await expect(page.getByTestId("admin-tournaments-result-count")).toBeVisible();
  await page.getByTestId("admin-tournaments-search").fill("zzzz-no-match-704");
  await expect(page.getByTestId("admin-tournaments-empty-filtered")).toBeVisible();
  await page.getByTestId("admin-tournaments-reset-filters").click();
  await expect(page.getByTestId("admin-tournaments-search")).toHaveValue("");

  // Combined filter interactions must not trip React getSnapshot infinite-loop / error boundary.
  const filterBar = page.getByTestId("admin-tournaments-filter-bar");
  await filterBar.getByText("Altersklasse", { exact: true }).locator("..").locator("select").selectOption("U11");
  await filterBar.getByText("Serie", { exact: true }).locator("..").locator("select").selectOption("sommercup");
  await filterBar.getByText("Sortierung", { exact: true }).locator("..").locator("select").selectOption("name");
  await filterBar.getByRole("checkbox").check();
  await expect(filterBar).toBeVisible();
  await page.getByTestId("admin-tournaments-reset-filters").click();
  await expect(page.getByTestId("admin-tournaments-search")).toHaveValue("");
  expect(pageErrors, pageErrors.join("\n")).toEqual([]);
  await shot(page, `r704-admin-tournaments-filters-${viewport}`);

  await page.goto("/admin/turniere/neu");
  await expect(page.getByTestId("tournament-image-group-standard")).toBeVisible();
  await expect(page.getByTestId("tournament-image-group-ksk")).toBeVisible();
  await expect(page.getByTestId("tournament-image-group-sommercup")).toBeVisible();
  await expect(page.getByTestId("tournament-image-group-nlz-cup")).toBeVisible();

  for (const age of [7, 8, 9, 10, 11, 12, 13, 14, 15]) {
    await expect(imageChoice(page, `/sommercup-u${age}.webp`)).toBeVisible();
  }
  await expect(imageChoice(page, "/nlz-cup-u13.webp")).toBeVisible();
  await expect(
    page.getByRole("radio", { name: "Sommerspieltag 2027 U8" }),
  ).toBeVisible();
  await expect(
    page.getByRole("radio", { name: "Sommerspieltag 2027 U9" }),
  ).toBeVisible();
  await expect(
    page.getByRole("radio", { name: "U13 Quali-Turnier zum NLZ-Cup 2027" }),
  ).toBeVisible();

  await page.getByLabel("Turniername").fill(name);
  await page.getByLabel("Slug").fill(slug);
  await page.getByLabel("Altersklasse").selectOption("U11");
  await page.getByLabel("Datum").fill("2027-07-18");
  await imageChoice(page, "/sommercup-u11.webp").click();
  await expect(page.getByLabel("Bild-URL")).toHaveValue("/sommercup-u11.webp");
  await shot(page, `r704-sommercup-picker-${viewport}`);

  // NLZ-Cup is selectable independently of age class; no auto-assign.
  await imageChoice(page, "/nlz-cup-u13.webp").click();
  await expect(page.getByLabel("Bild-URL")).toHaveValue("/nlz-cup-u13.webp");
  await imageChoice(page, "/sommercup-u11.webp").click();
  await expect(page.getByLabel("Bild-URL")).toHaveValue("/sommercup-u11.webp");

  await Promise.all([
    page.waitForURL(/\/admin\/turniere\/[0-9a-f-]+\/bearbeiten$/),
    page.getByRole("button", { name: "Turnier anlegen" }).click(),
  ]);
  await page.reload();
  await expect(page.getByLabel("Bild-URL")).toHaveValue("/sommercup-u11.webp");

  await page.goto(`/turniere/${slug}`);
  const hero = page.getByAltText(name);
  await expect(hero).toBeVisible();
  await expect(hero).toHaveAttribute("src", /sommercup-u11\.webp/i);
  await expect(hero).toHaveClass(/object-cover/);
  await shot(page, `r704-sommercup-detail-${viewport}`);

  await page.goto("/turniere");
  await expect(page.locator('[data-card-sommercup="true"]').first()).toBeVisible();
  await shot(page, `r704-sommercup-cards-${viewport}`);

  await page.goto("/admin/turniere");
  await page.getByTestId("admin-tournaments-search").fill("Sommercup U11");
  await expect(page.getByText(name).first()).toBeVisible();
});
