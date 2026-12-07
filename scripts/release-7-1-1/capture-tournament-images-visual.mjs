/**
 * Visual acceptance: sponsor-cup tournament images on /turniere + detail heroes.
 * Usage: BASE_URL=https://… node scripts/release-7-1-1/capture-tournament-images-visual.mjs
 * Optional: PREVIEW_URL for parallel static asset checks (defaults to branch preview).
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("@playwright/test");

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT_DIR = join(ROOT, "Release-7-1-1-Hotfix", "artifacts", "tournament-images", "screens");
const JSON_OUT = join(
  ROOT,
  "Release-7-1-1-Hotfix",
  "artifacts",
  "tournament-images",
  "visual-check.json",
);

const PREVIEW_FALLBACK =
  "https://vf-l-tournament-hub-git-fix-release-3ca0e1-briefscan-s-projects.vercel.app";
const BASE_URL = (process.env.BASE_URL || PREVIEW_FALLBACK).replace(/\/$/, "");
const PREVIEW_URL = (process.env.PREVIEW_URL || PREVIEW_FALLBACK).replace(/\/$/, "");

const SPONSOR_WEBPS = [
  "kuechen-schuler-cup-u7.webp",
  "elektro-service-schulz-cup-u8.webp",
  "attinger-cup-u9.webp",
];

const SHOTS = [
  {
    file: "desktop-overview.png",
    path: "/turniere",
    viewport: { width: 1440, height: 900 },
    fullPage: true,
    overviewText: ["Küchen", "Schulz", "Attinger"],
  },
  {
    file: "mobile-overview.png",
    path: "/turniere",
    viewport: { width: 390, height: 844 },
    fullPage: true,
    overviewText: ["Küchen", "Schulz", "Attinger"],
  },
  {
    file: "u7-kuechen-detail.png",
    path: "/turniere/u7-kuechen-schuler-cup-vormittags",
    viewport: { width: 1440, height: 900 },
    expectedImg: /kuechen-schuler-cup-u7\.webp/i,
  },
  {
    file: "u8-schulz-detail.png",
    path: "/turniere/u8-elektro-service-schulz-cup-vormittags",
    viewport: { width: 1440, height: 900 },
    expectedImg: /elektro-service-schulz-cup-u8\.webp/i,
  },
  {
    file: "u9-attinger-detail.png",
    path: "/turniere/u9-attinger-cup-vormittags",
    viewport: { width: 1440, height: 900 },
    expectedImg: /attinger-cup-u9\.webp/i,
  },
  {
    file: "regression-ksk-u15.png",
    path: "/turniere/u15-kreissparkassen-next-generation-cup",
    viewport: { width: 1440, height: 900 },
    expectedImg: /ksk-u15/i,
  },
  {
    file: "regression-sommercup.png",
    path: "/turniere/u9-sommerspieltag-2027",
    viewport: { width: 1440, height: 900 },
    expectedImg: /sommercup/i,
  },
];

async function checkWebp(host, file) {
  const url = `${host}/${file}`;
  try {
    const res = await fetch(url, { method: "GET", redirect: "follow" });
    const contentType = res.headers.get("content-type") || "";
    const buf = Buffer.from(await res.arrayBuffer());
    const isWebp =
      res.ok &&
      (contentType.includes("image/webp") ||
        (buf.length >= 12 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.includes(Buffer.from("WEBP"))));
    return {
      url,
      status: res.status,
      contentType,
      byteLength: buf.length,
      isWebp,
    };
  } catch (error) {
    return { url, status: 0, error: String(error), isWebp: false };
  }
}

function assessUncropped(imageInfo) {
  if (!imageInfo) return { verdict: "unknown", reason: "no hero image matched" };
  const { objectFit, naturalWidth, naturalHeight, clientWidth, clientHeight, complete } = imageInfo;
  if (!complete || !naturalWidth || !naturalHeight) {
    return { verdict: "unknown", reason: "image not loaded", ...imageInfo };
  }
  const naturalAR = naturalWidth / naturalHeight;
  const clientAR = clientWidth / clientHeight;
  const arDelta = Math.abs(naturalAR - clientAR);
  if (objectFit === "contain") {
    return { verdict: "likely_uncropped", reason: "object-fit contain", ...imageInfo };
  }
  if (objectFit === "cover" && arDelta < 0.06) {
    return { verdict: "likely_uncropped", reason: "cover with matching aspect ratio", ...imageInfo };
  }
  if (objectFit === "cover") {
    return {
      verdict: "may_crop",
      reason: `cover with aspect delta ${arDelta.toFixed(3)}`,
      ...imageInfo,
    };
  }
  return { verdict: "unknown", reason: `object-fit ${objectFit}`, ...imageInfo };
}

async function readHeroImage(page, expectedPattern) {
  return page.evaluate((patternSource) => {
    const pattern = patternSource ? new RegExp(patternSource, "i") : null;
    const imgs = [...document.querySelectorAll("img[src]")];
    const candidates = imgs
      .map((img) => {
        const src = img.currentSrc || img.getAttribute("src") || "";
        const rect = img.getBoundingClientRect();
        const style = window.getComputedStyle(img);
        return {
          src,
          objectFit: style.objectFit,
          objectPosition: style.objectPosition,
          naturalWidth: img.naturalWidth,
          naturalHeight: img.naturalHeight,
          clientWidth: Math.round(rect.width),
          clientHeight: Math.round(rect.height),
          complete: img.complete,
          area: rect.width * rect.height,
        };
      })
      .filter((c) => c.area > 4000);
    const matched = pattern
      ? candidates.filter((c) => pattern.test(c.src))
      : candidates;
    const pick = (matched.length ? matched : candidates).sort((a, b) => b.area - a.area)[0];
    return pick || null;
  }, expectedPattern?.source ?? null);
}

async function pageOverviewHits(page, needles) {
  if (!needles?.length) return {};
  const body = await page.locator("body").innerText();
  return Object.fromEntries(needles.map((n) => [n, body.includes(n)]));
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });

  const previewWebpChecks = [];
  for (const file of SPONSOR_WEBPS) {
    previewWebpChecks.push({ host: "preview", ...(await checkWebp(PREVIEW_URL, file)) });
    if (BASE_URL !== PREVIEW_URL) {
      previewWebpChecks.push({ host: "capture", ...(await checkWebp(BASE_URL, file)) });
    }
  }

  const report = {
    capturedAt: new Date().toISOString(),
    captureBaseUrl: BASE_URL,
    previewUrl: PREVIEW_URL,
    previewWebpNote:
      "isWebp requires image/webp or RIFF/WEBP bytes; HTML 200 responses count as not deployed.",
    previewWebpChecks,
    screenshots: [],
    blockers: [],
  };

  const launchOptions = { headless: true };
  try {
    report.browserChannel = "chrome";
    var browser = await chromium.launch({ channel: "chrome", ...launchOptions });
  } catch {
    report.browserChannel = "chromium";
    browser = await chromium.launch(launchOptions);
  }

  try {
    for (const shot of SHOTS) {
      const page = await browser.newPage({ viewport: shot.viewport });
      const url = `${BASE_URL}${shot.path}`;
      const entry = { file: shot.file, url, viewport: shot.viewport };
      try {
        const res = await page.goto(url, { waitUntil: "networkidle", timeout: 120_000 });
        entry.httpStatus = res?.status() ?? null;
        if (shot.path === "/turniere") {
          await page
            .waitForSelector('a[href*="kuechen-schuler-cup"], img[src*="kuechen-schuler"]', {
              timeout: 60_000,
            })
            .catch(() => {});
        }
        await page.waitForTimeout(800);
        if (shot.overviewText) {
          entry.overviewTextVisible = await pageOverviewHits(page, shot.overviewText);
          const html = await page.content();
          entry.overviewLabelsInHtml = Object.fromEntries(
            shot.overviewText.map((n) => [n, html.includes(n)]),
          );
        }
        const hero = await readHeroImage(page, shot.expectedImg);
        entry.heroImage = hero;
        entry.sponsorLogo = assessUncropped(hero);
        if (shot.expectedImg && hero && !shot.expectedImg.test(hero.src)) {
          entry.warning = "hero src did not match expected pattern";
        }
        await page.screenshot({
          path: join(OUT_DIR, shot.file),
          fullPage: Boolean(shot.fullPage),
        });
        entry.screenshotPath = join(OUT_DIR, shot.file);
      } catch (error) {
        entry.error = String(error);
        report.blockers.push(`${shot.file}: ${error}`);
      }
      report.screenshots.push(entry);
      await page.close();
    }
  } finally {
    await browser.close();
  }

  if (!previewWebpChecks.some((c) => c.host === "preview" && c.isWebp)) {
    report.blockers.push(
      "Preview host does not serve sponsor .webp assets as images (HTML shell or 404).",
    );
  }

  await writeFile(JSON_OUT, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify({ captureBaseUrl: BASE_URL, json: JSON_OUT, outDir: OUT_DIR }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});