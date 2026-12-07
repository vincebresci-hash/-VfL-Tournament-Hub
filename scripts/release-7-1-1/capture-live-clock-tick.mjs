import { mkdir, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("@playwright/test");

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = join(ROOT, "Release-7-1-1", "artifacts", "screens");
const BASE = process.env.LIVE_ABNAHME_BASE_URL ?? "http://localhost:3000";
const LIVE_URL = `${BASE}/live/71171171-7117-4111-8111-711711711711`;

async function main() {
  await mkdir(OUT, { recursive: true });
  let browser;
  try {
    browser = await chromium.launch({ channel: "chrome", headless: true });
  } catch {
    browser = await chromium.launch({ headless: true });
  }
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(LIVE_URL, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.waitForSelector("[data-live-match-clock]", { timeout: 20_000 });

  const running = page.locator('[data-live-match-clock="running"]').first();
  const paused = page.locator('[data-live-match-clock="paused"]').first();
  const a = await running.innerText();
  const pausedA = await paused.innerText();
  await page.waitForTimeout(2200);
  const b = await running.innerText();
  const pausedB = await paused.innerText();

  const report = {
    runningBefore: a,
    runningAfter: b,
    runningTicked: a !== b,
    pausedBefore: pausedA,
    pausedAfter: pausedB,
    pausedFrozen: pausedA === pausedB,
  };
  await writeFile(join(OUT, "live-clock-tick-report.json"), `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
  if (!report.pausedFrozen) process.exit(2);
  if (!report.runningTicked) process.exit(3);
  await browser.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
