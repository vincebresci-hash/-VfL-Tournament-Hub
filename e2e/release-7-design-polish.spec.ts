import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? "admin@example.invalid";
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "change-me";
const SLUG_PREFIX = process.env.E2E_SLUG_B ?? "release70-scenario";

const viewportKey = (info: TestInfo) =>
  info.project.name.startsWith("mobile") ? "mobile" : "desktop";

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

async function fillRequiredTournamentFields(
  page: Page,
  input: { name: string; slug: string; ageGroup: "U16" | "U17" },
) {
  await page.getByLabel("Turniername").fill(input.name);
  await page.getByLabel("Slug").fill(input.slug);
  await page.getByLabel("Altersklasse").selectOption(input.ageGroup);
  await page.getByLabel("Datum").fill("2027-01-16");
}

function imageChoice(page: Page, src: string) {
  return page.locator(`[role="radio"][data-image-src="${src}"]`);
}

async function loadImageGallery(page: Page) {
  const images = page.locator('[data-testid^="tournament-image-group-"] img');
  const count = await images.count();
  expect(count).toBeGreaterThan(0);
  for (let index = 0; index < count; index += 1) {
    const image = images.nth(index);
    await image.scrollIntoViewIfNeeded();
    await expect.poll(
      () => image.evaluate((node) => node.complete && node.naturalWidth > 0),
      { message: `Galeriebild ${index + 1}/${count} wurde nicht geladen` },
    ).toBe(true);
  }
  await page.getByTestId("tournament-image-group-standard").scrollIntoViewIfNeeded();
}

test.describe.configure({ mode: "serial" });

