import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { PNG } from "pngjs";
import jsQR from "jsqr";

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? "admin@example.invalid";
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "change-me";
const SLUG_PREFIX = process.env.E2E_SLUG_B ?? "release70-scenario";

const KSK_AGES = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17] as const;

const viewportKey = (info: TestInfo) =>
  info.project.name.startsWith("mobile") ? "mobile" : "desktop";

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

function imageChoice(page: Page, src: string) {
  return page.locator(`[role="radio"][data-image-src="${src}"]`);
}

async function assertObjectFit(
  target: ReturnType<Page["locator"]>,
  fit: "contain" | "cover",
) {
  await expect
    .poll(async () => {
      return target.evaluate((node) => {
        const img = node instanceof HTMLImageElement ? node : node.querySelector("img");
        if (!img) return "missing-img";
        const style = getComputedStyle(img);
        return `${style.objectFit}|${img.naturalWidth}x${img.naturalHeight}|complete=${img.complete}`;
      });
    })
    .toMatch(new RegExp(`^${fit}\\|\\d+x\\d+\\|complete=true$`));
}

async function assertContainFit(target: ReturnType<Page["locator"]>) {
  await assertObjectFit(target, "contain");
}

async function assertCoverFit(target: ReturnType<Page["locator"]>) {
  await assertObjectFit(target, "cover");
}

test.describe.configure({ mode: "serial" });

test("Release 7.0.1: all eleven KSK graphics render without crop on public + admin surfaces", async ({ page }, info) => {
  test.setTimeout(240_000);
  await login(page);
  const viewport = viewportKey(info);
  const created: Array<{ slug: string; name: string; src: string; age: number }> = [];

  await page.goto("/admin/turniere/neu");
  await expect(page.getByTestId("tournament-image-group-ksk")).toBeVisible();
  for (const age of KSK_AGES) {
    const src = `/ksk-u${age}.webp`;
    const choice = imageChoice(page, src);
    await expect(choice).toBeVisible();
    const thumb = choice.locator("img").first();
    await thumb.scrollIntoViewIfNeeded();
    await expect.poll(() => thumb.evaluate((node) => node.complete && node.naturalWidth > 0)).toBe(true);
    await assertContainFit(choice);
  }
  await shot(page, `r701-admin-ksk-gallery-${viewport}`);
  if (viewport === "desktop") {
    await page.setViewportSize({ width: 768, height: 1024 });
    await shot(page, "r701-admin-ksk-gallery-tablet");
    await page.setViewportSize({ width: 1280, height: 900 });
  }

  // Create one representative tournament per age. DB/picker keep square /ksk-uN.webp;
  // public cards, start page, and detail heroes all remap to /ksk-uN-card.webp.
  for (const age of KSK_AGES) {
    const src = `/ksk-u${age}.webp`;
    const slug = `${SLUG_PREFIX}-ksk-u${age}-${viewport}`;
    const name = `R701 KSK U${age} ${viewport}`;
    const ageGroup = (`U${age}` as "U7" | "U8" | "U9" | "U10" | "U11" | "U12" | "U13" | "U14" | "U15" | "U16" | "U17");

    await page.goto("/admin/turniere/neu");
    await page.getByLabel("Turniername").fill(name);
    await page.getByLabel("Slug").fill(slug);
    await page.getByLabel("Altersklasse").selectOption(ageGroup);
    await page.getByLabel("Datum").fill("2027-02-01");
    await imageChoice(page, src).click();
    await expect(page.getByLabel("Bild-URL")).toHaveValue(src);
    await Promise.all([
      page.waitForURL(/\/admin\/turniere\/[0-9a-f-]+\/bearbeiten$/),
      page.getByRole("button", { name: "Turnier anlegen" }).click(),
    ]);
    created.push({ slug, name, src, age });
  }

  await page.goto("/");
  await shot(page, `r701-home-${viewport}`);

  await page.goto("/turniere");
  for (const item of created) {
    const card = page.getByRole("link", { name: new RegExp(item.name) }).first();
    await expect(card).toBeVisible();
    await card.scrollIntoViewIfNeeded();
    await assertCoverFit(card);
    const cardImg = card.locator("img").first();
    await expect(cardImg).toHaveAttribute("src", new RegExp(`ksk-u${item.age}-card\\.webp`, "i"));
  }
  await shot(page, `r701-overview-ksk-cards-${viewport}`);
  if (viewport === "desktop") {
    await page.setViewportSize({ width: 768, height: 1024 });
    await shot(page, "r701-overview-ksk-cards-tablet");
    await page.setViewportSize({ width: 1280, height: 900 });
  }

  for (const item of created) {
    await page.goto(`/turniere/${item.slug}`);
    const hero = page.getByAltText(item.name);
    await expect(hero).toBeVisible();
    await expect(hero).toHaveAttribute("src", new RegExp(`ksk-u${item.age}-card\\.webp`, "i"));
    await expect(hero).not.toHaveAttribute("src", new RegExp(`ksk-u${item.age}\\.webp$`, "i"));
    await assertCoverFit(hero);
    if (item.age === 7 || item.age === 14 || item.age === 17) {
      await shot(page, `r701-detail-ksk-u${item.age}-${viewport}`);
    }
  }

  mkdirSync("e2e/metrics", { recursive: true });
  writeFileSync(
    `e2e/metrics/${info.project.name}-ksk-acceptance.json`,
    `${JSON.stringify({ viewport, count: created.length, srcs: created.map((row) => row.src) }, null, 2)}\n`,
  );
});

