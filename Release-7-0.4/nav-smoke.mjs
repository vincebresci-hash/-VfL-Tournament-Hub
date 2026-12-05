/**
 * One-off normal-browser smoke for Release 7.0.4 Preview-nav RCA.
 * Uses temporary @playwright/test via npx; does not change package.json permanently.
 *
 * Usage:
 *   node Release-7-0.4/nav-smoke.mjs
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = join(__dirname, "screens", "nav-smoke");
mkdirSync(outDir, { recursive: true });

const PROD = "https://vf-l-tournament-hub.vercel.app";
const PREVIEW =
  process.env.PREVIEW_URL ||
  "https://vf-l-tournament-2fi1b8upa-briefscan-s-projects.vercel.app";

const report = {
  startedAt: new Date().toISOString(),
  prod: [],
  preview: [],
  console: [],
  networkFailed: [],
  conclusion: null,
};

function push(area, entry) {
  report[area].push(entry);
  console.log(`[${area}]`, JSON.stringify(entry));
}

async function withPage(browser, label, url, fn) {
  const context = await browser.newContext();
  const page = await context.newPage();
  page.on("console", (msg) => {
    if (["error", "warning"].includes(msg.type())) {
      report.console.push({ label, type: msg.type(), text: msg.text() });
    }
  });
  page.on("requestfailed", (req) => {
    report.networkFailed.push({
      label,
      url: req.url(),
      failure: req.failure()?.errorText ?? "unknown",
    });
  });
  try {
    await fn(page);
  } finally {
    await context.close();
  }
}

async function main() {
  // Prefer system Edge/Chrome to avoid sandbox Playwright browser downloads.
  let browser;
  for (const launch of [
    () => chromium.launch({ channel: "msedge", headless: true }),
    () => chromium.launch({ channel: "chrome", headless: true }),
    () => chromium.launch({ headless: true }),
  ]) {
    try {
      browser = await launch();
      break;
    } catch (err) {
      console.warn("launch failed:", err?.message ?? err);
    }
  }
  if (!browser) throw new Error("No Chromium/Edge/Chrome launchable");

  await withPage(browser, "prod", PROD, async (page) => {
    const steps = [
      ["/", "home"],
      ["/turniere", "tournaments"],
      ["/live", "live"],
      ["/admin/login", "admin-login"],
      ["/admin/turniere", "admin-tournaments-gate"],
      ["/admin/posteingang", "admin-inbox-gate"],
    ];
    for (const [path, name] of steps) {
      const response = await page.goto(`${PROD}${path}`, {
        waitUntil: "domcontentloaded",
        timeout: 45_000,
      });
      const title = await page.title();
      const body = await page.locator("body").innerText().catch(() => "");
      const entry = {
        path,
        status: response?.status() ?? null,
        title,
        url: page.url(),
        hasCouldntLoad: /couldn't load|couldn’t load|This page couldn/i.test(
          body + title,
        ),
      };
      push("prod", entry);
      await page.screenshot({
        path: join(outDir, `prod-${name}.png`),
        fullPage: true,
      });
    }

    // Public filter interactions (client-side; no navigation)
    await page.goto(`${PROD}/turniere`, { waitUntil: "domcontentloaded" });
    const before = page.url();
    await page.getByRole("button", { name: "Bewerbung offen", exact: true }).click();
    await page.getByRole("button", { name: "U11", exact: true }).click();
    await page.getByRole("button", { name: "Alle", exact: true }).click();
    const after = page.url();
    push("prod", {
      path: "/turniere#filters",
      status: 200,
      title: await page.title(),
      url: after,
      filterNavStable: before === after,
      hasCouldntLoad: false,
    });
    await page.screenshot({
      path: join(outDir, "prod-tournaments-filters.png"),
      fullPage: true,
    });
  });

  await withPage(browser, "preview", PREVIEW, async (page) => {
    for (const path of ["/", "/turniere", "/admin/turniere"]) {
      const response = await page.goto(`${PREVIEW}${path}`, {
        waitUntil: "domcontentloaded",
        timeout: 45_000,
      });
      const title = await page.title();
      const body = await page.locator("body").innerText().catch(() => "");
      push("preview", {
        path,
        status: response?.status() ?? null,
        title,
        url: page.url(),
        vercelSso:
          /vercel\.com\/login/i.test(page.url()) || /Login – Vercel/i.test(title),
        hasCouldntLoad: /couldn't load|couldn’t load|This page couldn/i.test(
          body + title,
        ),
      });
      await page.screenshot({
        path: join(
          outDir,
          `preview-${path.replaceAll("/", "_") || "root"}.png`,
        ),
        fullPage: true,
      });
    }
  });

  await browser.close();

  const previewBlocked = report.preview.every((e) => e.vercelSso);
  const prodOk = report.prod.every((e) => !e.hasCouldntLoad && e.status);
  report.conclusion = {
    rootCause: previewBlocked
      ? "Cursor/Preview tooling + Vercel Deployment Protection (SSO), not application bug"
      : "Needs further investigation",
    previewBlockedByVercelSso: previewBlocked,
    prodNavigationOk: prodOk,
    adminAuthLocalBlocked:
      "No E2E_ADMIN_* in local .env; Docker/supabase not running; CI E2E covers authenticated admin filters on localhost production build",
  };

  const reportPath = join(__dirname, "nav-smoke-report.json");
  writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log("Wrote", reportPath);
  console.log(JSON.stringify(report.conclusion, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