test("Release 7.0 Design: U16/U17 und erweiterbare Bildauswahl persistieren", async ({ page }, info) => {
  test.setTimeout(120_000);
  await login(page);

  const viewport = viewportKey(info);
  const u16Slug = `${SLUG_PREFIX}-design-u16-${viewport}`;
  const u17Slug = `${SLUG_PREFIX}-design-u17-${viewport}`;
  const u16Name = `Release 7 U16 Next Generation Cup ${viewport}`;
  const u17Name = `Release 7 U17 Standardturnier ${viewport}`;

  await page.goto("/admin/turniere/neu");
  const ageSelect = page.getByLabel("Altersklasse");
  await expect(ageSelect.locator("option")).toHaveText([
    "U7", "U8", "U9", "U10", "U11", "U12", "U13", "U14", "U15", "U16", "U17", "Firmenturnier",
  ]);
  await expect(page.getByTestId("tournament-image-group-standard")).toBeVisible();
  await expect(page.getByTestId("tournament-image-group-ksk")).toBeVisible();
  await expect(page.getByTestId("tournament-image-group-sommercup")).toBeVisible();
  await expect(page.getByTestId("tournament-image-group-nlz-cup")).toBeVisible();
  await expect(page.getByTestId("tournament-image-group-juniorinnen-sommercup")).toBeVisible();
  await expect(imageChoice(page, "/ksk-u16.webp")).toBeVisible();
  await expect(imageChoice(page, "/ksk-u17.webp")).toBeVisible();
  await expect(imageChoice(page, "/sommercup-u11.webp")).toBeVisible();
  await expect(imageChoice(page, "/nlz-cup-u13.webp")).toBeVisible();
  await expect(imageChoice(page, "/juniorinnen-sommercup-u11.webp")).toBeVisible();
  await expect(imageChoice(page, "/juniorinnen-sommercup-u13.webp")).toBeVisible();
  await ageSelect.selectOption("U16");
  await expect(ageSelect).toHaveValue("U16");
  await loadImageGallery(page);

  if (viewport === "desktop") {
    await shot(page, "18-age-selector-u16-u17");
    await shot(page, "19-desktop-image-picker");
    await shot(page, "21-standard-ksk-image-comparison");
  } else {
    await shot(page, "20-mobile-image-picker");
  }

  await fillRequiredTournamentFields(page, { name: u16Name, slug: u16Slug, ageGroup: "U16" });
  await expect(page.getByLabel("Bild-URL")).toHaveValue("/u15.webp");
  await imageChoice(page, "/ksk-u16.webp").click();
  await expect(page.getByLabel("Bild-URL")).toHaveValue("/ksk-u16.webp");

  // A deliberately selected image must survive later age-group changes.
  await ageSelect.selectOption("U17");
  await expect(page.getByLabel("Bild-URL")).toHaveValue("/ksk-u16.webp");
  await ageSelect.selectOption("U16");
  await expect(page.getByLabel("Bild-URL")).toHaveValue("/ksk-u16.webp");
  if (viewport === "desktop") await shot(page, "22-create-u16-tournament");

  await Promise.all([
    page.waitForURL(/\/admin\/turniere\/[0-9a-f-]+\/bearbeiten$/),
    page.getByRole("button", { name: "Turnier anlegen" }).click(),
  ]);
  await expect(page.getByLabel("Altersklasse")).toHaveValue("U16");
  await expect(page.getByLabel("Bild-URL")).toHaveValue("/ksk-u16.webp");
  await page.reload();
  await expect(page.getByLabel("Bild-URL")).toHaveValue("/ksk-u16.webp");

  await page.goto(`/turniere/${u16Slug}`);
  const u16Hero = page.getByAltText(u16Name);
  await expect(u16Hero).toBeVisible();
  // Public detail remaps stored /ksk-u16.webp → /ksk-u16-card.webp (4:3 cover).
  await expect(u16Hero).toHaveAttribute("src", /ksk-u16-card\.webp/i);
  await expect(u16Hero).toHaveClass(/object-cover/);
  // Verify the stored age group is actually U16 on the public page, not merely
  // inferred from the tournament name.
  await expect(page.getByText("U16", { exact: true }).first()).toBeVisible();
  if (viewport === "desktop") await shot(page, "24-saved-ksk-tournament-image");

  await page.goto("/admin/turniere/neu");
  await fillRequiredTournamentFields(page, { name: u17Name, slug: u17Slug, ageGroup: "U17" });
  await expect(page.getByLabel("Bild-URL")).toHaveValue("/u15.webp");
  if (viewport === "desktop") await shot(page, "23-create-u17-tournament");
  await Promise.all([
    page.waitForURL(/\/admin\/turniere\/[0-9a-f-]+\/bearbeiten$/),
    page.getByRole("button", { name: "Turnier anlegen" }).click(),
  ]);
  await page.reload();
  await expect(page.getByLabel("Altersklasse")).toHaveValue("U17");
  await expect(page.getByLabel("Bild-URL")).toHaveValue("/u15.webp");

  // Editing the age group of a stored tournament must not replace its image.
  await page.getByLabel("Altersklasse").selectOption("U16");
  await expect(page.getByLabel("Bild-URL")).toHaveValue("/u15.webp");
  await page.getByRole("button", { name: "Änderungen speichern" }).click();
  await expect(page.getByText("Turnier gespeichert.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Altersklasse")).toHaveValue("U16");
  await expect(page.getByLabel("Bild-URL")).toHaveValue("/u15.webp");

  // Restore U17 so the stored age group matches the tournament's identity and
  // the public detail artifact shows U17 (not the interim U16 from the check).
  await page.getByLabel("Altersklasse").selectOption("U17");
  await page.getByRole("button", { name: "Änderungen speichern" }).click();
  await expect(page.getByText("Turnier gespeichert.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Altersklasse")).toHaveValue("U17");
  await expect(page.getByLabel("Bild-URL")).toHaveValue("/u15.webp");

  await page.goto("/turniere");
  await expect(page.getByRole("link", { name: new RegExp(u16Name) }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: new RegExp(u17Name) }).first()).toBeVisible();
  if (viewport === "desktop") await shot(page, "25-public-overview-new-images");

  await page.goto(`/turniere/${u17Slug}`);
  const u17Hero = page.getByAltText(u17Name);
  await expect(u17Hero).toBeVisible();
  await expect(u17Hero).toHaveAttribute("src", /u15\.webp/i);
  // Verify the stored age group is actually U17 on the public page, not merely
  // inferred from the tournament name (root cause of the earlier U16/U17 mix-up).
  await expect(page.getByText("U17", { exact: true }).first()).toBeVisible();
  if (viewport === "desktop") await shot(page, "26-existing-standard-image-unchanged");
});