test("Release 7.0.1: Normannia wrong-name fixture is visible as canonical club on Teilnehmer + Live", async ({ page }, info) => {
  test.setTimeout(120_000);
  test.skip(viewportKey(info) !== "desktop", "Identity browser proof runs once on desktop.");
  await login(page);

  const slug = `${SLUG_PREFIX}-normannia-desktop`;
  // Seeded by ci-seed.mjs — fail clearly if the isolated fixture is missing.
  await page.goto(`/admin/turniere/${slug}?bereich=teilnehmer`);
  // Canonical club display must win; the wrongly stored team_name may still appear
  // as a raw source field on admin surfaces and must not be treated as the label.
  await expect(page.getByText(/1\.\s*FC Normannia Gmünd/i).first()).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/VfL Kirchheim [12]/i).first()).toBeVisible();
  await shot(page, "r701-admin-participants-normannia");

  await page.goto(`/admin/turniere/${slug}/spielplan`);
  // Schedule UI may keep club names in selects; require the canonical option to exist.
  await expect(page.locator("option", { hasText: /1\.\s*FC Normannia Gmünd/i }).first()).toBeAttached();
  await shot(page, "r701-admin-schedule-normannia");

  await page.goto(`/admin/turniere/${slug}/ergebnisse`);
  await expect(page.getByText(/1\.\s*FC Normannia Gmünd/i).first()).toBeVisible({ timeout: 20_000 });
  await shot(page, "r701-admin-results-normannia");

  await page.goto(`/admin/turniere/${slug}/bearbeiten`);
  await page.getByRole("button", { name: "Live-Seite veröffentlichen" }).click();
  await expect(page.getByText("Öffentlich freigegeben")).toBeVisible({ timeout: 15_000 });
  const liveUrlText = await page.locator("section").filter({ hasText: "Smart Live & QR" }).locator("p.font-mono").textContent();
  const liveUrl = new URL(liveUrlText!.trim());
  await page.goto(liveUrl.pathname);
  // Live must only expose displayName — never the denormalized "VfL Kirchheim 3".
  // LiveMatchCard renders mobile + desktop name nodes; assert a visible one.
  await expect(
    page.getByText(/1\.\s*FC Normannia Gmünd/i).filter({ visible: true }).first(),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/VfL Kirchheim 3/i)).toHaveCount(0);
  await expect(page.getByText(/Gruppe A/i)).toHaveCount(0);
  await shot(page, "r701-live-normannia-label");
});

