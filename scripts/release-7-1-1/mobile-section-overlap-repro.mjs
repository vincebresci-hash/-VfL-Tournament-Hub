/**
 * DOM position checks: featured primary card must sit fully above the following
 * section heading (Weitere/Nächste Spiele) with gap >= parent grid row-gap - 1.
 * Scenarios: next-primary + multi-live. Widths 320/360/390/430 + tablet/desktop.
 * Light + Dark.
 *
 * Requires Next with LIVE_ABNAHME_FIXTURE=1.
 */
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("@playwright/test");
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = join(ROOT, "Release-7-1-1-Hotfix/artifacts/multi-field-layout");
mkdirSync(OUT, { recursive: true });

const BASE = process.env.MOBILE_OVERLAP_BASE || "http://127.0.0.1:3012";
const cases = [
  {
    id: "next-primary",
    path: "/live/71171171-7117-4111-8111-711711711712",
    expectHeading: "Weitere Spiele",
    expectSectionTitle: "Nächstes Spiel",
  },
  {
    id: "multi-live",
    path: "/live/71171171-7117-4111-8111-711711711711",
    expectHeading: "Nächste Spiele",
    expectSectionTitle: "Läuft gerade",
  },
];
const widths = [320, 360, 390, 430, 834, 1440];
const browser = await chromium.launch({ channel: "chrome", headless: true });
const report = { ok: true, failures: [], rows: [], shots: [] };

for (const scenario of cases) {
  for (const theme of ["light", "dark"]) {
    for (const w of widths) {
      const page = await browser.newPage({
        viewport: { width: w, height: w >= 834 ? 1100 : 900 },
        colorScheme: theme === "dark" ? "dark" : "light",
      });
      const url = BASE + scenario.path;
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 90_000 });
      await page.waitForTimeout(500);
      await page.locator('section[aria-label="Nächste Spiele"] h2').first().scrollIntoViewIfNeeded();
      await page.waitForTimeout(100);

      const geo = await page.evaluate(() => {
        const liveNow = document.querySelector("#live-now");
        const cards = [...(liveNow?.querySelectorAll("[data-live-match-card]") || [])];
        const card = cards[cards.length - 1];
        const nextSection = document.querySelector('section[aria-label="Nächste Spiele"]');
        const heading = nextSection?.querySelector("h2");
        const sectionTitle = liveNow?.querySelector("h2");
        const parent = liveNow?.parentElement;
        const cr = card?.getBoundingClientRect();
        const hr = heading?.getBoundingClientRect();
        const lr = liveNow?.getBoundingClientRect();
        const nr = nextSection?.getBoundingClientRect();
        const parentGapPx = parent
          ? parseFloat(getComputedStyle(parent).rowGap || getComputedStyle(parent).gap || "0")
          : 0;
        return {
          sectionTitle: sectionTitle?.textContent?.trim() || null,
          headingText: heading?.textContent?.trim() || null,
          cardCount: cards.length,
          cardBottom: cr ? Math.round(cr.bottom) : null,
          headingTop: hr ? Math.round(hr.top) : null,
          liveNowBottom: lr ? Math.round(lr.bottom) : null,
          nextSectionTop: nr ? Math.round(nr.top) : null,
          gapCardToHeading: cr && hr ? Math.round(hr.top - cr.bottom) : null,
          gapLiveToNext: lr && nr ? Math.round(nr.top - lr.bottom) : null,
          cardOverflowsSection: cr && lr ? cr.bottom > lr.bottom + 1 : null,
          overlapsHeading: cr && hr ? hr.top < cr.bottom - 1 : null,
          parentGapPx,
          cardHeight: cr ? Math.round(cr.height) : null,
        };
      });

      const label = `${scenario.id}-${theme}-w${w}`;
      const row = { label, ...geo };
      report.rows.push(row);

      const minGap = Math.max(12, Math.round((geo.parentGapPx || 20) - 1));
      const fail = (reason) => {
        report.ok = false;
        report.failures.push({ label, reason, geo });
      };
      if (geo.sectionTitle !== scenario.expectSectionTitle) fail("wrong-section-title");
      if (geo.headingText !== scenario.expectHeading) fail("wrong-heading");
      if (geo.overlapsHeading) fail("heading-overlaps-card");
      if (geo.cardOverflowsSection) fail("card-overflows-live-now");
      if (geo.gapCardToHeading == null || geo.gapCardToHeading < minGap) fail("gap-too-small");
      if (geo.gapLiveToNext == null || Math.abs(geo.gapLiveToNext - (geo.parentGapPx || 0)) > 2) {
        fail("section-gap-mismatch");
      }

      const transition = join(OUT, `section-gap-${label}.png`);
      const box = await page.evaluate(() => {
        const liveNow = document.querySelector("#live-now");
        const card = [...(liveNow?.querySelectorAll("[data-live-match-card]") || [])].at(-1);
        const heading = document.querySelector('section[aria-label="Nächste Spiele"] h2');
        card?.scrollIntoView({ block: "center" });
        const cr = card?.getBoundingClientRect();
        const hr = heading?.getBoundingClientRect();
        if (!cr || !hr) return null;
        const top = Math.max(0, Math.min(cr.top, hr.top) - 24);
        const bottom = Math.min(window.innerHeight, Math.max(cr.bottom, hr.bottom) + 48);
        return { x: 0, y: top, width: window.innerWidth, height: Math.max(40, bottom - top) };
      });
      if (box) {
        await page.screenshot({ path: transition, clip: box });
        report.shots.push(transition.replace(/\\/g, "/"));
      }
      await page.close();
    }
  }
}

writeFileSync(join(OUT, "section-gap-overlap-report.json"), JSON.stringify(report, null, 2));
await browser.close();
console.log(
  JSON.stringify(
    {
      ok: report.ok,
      rows: report.rows.length,
      failures: report.failures.length,
      sampleFailures: report.failures.slice(0, 5),
      report: join(OUT, "section-gap-overlap-report.json").replace(/\\/g, "/"),
    },
    null,
    2,
  ),
);
if (!report.ok) process.exit(1);
