/**
 * Multi-field Helper + Public Live layout regression (fixture-only).
 * Checks overflow / overlapping logos+names / horizontal scroll at Owner widths.
 * Light + Dark. Long team + sponsor field name fixtures.
 * Does NOT start/reset productive matches.
 */
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("@playwright/test");

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const FIXTURE = join(
  ROOT,
  "scripts/release-7-1-1/fixtures/multi-field-layout.html",
);
const OUT = join(
  ROOT,
  "Release-7-1-1-Hotfix/artifacts/multi-field-layout",
);

const WIDTHS = [320, 390, 768, 1024, 1440, 1920, 2560, 3440];
const THEMES = ["light", "dark"];
const VIEWS = [
  { id: "helper-2", shotPrefix: "helper-2" },
  { id: "helper-3", shotPrefix: "helper-3" },
  { id: "live-2", shotPrefix: "live-2" },
  { id: "live-3", shotPrefix: "live-3" },
];

function startStaticServer(html) {
  return new Promise((resolve) => {
    const server = createServer((req, res) => {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(html);
    });
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, url: `http://127.0.0.1:${port}/` });
    });
  });
}

async function measure(page) {
  return page.evaluate(() => {
    const doc = document.documentElement;
    const main = document.querySelector("main:not([hidden])");
    const names = [...document.querySelectorAll("main:not([hidden]) .team-name, main:not([hidden]) .field-name")];
    const logos = [...document.querySelectorAll("main:not([hidden]) .logo")];
    const overlaps = [];
    for (let i = 0; i < logos.length; i++) {
      const logo = logos[i].getBoundingClientRect();
      const name = logos[i].parentElement?.querySelector(".team-name, .field-name");
      if (!name) continue;
      const nr = name.getBoundingClientRect();
      const overlapX = Math.max(0, Math.min(logo.right, nr.right) - Math.max(logo.left, nr.left));
      const overlapY = Math.max(0, Math.min(logo.bottom, nr.bottom) - Math.max(logo.top, nr.top));
      if (overlapX > 1 && overlapY > 1) {
        overlaps.push({
          text: name.textContent?.slice(0, 40) ?? "",
          overlapX,
          overlapY,
        });
      }
    }
    const softHyphen = names.some((el) => (el.textContent ?? "").includes("\u00ad"));
    const midWordBreakSuspicious = names.some((el) => {
      const style = getComputedStyle(el);
      return style.hyphens === "auto" || style.hyphens === "manual";
    });
    return {
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
      hasHorizontalOverflow: doc.scrollWidth > doc.clientWidth + 1,
      mainWidth: main?.getBoundingClientRect().width ?? 0,
      overlaps,
      softHyphen,
      midWordBreakSuspicious,
      equalLive:
        document.querySelectorAll('main:not([hidden]) [data-live-equal-grid="true"] .live-card')
          .length || 0,
      teamsAboveScore: Boolean(
        document.querySelector(
          'main:not([hidden]) [data-live-match-grid="stack-vertical"], main:not([hidden]) [data-live-match-grid="teams-above-score"]',
        ),
      ),
      stackedOverview: Boolean(
        document.querySelector('main:not([hidden]) [data-helper-board-layout="overview-stack"]'),
      ),
    };
  });
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const html = await readFile(FIXTURE, "utf8");
  const { server, url } = await startStaticServer(html);
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const report = { ok: true, failures: [], shots: [], checks: 0 };

  try {
    for (const theme of THEMES) {
      for (const width of WIDTHS) {
        for (const view of VIEWS) {
          const page = await browser.newPage({
            viewport: { width, height: Math.max(900, Math.round(width * 0.6)) },
          });
          await page.goto(url, { waitUntil: "domcontentloaded" });
          await page.evaluate(
            ({ id, theme: t }) => window.__MF_SHOW__(id, t),
            { id: view.id, theme },
          );
          await page.waitForTimeout(80);
          const m = await measure(page);
          report.checks += 1;
          const label = `${view.id}-${theme}-${width}`;
          if (m.hasHorizontalOverflow) {
            report.ok = false;
            report.failures.push({ label, reason: "horizontal-overflow", ...m });
          }
          if (m.overlaps.length > 0) {
            report.ok = false;
            report.failures.push({ label, reason: "logo-text-overlap", overlaps: m.overlaps });
          }
          if (m.softHyphen || m.midWordBreakSuspicious) {
            report.ok = false;
            report.failures.push({ label, reason: "hyphenation", m });
          }
          if (view.id.startsWith("helper") && !m.stackedOverview) {
            report.ok = false;
            report.failures.push({ label, reason: "overview-not-stacked" });
          }
          if (view.id.startsWith("live") && m.equalLive < 2) {
            report.ok = false;
            report.failures.push({ label, reason: "equal-live-missing", equalLive: m.equalLive });
          }
          if (view.id.startsWith("live") && !m.teamsAboveScore) {
            report.ok = false;
            report.failures.push({ label, reason: "teams-above-score-missing" });
          }

          // Owner before/after style shots: 2+3 field at desktop + ultrawide, light.
          if (
            theme === "light" &&
            (width === 1440 || width === 1920 || width === 3440) &&
            (view.id === "helper-2" || view.id === "helper-3" || view.id === "live-2" || view.id === "live-3")
          ) {
            const shotName = `after-${view.shotPrefix}-w${width}-light.png`;
            const path = join(OUT, shotName);
            await page.screenshot({ path, fullPage: true });
            report.shots.push(shotName);
          }
          // Phone + tablet samples
          if (theme === "dark" && (width === 390 || width === 768) && view.id === "helper-3") {
            const shotName = `after-${view.shotPrefix}-w${width}-dark.png`;
            const path = join(OUT, shotName);
            await page.screenshot({ path, fullPage: true });
            report.shots.push(shotName);
          }

          await page.close();
        }
      }
    }
  } finally {
    await browser.close();
    server.close();
  }

  const reportPath = join(OUT, "layout-regression-report.json");
  await writeFile(reportPath, JSON.stringify(report, null, 2));
  assert.equal(report.failures.length, 0, `layout failures: ${JSON.stringify(report.failures, null, 2)}`);
  console.log(
    JSON.stringify(
      {
        ok: true,
        checks: report.checks,
        shots: report.shots.length,
        reportPath: reportPath.replace(/\\/g, "/"),
        outDir: OUT.replace(/\\/g, "/"),
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
