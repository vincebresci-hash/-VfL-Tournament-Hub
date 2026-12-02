import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test, type Page, type TestInfo } from "@playwright/test";

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? "admin@example.invalid";
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "change-me";
const SLUG_PREFIX = process.env.E2E_SLUG_B ?? "cl5-scenario-b";
const viewportKey = (info: TestInfo) => info.project.name.startsWith("mobile") ? "mobile" : "desktop";
const slugFor = (info: TestInfo) => `${SLUG_PREFIX}-62rr-${viewportKey(info)}`;

async function login(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel(/e-?mail/i).fill(ADMIN_EMAIL);
  await page.getByLabel(/passwort/i).fill(ADMIN_PASSWORD);
  await Promise.all([
    page.waitForURL((url) => url.pathname.startsWith("/admin") && url.pathname !== "/admin/login"),
    page.getByRole("button", { name: /anmelden|login/i }).click(),
  ]);
}

async function shot(page: Page, info: TestInfo, name: string) {
  mkdirSync("e2e/screenshots", { recursive: true });
  await page.screenshot({ path: `e2e/screenshots/${info.project.name}-70-${name}.png`, fullPage: true });
}

test("Release 7.0: Sponsor, Live-Freigabe, Favoriten, QR, Poster, PDF und Realtime", async ({ page, context }, info) => {
  await login(page);
  const slug = slugFor(info);
  const sponsorName = `R7 Test Hauptsponsor ${viewportKey(info)}`;

  await page.goto("/admin/partner/neu");
  await page.getByLabel(/Partnername/).fill(sponsorName);
  await page.getByLabel("Website").fill("https://example.test/sponsor");
  await page.getByLabel("Kurzbeschreibung").fill("Synthetischer Sponsor der isolierten Release-7-Abnahme.");
  await page.getByRole("button", { name: "Partner anlegen" }).click();
  await expect(page).toHaveURL(/\/admin\/partner\/[0-9a-f-]+$/);
  await page.locator('input[name="logoFile"]').setInputFiles(resolve("public/vfl-logo.png"));
  await page.getByRole("button", { name: "Logo hochladen" }).click();
  await expect(page.getByText(/Logo gespeichert/).first()).toBeVisible({ timeout: 15_000 });
  await shot(page, info, "sponsor-management");

  await page.goto(`/admin/turniere/${slug}/bearbeiten`);
  const liveUrlText = await page.locator("section").filter({ hasText: "Smart Live & QR" }).locator("p.font-mono").textContent();
  const liveUrl = new URL(liveUrlText!.trim());
  const publicId = liveUrl.pathname.split("/").at(-1)!;
  const anonymousPage = await context.newPage();
  const draftResponse = await anonymousPage.goto(liveUrl.pathname);
  expect(draftResponse?.status()).toBe(404);

  await page.getByLabel(`${sponsorName} zuordnen`).check();
  // The "Hauptsponsor" radio exists per selected partner row (and the sponsor
  // name itself contains the word), so scope to this sponsor's row and match
  // the role label exactly before promoting it to main.
  const sponsorRow = page.locator("li").filter({ hasText: sponsorName });
  await sponsorRow.getByLabel("Hauptsponsor", { exact: true }).check();
  await page.getByRole("button", { name: "Sponsor-Zuordnung speichern" }).click();
  await expect(page.getByText("Sponsor-Zuordnung gespeichert.")).toBeVisible();
  await shot(page, info, "tournament-main-sponsor");

  await page.getByRole("button", { name: "Live-Seite veröffentlichen" }).click();
  await expect(page.getByText("Öffentlich freigegeben")).toBeVisible({ timeout: 15_000 });
  // "Live-Seite öffnen" opens the public page in a new tab (target=_blank), so
  // validate the link target and then navigate this page to the live path.
  const openLiveLink = page.getByRole("link", { name: "Live-Seite öffnen" });
  await expect(openLiveLink).toHaveAttribute("href", new RegExp(`/live/${publicId}$`));
  await expect(openLiveLink).toHaveAttribute("target", "_blank");
  await page.goto(liveUrl.pathname);
  await expect(page).toHaveURL(new RegExp(`/live/${publicId}$`));
  await expect(page.getByRole("heading", { name: /CL6\.2 11-Team|CL5 20\/20/ }).first()).toBeVisible();
  await expect(page.getByAltText(`${sponsorName} Logo`)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Meine Mannschaft" })).toBeVisible();
  const favorite = page.getByRole("button", { name: /Blue Team|Yellow Team/ }).first();
  await favorite.click();
  // Confirm the favorite registered (the chip toggles aria-pressed). "Nächstes
  // Spiel" is a per-match label that appears many times page-wide, so it is not a
  // reliable signal; the share button only renders once a favorite is selected.
  await expect(favorite).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Team-Link teilen" }).click();
  await shot(page, info, "livecenter-favorite");

  await page.goto(`/live/${publicId}/qr`);
  // Target the rendered QR specifically; the page also has decorative aria-hidden icons.
  await expect(page.locator('[data-testid="tournament-qr"] svg')).toBeVisible();
  await expect(page.getByRole("link", { name: "QR als PNG" })).toHaveAttribute("download", /\.png$/);
  await shot(page, info, "qr-downloads");

  await page.goto(`/live/${publicId}/poster/a4`);
  await expect(page.getByText("Jetzt scannen")).toBeVisible();
  await expect(page.getByAltText(`${sponsorName} Logo`)).toBeVisible();
  await shot(page, info, "poster-a4");
  if (!info.project.name.startsWith("mobile")) {
    mkdirSync("e2e/pdfs", { recursive: true });
    await page.pdf({ path: "e2e/pdfs/release-7-a4-poster.pdf", format: "A4", printBackground: true });
    await page.goto(`/live/${publicId}/poster/a3`);
    await page.pdf({ path: "e2e/pdfs/release-7-a3-poster.pdf", format: "A3", printBackground: true });
  }

  await page.goto(`/admin/turniere/${slug}/spielplan/pdf`);
  await expect(page.getByText("Präsentiert von")).toBeVisible();
  // The VfL crest in the PDF header is a PNG <img> (not inline SVG).
  await expect(page.locator(".pdf-document-header img").first()).toBeVisible();
  await shot(page, info, "schedule-pdf");

  await anonymousPage.goto(liveUrl.pathname);
  // The spectator auto-refresh initialises with a definite transport: Realtime
  // ("Live verbunden") or the conservative polling fallback. Supabase Realtime is
  // provisioned for production; the isolated CI stack may fall back to polling.
  // Either way the automatic update (below) must arrive without a manual reload.
  await expect(
    anonymousPage.getByText(/Live verbunden|Fallback: Aktualisierung/),
  ).toBeVisible({ timeout: 20_000 });
  const liveTransport = (await anonymousPage.getByText("Live verbunden").count()) > 0 ? "realtime" : "polling";
  console.log(`[release-7 e2e] spectator live transport: ${liveTransport}`);
  await page.goto(`/admin/turniere/${slug}/ergebnisse`);
  const firstRow = page.locator("form").filter({ has: page.getByRole("button", { name: "Ergebnis speichern", exact: true }) }).first();
  await firstRow.getByLabel("Heimtore").fill("2");
  await firstRow.getByLabel("Gasttore").fill("1");
  await firstRow.getByRole("button", { name: "Ergebnis speichern", exact: true }).click();
  await expect(firstRow.getByText(/Gespeichert/)).toBeVisible({ timeout: 15_000 });
  // Automatic live update WITHOUT a manual reload of the spectator page: the
  // saved result reaches the spectator DOM on its own. The live page renders the
  // score across responsive layout blocks (lg:hidden / hidden lg:block) and a
  // "Letzte Ergebnisse" section, so assert DOM presence (viewport-independent)
  // rather than visibility at one breakpoint. Timeout covers the polling-fallback
  // interval; realtime (production-provisioned) is near-instant.
  await expect(anonymousPage.getByText("2 : 1").first()).toBeAttached({ timeout: 60_000 });

  await page.goto(`/admin/turniere/${slug}/bearbeiten`);
  await page.getByRole("button", { name: "Live-Freigabe zurückziehen" }).click();
  await expect(page.getByText("Entwurf – nicht öffentlich")).toBeVisible();
  const unpublished = await anonymousPage.goto(liveUrl.pathname);
  expect(unpublished?.status()).toBe(404);
});
