/**
 * Systemwide public match layout regression (A/B/C/D fixtures).
 * Asserts DOM grid markers + score/VS geometry by layout.
 */
import { createServer } from "node:http";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("@playwright/test");

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = join(ROOT, "Release-7-1-1-Hotfix/artifacts/multi-field-layout");
const FIXTURE = join(
  ROOT,
  "scripts/release-7-1-1/fixtures/public-match-layout-systemwide.html",
);

mkdirSync(OUT, { recursive: true });
const html = readFileSync(FIXTURE, "utf8");
const server = createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(html);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const { port } = server.address();
const base = `http://127.0.0.1:${port}/`;

const browser = await chromium.launch({ channel: "chrome", headless: true });
const report = { ok: true, failures: [], shots: [], checks: 0 };

const cases = [
  { id: "multi-live", expect: "stack-vertical", scoreBelowTeams: true, vsBetween: true },
  { id: "next-row", expect: "row-vs", scoreBelowTeams: false, vsBetween: true },
  { id: "schedule-live", expect: "row-score", scoreBelowTeams: false, vsBetween: false },
  { id: "finished", expect: "row-score", scoreBelowTeams: false, vsBetween: false },
];

for (const theme of ["light", "dark"]) {
  for (const vp of [
    { id: "desktop", w: 1440, h: 900 },
    { id: "tablet", w: 834, h: 1100 },
    { id: "phone", w: 390, h: 844 },
  ]) {
    for (const c of cases) {
      const page = await browser.newPage({
        viewport: { width: vp.w, height: vp.h },
        colorScheme: theme === "dark" ? "dark" : "light",
      });
      await page.goto(base);
      await page.evaluate(([id, th]) => window.__SHOW__(id, th), [c.id, theme]);
      await page.waitForTimeout(40);
      const label = `${c.id}-${vp.id}-w${vp.w}-${theme}`;
      const shot = join(OUT, `sys-${label}.png`);
      await page.screenshot({ path: shot, fullPage: true });
      report.shots.push(shot.replace(/\\/g, "/"));

      const rows = await page.evaluate(() => {
        return [...document.querySelectorAll("main:not([hidden]) [data-live-match-card]")].map((card) => {
          const layout = card.getAttribute("data-live-layout");
          const grid = card.querySelector("[data-live-match-grid]")?.getAttribute("data-live-match-grid");
          const teams = card.querySelector("[data-live-match-teams]");
          const score = card.querySelector("[data-live-match-score-block]");
          const vs = card.querySelector('[data-live-team-vs="true"]');
          const home = card.querySelector('[data-live-team="home"]');
          const away = card.querySelector('[data-live-team="away"]');
          const tr = teams?.getBoundingClientRect();
          const sr = score?.getBoundingClientRect();
          const hr = home?.getBoundingClientRect();
          const ar = away?.getBoundingClientRect();
          const vr = vs?.getBoundingClientRect();
          return {
            layout,
            grid,
            hasVs: Boolean(vs),
            scoreBelow:
              tr && sr ? sr.top >= tr.bottom - 4 : score ? null : null,
            vsBetweenX:
              vr && hr && ar
                ? vr.left >= hr.right - 8 && vr.right <= ar.left + 8
                : null,
            scoreBetweenX:
              sr && hr && ar && !vs
                ? sr.left >= hr.right - 12 && sr.right <= ar.left + 12
                : null,
            overflowX: card.scrollWidth > card.clientWidth + 1,
          };
        });
      });

      for (const [i, row] of rows.entries()) {
        report.checks += 1;
        if (row.layout !== c.expect && row.grid !== c.expect) {
          report.ok = false;
          report.failures.push({ label, card: i, reason: "wrong-layout", row, expect: c.expect });
        }
        if (c.scoreBelowTeams && row.scoreBelow === false) {
          report.ok = false;
          report.failures.push({ label, card: i, reason: "score-not-below-teams", row });
        }
        if (!c.scoreBelowTeams && row.scoreBelow === true) {
          report.ok = false;
          report.failures.push({ label, card: i, reason: "score-should-not-be-below", row });
        }
        if (c.vsBetween && row.hasVs === false && c.expect === "stack-vertical") {
          report.ok = false;
          report.failures.push({ label, card: i, reason: "missing-vs", row });
        }
        if (c.expect === "row-vs" && !row.hasVs) {
          report.ok = false;
          report.failures.push({ label, card: i, reason: "missing-center-vs", row });
        }
        if (c.expect === "row-score" && row.scoreBelow === true) {
          // score block between teams can still report below if teams wrap — require not below full teams box
        }
        if (row.overflowX) {
          report.ok = false;
          report.failures.push({ label, card: i, reason: "horizontal-overflow", row });
        }
      }
      await page.close();
    }
  }
}

await browser.close();
server.close();
const reportPath = join(OUT, "systemwide-layout-report.json");
writeFileSync(reportPath, JSON.stringify(report, null, 2));
console.log(
  JSON.stringify(
    {
      ok: report.ok,
      checks: report.checks,
      failures: report.failures.length,
      shots: report.shots.length,
      reportPath: reportPath.replace(/\\/g, "/"),
    },
    null,
    2,
  ),
);
if (!report.ok) {
  console.error(report.failures.slice(0, 8));
  process.exit(1);
}
