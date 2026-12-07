/**
 * Release 7.1.1 P0 — real `/live/[publicId]` mobile overflow + sponsor abnahme.
 * Requires Next running with LIVE_ABNAHME_FIXTURE=1 on BASE_URL (default :3000).
 */
import { mkdir, writeFile, copyFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium, webkit } = require("@playwright/test");

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = join(ROOT, "Release-7-1-1", "artifacts", "screens");
// Prefer localhost over 127.0.0.1 — Next.js 16 may block client hydration on the IP host.
const BASE = process.env.LIVE_ABNAHME_BASE_URL ?? "http://localhost:3000";
const PUBLIC_ID = "71171171-7117-4111-8111-711711711711";
const LIVE_URL = `${BASE}/live/${PUBLIC_ID}`;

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

async function measurePage(page) {
  return page.evaluate(() => {
    const doc = document.documentElement;
    const vw = doc.clientWidth;
    const offenders = [];
    for (const el of document.querySelectorAll("body *")) {
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      if (r.right > vw + 1 || r.left < -1) {
        const tag = el.tagName.toLowerCase();
        const cls = typeof el.className === "string" ? el.className.slice(0, 80) : "";
        offenders.push({
          tag,
          cls,
          left: Math.round(r.left),
          right: Math.round(r.right),
          width: Math.round(r.width),
        });
        if (offenders.length >= 12) break;
      }
    }

    function box(sel) {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        w: Math.round(r.width),
        h: Math.round(r.height),
        left: Math.round(r.left),
        right: Math.round(r.right),
        top: Math.round(r.top),
        inView: r.left >= -1 && r.right <= vw + 1,
      };
    }

    const cards = [...document.querySelectorAll("[data-live-match-card]")].map((el) => {
      const r = el.getBoundingClientRect();
      return {
        kind: el.getAttribute("data-live-match-card"),
        w: Math.round(r.width),
        right: Math.round(r.right),
        inView: r.left >= -1 && r.right <= vw + 1,
      };
    });

    return {
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
      hasHorizontalOverflow: doc.scrollWidth > doc.clientWidth + 1,
      sponsor: box('[data-sponsor-role="main"]'),
      progress: box('[data-live-progress="true"]'),
      clock: box("[data-live-match-clock]"),
      nav: box('nav[aria-label="Live-Bereiche"]'),
      cards,
      offenders,
    };
  });
}

async function runEngine(engineName, launcher) {
  const report = { engine: engineName, pages: [], overflows: [], blocked: false };
  let browser;
  try {
    browser = await launcher.launch({
      ...(engineName === "chromium" ? { channel: "chrome" } : {}),
      headless: true,
    });
  } catch (error) {
    try {
      browser = await launcher.launch({ headless: true });
    } catch (inner) {
      report.blocked = true;
      report.error = String(inner?.message ?? inner);
      return report;
    }
  }

  for (const vp of VIEWPORTS) {
    const page = await browser.newPage({
      viewport: { width: vp.width, height: vp.height },
    });
    const entry = { id: `live-detail-${vp.name}`, url: LIVE_URL };
    try {
      const response = await page.goto(LIVE_URL, {
        waitUntil: "domcontentloaded",
        timeout: 60_000,
      });
      entry.status = response?.status() ?? null;
      await page.waitForSelector("[data-live-match-card]", { timeout: 20_000 });
      await page.waitForTimeout(400);
      const measure = await measurePage(page);
      entry.measure = measure;
      const shotName = `live-detail-${engineName}-${vp.name}`;
      await page.screenshot({ path: join(OUT, `${shotName}.png`), fullPage: false });
      entry.screenshot = `${shotName}.png`;
      if (measure.hasHorizontalOverflow || measure.cards.some((c) => !c.inView)) {
        report.overflows.push(entry.id);
      }
      if (vp.width === 390 && measure.sponsor) {
        entry.sponsorOk =
          measure.sponsor.w <= 380 &&
          measure.sponsor.inView &&
          measure.sponsor.w >= Math.min(vp.width - 48, 280);
      }
      if (vp.width === 1440 && measure.sponsor) {
        entry.sponsorDesktop = measure.sponsor;
        entry.sponsorDesktopPass =
          measure.sponsor.w >= 340 &&
          measure.sponsor.w <= 380 &&
          measure.sponsor.h >= 110 &&
          measure.sponsor.h <= 130;
        if (!entry.sponsorDesktopPass) {
          report.sponsorFailures = report.sponsorFailures ?? [];
          report.sponsorFailures.push(entry.id);
        }
      }
    } catch (error) {
      entry.error = String(error);
      report.overflows.push(entry.id);
    }
    report.pages.push(entry);
    await page.close();
  }

  await browser.close();
  return report;
}

