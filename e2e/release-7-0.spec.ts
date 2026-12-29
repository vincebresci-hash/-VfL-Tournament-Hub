import { mkdirSync, writeFileSync } from "node:fs";
import {
  expect,
  test,
  type Browser,
  type Page,
  type TestInfo,
} from "@playwright/test";
import { PNG } from "pngjs";
import { runIsolatedOriginLoad } from "./release-7-2-origin-load";

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? "admin@example.invalid";
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "change-me";
const SLUG_PREFIX = process.env.E2E_SLUG_B ?? "cl5-scenario-b";
const viewportKey = (info: TestInfo) => info.project.name.startsWith("mobile") ? "mobile" : "desktop";
const slugFor = (info: TestInfo) => `${SLUG_PREFIX}-62rr-${viewportKey(info)}`;

test.describe.configure({ mode: "serial" });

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
  mkdirSync("e2e/screenshots", { recursive: true });
  await page.screenshot({ path: `e2e/screenshots/${name}.png`, fullPage: true });
}

function syntheticSponsorLogo() {
  const png = new PNG({ width: 480, height: 180 });
  for (let y = 0; y < png.height; y += 1) {
    for (let x = 0; x < png.width; x += 1) {
      const offset = (png.width * y + x) * 4;
      const accent = x < 42 || x > 438 || (y > 68 && y < 112);
      png.data[offset] = accent ? 255 : 12;
      png.data[offset + 1] = accent ? 204 : 57;
      png.data[offset + 2] = accent ? 0 : 108;
      png.data[offset + 3] = 255;
    }
  }
  return PNG.sync.write(png);
}

async function createSponsor(page: Page, name: string, withSyntheticLogo = false) {
  await page.goto("/admin/partner/neu");
  await page.getByLabel(/Partnername/).fill(name);
  await page.getByLabel("Website").fill("https://example.test/sponsor");
  await page.getByLabel("Kurzbeschreibung").fill("Synthetischer Partner der isolierten Release-7-Abnahme.");
  await page.getByRole("button", { name: "Partner anlegen" }).click();
  await expect(page).toHaveURL(/\/admin\/partner\/[0-9a-f-]+$/);
  if (withSyntheticLogo) {
    await page.locator('input[name="logoFile"]').setInputFiles({
      name: "synthetic-main-sponsor.png",
      mimeType: "image/png",
      buffer: syntheticSponsorLogo(),
    });
    await page.getByRole("button", { name: "Logo hochladen" }).click();
    await expect(page.getByText("Logo gespeichert.").first()).toBeVisible({ timeout: 15_000 });
    await page.reload();
    await expect(page.getByAltText(`${name} Logo`)).toBeVisible();
  }
}

async function openAnonymousLive(browser: Browser, page: Page, path: string) {
  const context = await browser.newContext({
    viewport: page.viewportSize() ?? { width: 1280, height: 900 },
  });
  const spectator = await context.newPage();
  const sockets: string[] = [];
  const realtimeFrames: string[] = [];
  spectator.on("websocket", (socket) => {
    if (!socket.url().includes("/realtime/v1/websocket")) return;
    sockets.push(socket.url());
    socket.on("framesent", (frame) => {
      const payload = typeof frame.payload === "string" ? frame.payload : frame.payload.toString("utf8");
      realtimeFrames.push(payload);
    });
  });
  await spectator.goto(path);
  return { context, spectator, sockets, realtimeFrames };
}

function saveMetrics(info: TestInfo, name: string, metrics: Record<string, unknown>) {
  mkdirSync("e2e/metrics", { recursive: true });
  writeFileSync(
    `e2e/metrics/${info.project.name}-${name}.json`,
    `${JSON.stringify({ project: info.project.name, ...metrics }, null, 2)}\n`,
    "utf8",
  );
}