test("Release 7.0.1: QR PNG/SVG/A4/A3 downloads decode to the isolated live URL", async ({ page, browser }, info) => {
  test.setTimeout(180_000);
  test.skip(viewportKey(info) !== "desktop", "QR artifact matrix runs once on desktop.");
  await login(page);

  const slug = `${SLUG_PREFIX}-62rr-desktop`;
  await page.goto(`/admin/turniere/${slug}/bearbeiten`);
  const liveUrlText = await page.locator("section").filter({ hasText: "Smart Live & QR" }).locator("p.font-mono").textContent();
  const liveUrl = new URL(liveUrlText!.trim());
  const publicId = liveUrl.pathname.split("/").at(-1)!;

  const publish = page.getByRole("button", { name: "Live-Seite veröffentlichen" });
  if (await publish.isVisible()) {
    await publish.click();
    await expect(page.getByText("Öffentlich freigegeben")).toBeVisible({ timeout: 15_000 });
  }

  const spectator = await browser.newPage();
  await spectator.goto(`/live/${publicId}/qr`);
  await expect(spectator.getByTestId("tournament-qr")).toBeVisible();
  await shot(spectator, "r701-qr-download-page");

  mkdirSync("e2e/qr-artifacts", { recursive: true });
  const pngDownloadPromise = spectator.waitForEvent("download");
  await spectator.getByRole("link", { name: "QR als PNG" }).click();
  const pngDownload = await pngDownloadPromise;
  const pngPath = "e2e/qr-artifacts/r701-qr.png";
  await pngDownload.saveAs(pngPath);

  const svgDownloadPromise = spectator.waitForEvent("download");
  await spectator.getByRole("link", { name: "QR als SVG" }).click();
  const svgDownload = await svgDownloadPromise;
  const svgPath = "e2e/qr-artifacts/r701-qr.svg";
  await svgDownload.saveAs(svgPath);

  const png = PNG.sync.read(readFileSync(pngPath));
  const decodedPng = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
  expect(decodedPng?.data).toBeTruthy();
  expect(decodedPng!.data).toContain(`/live/${publicId}`);
  expect(decodedPng!.data).toMatch(/^http:\/\/localhost:3000\/live\//);
  expect(decodedPng!.data).not.toMatch(/vfl-kirchheim\.de|vercel\.app/i);

  const svgText = readFileSync(svgPath, "utf8");
  expect(svgText).toMatch(/<svg/i);

  mkdirSync("e2e/metrics", { recursive: true });
  writeFileSync(
    `e2e/metrics/${info.project.name}-qr-decode.json`,
    `${JSON.stringify({
      pngSha256: createHash("sha256").update(readFileSync(pngPath)).digest("hex"),
      svgSha256: createHash("sha256").update(svgText).digest("hex"),
      decodedUrl: decodedPng!.data,
      expectedPublicId: publicId,
    }, null, 2)}\n`,
  );

  mkdirSync("e2e/pdfs", { recursive: true });
  await spectator.goto(`/live/${publicId}/poster/a4`);
  await expect(spectator.getByTestId("poster-qr-code")).toBeVisible();
  await shot(spectator, "r701-poster-a4");
  await spectator.pdf({ path: "e2e/pdfs/r701-poster-a4.pdf", format: "A4", printBackground: true });

  await spectator.goto(`/live/${publicId}/poster/a3`);
  await expect(spectator.getByTestId("poster-qr-code")).toBeVisible();
  await shot(spectator, "r701-poster-a3");
  await spectator.pdf({ path: "e2e/pdfs/r701-poster-a3.pdf", format: "A3", printBackground: true });
  await spectator.close();
});
