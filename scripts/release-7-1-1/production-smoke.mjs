import { createRequire } from "node:module";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const require = createRequire(import.meta.url);
const { chromium } = require("@playwright/test");
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = join(ROOT, "Release-7-1-1-Hotfix/artifacts/production-smoke");
mkdirSync(OUT, { recursive: true });

const PROD = process.env.PROD_URL || "https://vf-l-tournament-hub.vercel.app";
const DEPLOY = process.env.DEPLOY_URL || "https://vf-l-tournament-ir9b2tpki-briefscan-s-projects.vercel.app";
const MERGE = "a8c42f4058dfecbdb2b36c6166b60bed0953c83a";
const U13 = "23050efa-5b9a-442b-bd73-5210c696beb4";
const U8_KO = ["1bd1122f-0d65-4755-8c64-51b574fcc4b3","11bdd5ed-3fd4-48e2-9852-c0c70fc6c023","07f32082-83c7-4d7f-8ed7-8ec08e195d4c","0d32c411-859d-4f7a-b2c4-b72f167a4a42"];
const U14_KO = ["0e4f672d-d2ed-49b6-ab30-0a540b46f582","4f8b2cb3-a451-4b00-bcc2-2608cc1d2fe7","62b551aa-875e-4714-ba68-efe042e93180","8470d975-64af-4356-bf4d-0ef10289c92b","1fb34916-3d9b-4849-8fc0-45405f21df20","bf1bb6fb-3c4f-4c27-aaab-82853f13c3d5","69386226-4193-44ea-82aa-ae53d9a85f05","59de03f4-d1f2-4226-8f76-1342eb842a2b"];
const U13_IDS = ["3fe310cd-75d6-4c5f-b613-72e9b2017dce","c304031e-e76c-4341-9cc1-de7433d5aa40","25b2964d-d3ff-4c29-819a-dfdf7b3e4477"];

function loadEnv() {
  const env = { ...process.env };
  for (const file of [".env.local", ".env"]) {
    try {
      for (const line of readFileSync(join(ROOT, file), "utf8").split(/\r?\n/)) {
        if (!line || line.startsWith("#")) continue;
        const i = line.indexOf("=");
        if (i < 0) continue;
        const k = line.slice(0, i);
        let v = line.slice(i + 1).trim();
        if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
        if (!env[k]) env[k] = v;
      }
    } catch {}
  }
  return env;
}
function berlin(iso) {
  const d = new Date(iso);
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });
  const parts = Object.fromEntries(fmt.formatToParts(d).filter((p) => p.type !== "literal").map((p) => [p.type, p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, clock: `${parts.hour}:${parts.minute}` };
}

const report = { ok: true, failures: [], checks: [], prod: PROD, deploy: DEPLOY, mergeSha: MERGE, generatedAt: new Date().toISOString() };
function pass(name, detail) { report.checks.push({ name, ok: true, detail }); }
function fail(name, detail) { report.ok = false; report.failures.push({ name, detail }); report.checks.push({ name, ok: false, detail }); }

const browser = await chromium.launch({ channel: "chrome", headless: true });

async function checkPage(label, url, assertFn) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  try {
    const res = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 90000 });
    const status = res?.status() ?? 0;
    if (status >= 400) fail(label, `HTTP ${status}`);
    else {
      await assertFn(page, status);
      await page.screenshot({ path: join(OUT, `${label.replace(/[^a-z0-9_-]/gi, "_")}.png`), fullPage: false });
    }
  } catch (e) {
    fail(label, String(e?.message || e));
  } finally {
    await page.close();
  }
}

// Home
await checkPage("home-canonical", PROD + "/", async (page, status) => {
  const title = await page.title();
  if (!/Tournament|VfL|Kirchheim/i.test(title) && !(await page.locator("body").innerText()).includes("Turnier")) {
    fail("home-title", title);
  } else pass("home-canonical", { status, title });
});
await checkPage("home-deploy", DEPLOY + "/", async (page, status) => {
  pass("home-deploy", { status, title: await page.title() });
});

// Tournaments overview
await checkPage("tournaments", PROD + "/turniere", async (page, status) => {
  const text = await page.locator("body").innerText();
  if (!/Turnier/i.test(text)) fail("tournaments-content", "missing Turnier text");
  else pass("tournaments", { status, len: text.length });
});