test("Release 7.0: lastgeschützte Zuschaueranzeige, Cache, Offline-Verhalten und visuelle Kernartefakte", async ({ page, browser }, info) => {
  test.setTimeout(600_000);
  await login(page);
  const viewport = viewportKey(info);
  const slug = slugFor(info);
  const mainSponsor = `Nordlicht Testbank Hauptsponsor ${viewport}`;
  const partners = [`R7 Partner Jugend ${viewport}`, `R7 Partner Region ${viewport}`];

  await createSponsor(page, mainSponsor, true);
  for (const partner of partners) await createSponsor(page, partner);
  await page.goto("/admin/partner");
  if (viewport === "desktop") await shot(page, "04-sponsor-management");

  await page.goto(`/turniere/${SLUG_PREFIX}-missing-${viewport}`);
  await expect(page.locator('[aria-label="Turniersponsoren"]')).toHaveCount(0);
  if (viewport === "desktop") await shot(page, "14-tournament-no-sponsors");

  await page.goto(`/admin/turniere/${slug}/bearbeiten`);
  const liveUrlText = await page.locator("section").filter({ hasText: "Smart Live & QR" }).locator("p.font-mono").textContent();
  const liveUrl = new URL(liveUrlText!.trim());
  const publicId = liveUrl.pathname.split("/").at(-1)!;

  const draft = await browser.newPage();
  const draftResponse = await draft.goto(liveUrl.pathname);
  expect(draftResponse?.status()).toBe(404);
  expect((await draft.request.get(`/live/snapshot/${publicId}`)).status()).toBe(404);
  await draft.close();

  for (const name of [mainSponsor, ...partners]) {
    await page.getByLabel(`${name} zuordnen`).check();
  }
  const sponsorRow = page.locator("li").filter({ hasText: mainSponsor });
  await sponsorRow.getByLabel("Hauptsponsor", { exact: true }).check();
  await page.getByRole("button", { name: "Sponsor-Zuordnung speichern" }).click();
  await expect(page.getByText("Sponsor-Zuordnung gespeichert.")).toBeVisible();
  if (viewport === "desktop") await shot(page, "05-tournament-edit-main-sponsor-partners");

  await page.getByRole("button", { name: "Live-Seite veröffentlichen" }).click();
  await expect(page.getByText("Öffentlich freigegeben")).toBeVisible({ timeout: 15_000 });
  const openLiveLink = page.getByRole("link", { name: "Live-Seite öffnen" });
  await expect(openLiveLink).toHaveAttribute("href", new RegExp(`/live/${publicId}$`));

  const { context: spectatorContext, spectator, sockets, realtimeFrames } = await openAnonymousLive(browser, page, liveUrl.pathname);
  await expect(spectator.locator('[data-live-transport="snapshot"]')).toBeVisible({ timeout: 20_000 });
  await expect(spectator.getByAltText(`${mainSponsor} Logo`)).toBeVisible();
  expect(sockets).toHaveLength(0);

  // Local, seeded CI only: a concurrent burst must share snapshot timestamps,
  // rather than regenerate the expensive schedule for every request.
  const burst = await Promise.all(Array.from({ length: 10 }, () => spectatorContext.request.get(liveUrl.pathname)));
  const snapshotTimes = await Promise.all(burst.map(async (response) => {
    expect(response.status()).toBe(200);
    const html = await response.text();
    const stamp = html.match(/data-public-live-generated-at="([^"]+)"/)?.[1];
    expect(stamp).toBeTruthy();
    return stamp;
  }));
  expect(new Set(snapshotTimes).size).toBeLessThanOrEqual(2); // a 30s bucket boundary can split a burst
  const jsonBurst = await Promise.all(Array.from({ length: 10 }, () => spectatorContext.request.get(`/live/snapshot/${publicId}`)));
  const jsonTimes = await Promise.all(jsonBurst.map(async (response) => {
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("application/json");
    const snapshot = await response.json();
    expect(snapshot.version).toBe(1);
    expect(snapshot.data.primary.id).toBe(publicId);
    expect(Number.isFinite(Date.parse(snapshot.generatedAt))).toBe(true);
    return snapshot.generatedAt;
  }));
  expect(new Set(jsonTimes).size).toBeLessThanOrEqual(2);
  saveMetrics(info, "public-cache", { htmlRequests: burst.length, distinctHtmlSnapshots: new Set(snapshotTimes).size,
    jsonRequests: jsonBurst.length, distinctJsonSnapshots: new Set(jsonTimes).size });

  // Run once per CI stack, only after this synthetic tournament is published.
  // Local origin (no CDN); the helper independently rejects hosted endpoints.
  if (viewport === "desktop" && process.env.GITHUB_ACTIONS === "true") {
    await runIsolatedOriginLoad(publicId, (name, metrics) => saveMetrics(info, name, metrics));
  }

  const favorite = spectator.getByRole("button", { name: /Blue Team|Yellow Team/ }).first();
  await favorite.click();
  await expect(favorite).toHaveAttribute("aria-pressed", "true");
  await spectator.getByRole("button", { name: "Team-Link teilen" }).click();
  if (viewport === "mobile") {
    const helpButton = spectator.getByRole("button", { name: "Hilfe öffnen" });
    const favoritesPanel = spectator.locator('section[aria-labelledby="favorite-teams-heading"]');
    await expect(helpButton).toBeVisible();
    const [helpBox, favoritesBox] = await Promise.all([
      helpButton.boundingBox(),
      favoritesPanel.boundingBox(),
    ]);
    expect(helpBox).not.toBeNull();
    expect(favoritesBox).not.toBeNull();
    expect(
      helpBox!.y >= favoritesBox!.y + favoritesBox!.height ||
      helpBox!.y + helpBox!.height <= favoritesBox!.y,
    ).toBe(true);
  }
  await shot(spectator, viewport === "desktop" ? "01-desktop-livecenter" : "02-mobile-live-page");
  await shot(spectator, `06-team-favorites-${viewport}`);

  await spectator.goto(`/turniere/${slug}`);
  await expect(spectator.locator('[aria-label="Turniersponsoren"]')).toBeVisible();
  if (viewport === "desktop") await shot(spectator, "03-public-tournament");

  await spectator.goto(`/live/${publicId}/qr`);
  const qrCard = spectator.getByTestId("tournament-qr");
  const qrDetails = spectator.getByTestId("qr-download-details");
  await expect(qrCard.locator("svg")).toBeVisible();
  const qrBox = await qrCard.boundingBox();
  const detailsBox = await qrDetails.boundingBox();
  expect(qrBox).not.toBeNull();
  expect(detailsBox).not.toBeNull();
  expect(qrBox!.width).toBeLessThanOrEqual(362);
  if (viewport === "desktop") {
    expect(qrBox!.x + qrBox!.width).toBeLessThanOrEqual(detailsBox!.x);
  } else {
    expect(qrBox!.y + qrBox!.height).toBeLessThanOrEqual(detailsBox!.y);
  }
  await expect(spectator.getByRole("link", { name: "QR als PNG" })).toHaveAttribute("download", /\.png$/);
  if (viewport === "desktop") await shot(spectator, "16-qr-download-page");

  await spectator.goto(`/live/${publicId}/poster/a4`);
  await expect(spectator.getByText("Jetzt scannen und Live-Spielplan verfolgen")).toBeVisible();
  await expect(spectator.getByAltText(`${mainSponsor} Logo`)).toBeVisible();
  await expect(spectator.getByTestId("poster-main-sponsor")).toBeVisible();
  await expect(spectator.getByTestId("poster-qr-code")).toBeVisible();
  await expect(spectator.getByTestId("poster-scan-guide")).toBeVisible();
  await expect(spectator.getByText("Die nächsten Begegnungen")).toHaveCount(0);
  await expect(spectator.getByText("Tournament Hub Hilfe")).toHaveCount(0);
  if (viewport === "desktop") {
    mkdirSync("e2e/pdfs", { recursive: true });
    await shot(spectator, "12-a4-qr-poster");
    await spectator.pdf({ path: "e2e/pdfs/12-a4-qr-poster.pdf", format: "A4", printBackground: true });
    await spectator.goto(`/live/${publicId}/poster/a3`);
    await expect(spectator.getByText("Jetzt scannen und Live-Spielplan verfolgen")).toBeVisible();
    await expect(spectator.getByText("Tournament Hub Hilfe")).toHaveCount(0);
    await shot(spectator, "13-a3-qr-poster");
    await spectator.pdf({ path: "e2e/pdfs/13-a3-qr-poster.pdf", format: "A3", printBackground: true });
  }

  await page.goto(`/admin/turniere/${slug}/spielplan/pdf`);
  await expect(page.getByText("Präsentiert von")).toBeVisible();
  await expect(page.locator(".pdf-document-header img").first()).toBeVisible();
  if (viewport === "desktop") {
    await shot(page, "10-schedule-main-sponsor-partners");
    await page.pdf({ path: "e2e/pdfs/10-schedule-main-sponsor-partners.pdf", format: "A4", printBackground: true });

    await page.goto(`/admin/turniere/${slug}/bearbeiten`);
    for (const name of [mainSponsor, ...partners]) {
      await page.getByLabel(`${name} zuordnen`).uncheck();
    }
    await page.getByRole("button", { name: "Sponsor-Zuordnung speichern" }).click();
    await expect(page.getByText("Sponsor-Zuordnung gespeichert.")).toBeVisible();
    await page.goto(`/admin/turniere/${slug}/spielplan/pdf`);
    await expect(page.getByText("Präsentiert von")).toHaveCount(0);
    await shot(page, "13-schedule-without-sponsors");
    await page.pdf({ path: "e2e/pdfs/13-schedule-without-sponsors.pdf", format: "A4", printBackground: true });
  }

  await spectator.goto(liveUrl.pathname);
  await expect(spectator.locator('[data-live-transport="snapshot"]')).toBeVisible({ timeout: 20_000 });
  await page.goto(`/admin/turniere/${slug}/ergebnisse`);
  const firstRow = page.locator("form").filter({ has: page.getByRole("button", { name: "Ergebnis speichern", exact: true }) }).first();
  await firstRow.getByLabel("Heimtore").fill("2");
  await firstRow.getByLabel("Gasttore").fill("1");
  const pollingStartedAt = Date.now();
  const snapshotResponse = spectator.waitForResponse(response => response.url().includes(`/live/snapshot/${publicId}`) &&
    response.status() === 200, { timeout: 110_000 });
  const pollingUpdate = spectator.waitForFunction(() => document.body.innerText.includes("2 : 1"), null, { timeout: 110_000 });
  await firstRow.getByRole("button", { name: "Ergebnis speichern", exact: true }).click();
  await expect(firstRow.getByText(/Gespeichert/)).toBeVisible({ timeout: 15_000 });
  await pollingUpdate;
  expect((await snapshotResponse).headers()["content-type"]).toContain("application/json");
  const pollingUpdateMs = Date.now() - pollingStartedAt;
  expect(pollingUpdateMs).toBeLessThan(110_000);
  await shot(spectator, `07-live-table-${viewport}`);

  // Public spectator protection must not reconnect to Supabase Realtime.
  await spectatorContext.setOffline(true);
  await expect(spectator.locator('[data-live-transport="snapshot"][data-live-online="no"]')).toBeVisible({ timeout: 10_000 });
  await expect(spectator.getByRole("button", { name: "Jetzt aktualisieren" })).toBeDisabled();
  await spectatorContext.setOffline(false);
  await expect(spectator.locator('[data-live-transport="snapshot"][data-live-online="yes"]')).toBeVisible({ timeout: 10_000 });
  await expect(spectator.getByRole("button", { name: "Jetzt aktualisieren" })).toBeEnabled();
  expect(sockets).toHaveLength(0);
  expect(realtimeFrames).toHaveLength(0);

  saveMetrics(info, "spectator-polling", {
    transport: "protected-json-snapshot",
    websocketConnectionsObserved: sockets.length,
    pollingUpdateMs,
    liveUrl: liveUrl.toString(),
  });
  console.log(`[release-7 spectator polling] update=${pollingUpdateMs}ms sockets=${sockets.length}`);
  await spectatorContext.close();

  if (viewport === "mobile") {
    await page.goto(`/admin/turniere/${slug}/bearbeiten`);
    await page.getByRole("button", { name: "Live-Freigabe zurückziehen" }).click();
    await expect(page.getByText("Entwurf – nicht öffentlich")).toBeVisible();
  }
});