async function main() {
  await mkdir(OUT, { recursive: true });

  // Copy owner ground-truth screenshots into artifacts for before/after docs
  const assets = join(
    process.env.USERPROFILE ?? "",
    ".cursor",
    "projects",
    "c-Users-vince-OneDrive-Desktop-VFL-Tournament-Hub-vfl-release-6-2-2-token-hotfix",
    "assets",
  );
  for (const name of [
    "ChatGPT-Bild_6._Dez._2026__23_44_28-a819f386-4680-47f6-9d0d-c51eb214f198.webp",
    "ChatGPT-Bild_6._Dez._2026__23_44_35-3adbd58a-655f-4edf-974c-99305291c07f.webp",
  ]) {
    try {
      await copyFile(join(assets, name), join(OUT, `owner-before-${name}`));
    } catch {
      /* optional */
    }
  }

  const chromiumReport = await runEngine("chromium", chromium);

  // Android Chrome emulation (Owner ground truth device class)
  const androidReport = {
    engine: "chromium-android",
    pages: [],
    overflows: [],
    blocked: false,
  };
  try {
    const browser = await chromium.launch({ channel: "chrome", headless: true }).catch(() =>
      chromium.launch({ headless: true }),
    );
    for (const deviceName of ["Pixel 5", "Pixel 7", "Galaxy S8"]) {
      const device = require("@playwright/test").devices[deviceName];
      if (!device) continue;
      const context = await browser.newContext({
        ...device,
        locale: "de-DE",
      });
      const page = await context.newPage();
      const entry = { id: `android-${deviceName.replace(/\s+/g, "-").toLowerCase()}`, device: deviceName };
      try {
        await page.goto(LIVE_URL, { waitUntil: "domcontentloaded", timeout: 60_000 });
        await page.waitForSelector("[data-live-match-card]", { timeout: 20_000 });
        await page.waitForTimeout(400);
        const measure = await measurePage(page);
        entry.measure = measure;
        const shot = `live-detail-android-${deviceName.replace(/\s+/g, "-").toLowerCase()}`;
        await page.screenshot({ path: join(OUT, `${shot}.png`), fullPage: false });
        entry.screenshot = `${shot}.png`;
        if (measure.hasHorizontalOverflow || measure.cards.some((c) => !c.inView)) {
          androidReport.overflows.push(entry.id);
        }
      } catch (error) {
        entry.error = String(error);
        androidReport.overflows.push(entry.id);
      }
      androidReport.pages.push(entry);
      await context.close();
    }
    await browser.close();
  } catch (error) {
    androidReport.blocked = true;
    androidReport.error = String(error?.message ?? error);
  }

  let webkitReport;
  try {
    webkitReport = await runEngine("webkit", webkit);
  } catch (error) {
    webkitReport = { engine: "webkit", blocked: true, error: String(error), pages: [], overflows: [] };
  }

  const summary = {
    liveUrl: LIVE_URL,
    chromium: {
      overflowCount: chromiumReport.overflows.length,
      overflows: chromiumReport.overflows,
      pages: chromiumReport.pages.length,
      blocked: chromiumReport.blocked,
      sponsorFailures: chromiumReport.sponsorFailures ?? [],
    },
    android: {
      overflowCount: androidReport.overflows.length,
      overflows: androidReport.overflows,
      pages: androidReport.pages.length,
      blocked: androidReport.blocked,
      error: androidReport.error ?? null,
    },
    webkit: {
      overflowCount: webkitReport.overflows.length,
      overflows: webkitReport.overflows,
      pages: webkitReport.pages.length,
      blocked: webkitReport.blocked,
      error: webkitReport.error ?? null,
      sponsorFailures: webkitReport.sponsorFailures ?? [],
    },
  };

  await writeFile(
    join(OUT, "live-mobile-overflow-report.json"),
    `${JSON.stringify({ summary, chromiumReport, androidReport, webkitReport }, null, 2)}\n`,
  );
  console.log(JSON.stringify(summary, null, 2));

  if (chromiumReport.blocked) {
    console.error("Chromium BLOCKED");
    process.exit(1);
  }
  if (chromiumReport.overflows.length > 0) {
    console.error("Chromium horizontal overflow:", chromiumReport.overflows.join(", "));
    process.exit(2);
  }
  if (androidReport.overflows.length > 0) {
    console.error("Android Chrome overflow:", androidReport.overflows.join(", "));
    process.exit(5);
  }
  if ((chromiumReport.sponsorFailures ?? []).length > 0) {
    console.error("Chromium sponsor size fail:", chromiumReport.sponsorFailures.join(", "));
    process.exit(4);
  }
  if (webkitReport.blocked) {
    console.warn("WebKit BLOCKED — do not treat as Chromium PASS substitute");
  } else if (webkitReport.overflows.length > 0) {
    console.error("WebKit horizontal overflow:", webkitReport.overflows.join(", "));
    process.exit(3);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
