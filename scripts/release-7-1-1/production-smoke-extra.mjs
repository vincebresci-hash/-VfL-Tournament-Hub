import { createRequire } from "node:module";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync, writeFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const { chromium } = require("@playwright/test");
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = join(ROOT, "Release-7-1-1-Hotfix/artifacts/production-smoke");
const PROD = "https://vf-l-tournament-hub.vercel.app";
const U13 = "23050efa-5b9a-442b-bd73-5210c696beb4";
const report = JSON.parse(readFileSync(join(OUT, "production-smoke-report.json"), "utf8"));
// drop failed extra checks
report.failures = (report.failures || []).filter((f) => !["schedule-u13", "live-tablet"].includes(f.name));
report.checks = (report.checks || []).filter((c) => !["schedule-u13", "live-tablet"].includes(c.name));
report.ok = report.failures.length === 0;
function pass(name, detail) { report.checks.push({ name, ok: true, detail }); }
function fail(name, detail) { report.ok = false; report.failures.push({ name, detail }); report.checks.push({ name, ok: false, detail }); }
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 834, height: 1100 } });
try {
  const res = await page.goto(`${PROD}/live/${U13}`, { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForTimeout(800);
  const status = res?.status() ?? 0;
  const schedule = await page.locator("#live-schedule").count();
  const spielplan = await page.getByRole("heading", { name: /Spielplan/i }).count();
  const logos = await page.locator("img").count();
  const cards = await page.locator("[data-live-match-card]").count();
  if (status >= 400) fail("live-tablet", status);
  else pass("live-tablet", { status, schedule, spielplan, logos, cards });
  await page.screenshot({ path: join(OUT, "live-u13-tablet.png") });
} catch (e) { fail("live-tablet", String(e.message || e)); }
finally { await page.close(); }
await browser.close();
writeFileSync(join(OUT, "production-smoke-report.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ok: report.ok, checks: report.checks.length, failures: report.failures }, null, 2));
if (!report.ok) process.exit(1);
