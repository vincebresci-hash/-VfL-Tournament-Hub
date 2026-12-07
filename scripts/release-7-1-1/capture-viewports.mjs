/**
 * Capture public live surfaces + sponsor fixture across mandatory viewports.
 * Uses system Chrome. Preview SSO is blocked → prod for public surfaces,
 * local fixture for 7.1.1 main-sponsor DOM measurement.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import assert from "node:assert/strict";

const require = createRequire(import.meta.url);
const { chromium } = require("@playwright/test");

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = join(ROOT, "Release-7-1-1", "artifacts", "screens");
const PROD = "https://vf-l-tournament-hub.vercel.app";
const FIXTURE = "http://127.0.0.1:4177/live-header-sponsor.html";

const VIEWPORTS = [
  { name: "320", width: 320, height: 720 },
  { name: "360", width: 360, height: 740 },
  { name: "375", width: 375, height: 812 },
  { name: "390", width: 390, height: 844 },
  { name: "414", width: 414, height: 896 },
  { name: "430", width: 430, height: 932 },
  { name: "768", width: 768, height: 1024 },
  { name: "1024", width: 1024, height: 768 },
  { name: "1440", width: 1440, height: 900 },
  { name: "1920", width: 1920, height: 1080 },
  { name: "landscape-390", width: 844, height: 390 },
  { name: "landscape-768", width: 1024, height: 768 },
];

const PATHS = [
  { id: "index", path: "/" },
  { id: "live-index", path: "/live" },
  { id: "turniere", path: "/turniere" },
];

async function shot(page, name) {
  await page.screenshot({ path: join(OUT, `${name}.png`), fullPage: false });
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const report = { sponsor: null, pages: [], overflows: [] };

  // --- Sponsor fixture measurement at desktop + mobile ---
  for (const vp of [
    { name: "sponsor-desktop", width: 1440, height: 900 },
    { name: "sponsor-mobile-390", width: 390, height: 844 },
    { name: "sponsor-tablet-768", width: 768, height: 1024 },
  ]) {
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
    await page.goto(FIXTURE, { waitUntil: "networkidle", timeout: 30_000 });
    const measure = await page.evaluate(() => window.__SPONSOR_MEASURE__);
    await shot(page, vp.name);
    report.pages.push({ id: vp.name, measure });
    if (vp.name === "sponsor-desktop") {
      report.sponsor = measure;
      assert.ok(measure.passWidth, `sponsor width ${measure.card.w} not in 340–380`);
      assert.ok(measure.passHeight, `sponsor height ${measure.card.h} not in 110–130`);
    }
    // On mobile, card may shrink with viewport but stay full-width within max 380
    if (vp.width < 400) {
      assert.ok(measure.card.w <= 380, "mobile card not wider than 380");
      assert.ok(measure.card.w >= Math.min(vp.width - 48, 300), "mobile card still wide");
    }
    await page.close();
  }

  // --- Public prod surfaces (read-only) ---
  for (const route of PATHS) {
    for (const vp of VIEWPORTS) {
      const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
      const url = `${PROD}${route.path}`;
      try {
        await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45_000 });
        await page.waitForTimeout(600);
        const overflow = await page.evaluate(() => {
          const doc = document.documentElement;
          return {
            scrollWidth: doc.scrollWidth,
            clientWidth: doc.clientWidth,
            hasHorizontalOverflow: doc.scrollWidth > doc.clientWidth + 1,
          };
        });
        const name = `${route.id}-${vp.name}`;
        await shot(page, name);
        report.pages.push({ id: name, url, overflow });
        if (overflow.hasHorizontalOverflow) {
          report.overflows.push(name);
        }
      } catch (error) {
        report.pages.push({ id: `${route.id}-${vp.name}`, error: String(error) });
      }
      await page.close();
    }
  }

  // Try first live tournament detail if /live lists links
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.goto(`${PROD}/live`, { waitUntil: "domcontentloaded", timeout: 45_000 });
    const href = await page.locator('a[href*="/live/"]').first().getAttribute("href").catch(() => null);
    if (href) {
      await page.goto(new URL(href, PROD).toString(), { waitUntil: "domcontentloaded", timeout: 45_000 });
      await page.waitForTimeout(800);
      await shot(page, "live-detail-390");
      // Measure existing prod main sponsor if present (baseline; may be pre-7.1.1)
      const prodSponsor = await page.evaluate(() => {
        const el = document.querySelector('[data-sponsor-role="main"]');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { w: Math.round(r.width), h: Math.round(r.height), target: el.getAttribute("data-sponsor-target") };
      });
      report.prodLiveSponsor = prodSponsor;
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
      if (overflow) report.overflows.push("live-detail-390");
    }
    await page.close();
  }

  await writeFile(join(OUT, "viewport-report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await browser.close();
  console.log(JSON.stringify({
    sponsor: report.sponsor,
    overflowCount: report.overflows.length,
    overflows: report.overflows,
    pages: report.pages.length,
  }, null, 2));
  if (report.overflows.length > 0) {
    console.error("Horizontal overflow detected:", report.overflows.join(", "));
    process.exit(2);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
