/**
 * Geometry regression: score/timer must sit BELOW teams, never beside them.
 * Uses U13 long-name fixture + container widths for 2-/3-card equal grids.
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
const FIXTURE = join(ROOT, "scripts/release-7-1-1/fixtures/u13-public-live-long-names.html");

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

async function measure(page) {
  return page.evaluate(() => {
    const cards = [...document.querySelectorAll("[data-live-match-card]")];
    return cards.map((card) => {
      const teams = card.querySelector("[data-live-match-teams]");
      const score = card.querySelector("[data-live-match-score-block]");
      const grid = card.getAttribute("data-live-match-grid");
      const tr = teams?.getBoundingClientRect();
      const sr = score?.getBoundingClientRect();
      const home = card.querySelector('[data-live-team="home"]')?.getBoundingClientRect();
      const away = card.querySelector('[data-live-team="away"]')?.getBoundingClientRect();
      return {
        grid: card.querySelector("[data-live-match-grid]")?.getAttribute("data-live-match-grid"),
        layout: card.getAttribute("data-live-layout"),
        hasVs: Boolean(card.querySelector('[data-live-team-vs="true"]')),
        cardW: Math.round(card.getBoundingClientRect().width),
        teamsBottom: tr ? Math.round(tr.bottom) : null,
        scoreTop: sr ? Math.round(sr.top) : null,
        scoreLeft: sr ? Math.round(sr.left) : null,
        homeRight: home ? Math.round(home.right) : null,
        awayLeft: away ? Math.round(away.left) : null,
        scoreBesideTeams:
          tr && sr
            ? sr.top < tr.bottom - 8 &&
              sr.left > (home?.left ?? 0) &&
              sr.right < (away?.right ?? Infinity)
            : null,
      };
    });
  });
}

const viewports = [
  { id: "desktop", width: 1440, height: 900 },
  { id: "ultrawide", width: 1920, height: 900 },
  { id: "tablet", width: 834, height: 1100 },
  { id: "phone", width: 390, height: 844 },
];
const themes = ["light", "dark"];
const layouts = ["live-2", "live-3"];

for (const theme of themes) {
  for (const layout of layouts) {
    for (const vp of viewports) {
      const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
      await page.goto(base);
      await page.evaluate(
        ([lid, th]) => window.__U13_SHOW__(lid, th),
        [layout, theme],
      );
      await page.waitForTimeout(80);
      const label = `${layout}-${vp.id}-w${vp.width}-${theme}`;
      const shot = join(OUT, `proof-u13-${label}.png`);
      await page.screenshot({ path: shot, fullPage: true });
      report.shots.push(shot.replace(/\\/g, "/"));

      const rows = await measure(page);
      for (const [i, row] of rows.entries()) {
        report.checks += 1;
        if (row.grid !== "stack-vertical" && row.layout !== "stack-vertical") {
          report.ok = false;
          report.failures.push({ label, card: i, reason: "missing-stack-vertical", row });
        }
        if (row.scoreBesideTeams) {
          report.ok = false;
          report.failures.push({ label, card: i, reason: "score-beside-teams", row });
        }
        if (row.teamsBottom != null && row.scoreTop != null && row.scoreTop < row.teamsBottom - 4) {
          report.ok = false;
          report.failures.push({ label, card: i, reason: "score-overlaps-or-above-teams", row });
        }
        if (!row.hasVs) {
          report.ok = false;
          report.failures.push({ label, card: i, reason: "missing-team-vs", row });
        }
      }
      await page.close();
    }
  }
}

await browser.close();
server.close();

const reportPath = join(OUT, "u13-geometry-report.json");
writeFileSync(reportPath, JSON.stringify(report, null, 2));
console.log(
  JSON.stringify(
    {
      ok: report.ok,
      checks: report.checks,
      failures: report.failures.length,
      reportPath: reportPath.replace(/\\/g, "/"),
      shots: report.shots.length,
    },
    null,
    2,
  ),
);
if (!report.ok) process.exit(1);
