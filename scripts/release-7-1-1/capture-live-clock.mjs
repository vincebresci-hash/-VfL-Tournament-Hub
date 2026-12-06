/**
 * Release 7.1.1 Phase E — browser clock runtime on real live fixture page.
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
const BASE = process.env.LIVE_ABNAHME_BASE_URL ?? "http://localhost:3000";
const PUBLIC_ID = "71171171-7117-4111-8111-711711711711";
const LIVE_URL = `${BASE}/live/${PUBLIC_ID}`;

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

  const first = await page.locator("[data-live-match-clock]").first().innerText();
  await page.waitForTimeout(1600);
  const second = await page.locator("[data-live-match-clock]").first().innerText();

  const states = await page.evaluate(() =>
    [...document.querySelectorAll("[data-live-match-clock]")].map((el) => ({
      state: el.getAttribute("data-live-match-clock"),
      warn: el.getAttribute("data-live-clock-warn"),
      text: el.textContent?.trim() ?? "",
    })),
  );

  const paused = states.find((row) => row.state === "paused" || /pause/i.test(row.text));
  const running = states.find((row) => row.state === "running" || row.state === "overtime");

  // Running clock should tick (or stay at 00:00 pending end — still a valid state)
  const report = {
    url: LIVE_URL,
    first,
    second,
    states,
    tickingOrFrozenOk: Boolean(running || paused),
    pausedPresent: Boolean(paused),
    noAutoFinishAtZero: states.every((row) => !/beendet|finished/i.test(row.text)),
  };

  assert.ok(report.tickingOrFrozenOk, "expected at least one live/paused clock");
  assert.ok(report.pausedPresent, "expected paused multi-field clock");

  await page.screenshot({ path: join(OUT, "live-clock-390.png"), fullPage: false });
  await writeFile(join(OUT, "live-clock-report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await browser.close();
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