test("Release 7.0: Polling ohne WebSocket und sofortige Rücknahme der Live-Freigabe", async ({ page, browser }, info) => {
  test.skip(viewportKey(info) !== "desktop", "Der 60-Sekunden-Zuschauerabruf wird einmal separat geprüft.");
  test.setTimeout(180_000);
  await login(page);
  const slug = slugFor(info);
  await page.goto(`/admin/turniere/${slug}/bearbeiten`);
  const liveUrlText = await page.locator("section").filter({ hasText: "Smart Live & QR" }).locator("p.font-mono").textContent();
  const livePath = new URL(liveUrlText!.trim()).pathname;

  const fallbackContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const fallbackPage = await fallbackContext.newPage();
  await fallbackPage.routeWebSocket(/\/realtime\/v1\/websocket/, (socket) => socket.close());
  await fallbackPage.goto(livePath);
  await expect(fallbackPage.locator('[data-live-transport="snapshot"]')).toBeVisible({ timeout: 20_000 });

  await page.goto(`/admin/turniere/${slug}/ergebnisse`);
  const secondRow = page.locator("form").filter({ has: page.getByRole("button", { name: "Ergebnis speichern", exact: true }) }).nth(1);
  await secondRow.getByLabel("Heimtore").fill("3");
  await secondRow.getByLabel("Gasttore").fill("2");
  const pollingStartedAt = Date.now();
  const pollingUpdate = fallbackPage.waitForFunction(() => document.body.innerText.includes("3 : 2"), null, { timeout: 110_000 });
  await secondRow.getByRole("button", { name: "Ergebnis speichern", exact: true }).click();
  await expect(secondRow.getByText(/Gespeichert/)).toBeVisible({ timeout: 15_000 });
  await pollingUpdate;
  const pollingUpdateMs = Date.now() - pollingStartedAt;
  expect(pollingUpdateMs).toBeGreaterThan(30_000);
  expect(pollingUpdateMs).toBeLessThan(110_000);
  saveMetrics(info, "polling-fallback", { transport: "json-snapshot", pollingIntervalMs: 60_000, pollingUpdateMs });
  console.log(`[release-7 polling] update=${pollingUpdateMs}ms`);

  const snapshotPath = `/live/snapshot/${livePath.split("/").at(-1)}`;
  await page.goto(`/admin/turniere/${slug}/bearbeiten`);
  // Prime both warm caches, including the admin page's automatic link prefetch.
  expect((await fallbackContext.request.get(snapshotPath)).status()).toBe(200);
  expect((await fallbackPage.goto(livePath))?.status()).toBe(200);

  async function withdrawAndAssert() {
    await page.getByRole("button", { name: "Live-Freigabe zurückziehen" }).click();
    await expect(page.getByText("Entwurf – nicht öffentlich")).toBeVisible();
    // Assert immediately, without sleeping or waiting for the 30s cache bucket.
    const [json, html] = await Promise.all([
      fallbackContext.request.get(snapshotPath),
      fallbackPage.goto(livePath),
    ]);
    expect(json.status()).toBe(404);
    expect(await json.json()).toEqual({error:"not_found"});
    expect(html?.status()).toBe(404);
    await expect(fallbackPage.locator('[data-live-transport="snapshot"]')).toHaveCount(0);
  }
  await withdrawAndAssert();

  // A new publication generation must work immediately, not inherit the 404
  // or old cached snapshot. Then repeat withdrawal with warm caches.
  await page.getByRole("button", { name: "Live-Seite veröffentlichen" }).click();
  await expect(page.getByText("Öffentlich freigegeben")).toBeVisible();
  expect((await fallbackContext.request.get(snapshotPath)).status()).toBe(200);
  expect((await fallbackPage.goto(livePath))?.status()).toBe(200);
  await expect(fallbackPage.locator('[data-live-transport="snapshot"]')).toBeVisible();
  await withdrawAndAssert();
  await fallbackContext.close();
});