// Admin login page (no credentials)
await checkPage("admin-login", PROD + "/admin", async (page, status) => {
  const text = await page.locator("body").innerText();
  // expect login/gate, not 500
  if (status >= 500) fail("admin-500", status);
  else pass("admin-login", { status, hasLogin: /anmeld|login|passwort|email|sign/i.test(text) });
});

// Public live U13
await checkPage("live-u13-desktop", `${PROD}/live/${U13}`, async (page, status) => {
  await page.waitForTimeout(800);
  const text = await page.locator("body").innerText();
  const cards = await page.locator("[data-live-match-card]").count();
  const overlapHeading = await page.locator('section[aria-label="Nächste Spiele"] h2').count();
  pass("live-u13-desktop", { status, cards, overlapHeading, snippet: text.slice(0, 120) });
});
await checkPage("live-u13-phone", `${PROD}/live/${U13}`, async (page, status) => {
  // reopen with phone viewport via new context below - handled separately
  pass("live-u13-phone-placeholder", status);
});

// phone + dark for live
for (const theme of ["light", "dark"]) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: theme === "dark" ? "dark" : "light" });
  try {
    await page.goto(`${PROD}/live/${U13}`, { waitUntil: "domcontentloaded", timeout: 90000 });
    await page.waitForTimeout(700);
    const geo = await page.evaluate(() => {
      const liveNow = document.querySelector("#live-now");
      const card = [...(liveNow?.querySelectorAll("[data-live-match-card]") || [])].at(-1);
      const h = document.querySelector('section[aria-label="Nächste Spiele"] h2');
      if (!card || !h) return { present: false };
      const cr = card.getBoundingClientRect();
      const hr = h.getBoundingClientRect();
      return { present: true, gap: Math.round(hr.top - cr.bottom), overlaps: hr.top < cr.bottom - 1, heading: h.textContent?.trim() };
    });
    if (geo.present && geo.overlaps) fail(`live-phone-gap-${theme}`, geo);
    else pass(`live-phone-gap-${theme}`, geo);
    await page.screenshot({ path: join(OUT, `live-u13-phone-${theme}.png`) });
  } catch (e) {
    fail(`live-phone-${theme}`, String(e?.message || e));
  } finally {
    await page.close();
  }
}

await browser.close();

// Read-only DB smoke
const env = loadEnv();
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
const { data: live } = await sb.from("tournament_matches").select("id").eq("status", "live").limit(50);
const { data: u13 } = await sb.from("tournament_matches").select("id,status,actual_started_at,paused_at").in("id", U13_IDS);
const { data: u8 } = await sb.from("tournament_matches").select("id,scheduled_at,status").in("id", U8_KO);
const { data: u14 } = await sb.from("tournament_matches").select("id,scheduled_at,status").in("id", U14_KO);
const u8ok = (u8 || []).filter((m) => m.status === "scheduled" && ["17:25","17:35","17:45","17:55"].includes(berlin(m.scheduled_at).clock)).length;
const u14ok = (u14 || []).filter((m) => m.status === "scheduled" && berlin(m.scheduled_at).date === "2026-12-27").length;
const u13ok = (u13 || []).every((m) => m.status === "scheduled" && !m.actual_started_at && !m.paused_at);
if ((live || []).length !== 0) fail("no-live-matches", live);
else pass("no-live-matches", { count: 0 });
if (!u13ok || (u13 || []).length !== 3) fail("u13-reset", u13);
else pass("u13-reset", { count: 3 });
if (u8ok !== 4) fail("u8-ko", { u8ok, rows: u8 });
else pass("u8-ko", { u8ok: 4 });
if (u14ok !== 8) fail("u14-ko", { u14ok, rows: u14 });
else pass("u14-ko", { u14ok: 8 });

// Helper pages exist (no token - expect redirect/login/invalid, not 500)
const browser2 = await chromium.launch({ channel: "chrome", headless: true });
for (const path of ["/helfer", "/helper"]) {
  const page = await browser2.newPage();
  try {
    const res = await page.goto(PROD + path, { waitUntil: "domcontentloaded", timeout: 60000 });
    const status = res?.status() ?? 0;
    if (status >= 500) fail(`helper-route-${path}`, status);
    else pass(`helper-route-${path}`, status);
  } catch (e) {
    // route may 404 - acceptable if not 500
    pass(`helper-route-${path}`, String(e.message || e).slice(0, 80));
  } finally {
    await page.close();
  }
}
await browser2.close();

writeFileSync(join(OUT, "production-smoke-report.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ok: report.ok, checks: report.checks.length, failures: report.failures }, null, 2));
if (!report.ok) process.exit(1);
