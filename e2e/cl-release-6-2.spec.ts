import { mkdirSync } from "node:fs";
import { expect, test, type Page, type TestInfo } from "@playwright/test";

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? "admin@example.invalid";
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "change-me";
const SLUG_PREFIX = process.env.E2E_SLUG_B ?? "cl5-scenario-b";

function viewportKey(info: TestInfo) {
  return info.project.name.startsWith("mobile") ? "mobile" : "desktop";
}
const clSlug = (info: TestInfo) => `${SLUG_PREFIX}-62cl-${viewportKey(info)}`;
const rrSlug = (info: TestInfo) => `${SLUG_PREFIX}-62rr-${viewportKey(info)}`;

async function shot(page: Page, info: TestInfo, name: string) {
  mkdirSync("e2e/screenshots", { recursive: true });
  await page.screenshot({ path: `e2e/screenshots/${info.project.name}-62-${name}.png`, fullPage: true });
}

async function login(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel(/e-?mail/i).fill(ADMIN_EMAIL);
  await page.getByLabel(/passwort/i).fill(ADMIN_PASSWORD);
  await Promise.all([
    page.waitForURL((url) => url.pathname.startsWith("/admin") && url.pathname !== "/admin/login", { timeout: 20_000 }),
    page.getByRole("button", { name: /anmelden|login/i }).click(),
  ]);
}

test.beforeEach(async ({ page }) => {
  await login(page);
});

test("§B/§C/§F: Champions-League-Cockpit (Planung/Turnierbaum/Ergebnisse) + öffentlicher Baum mit Platzhaltern", async ({ page }, info) => {
  const slug = clSlug(info);
  await page.goto(`/admin/turniere/${slug}/spielplan`);
  await expect(page.getByLabel("Wettbewerbsmodus")).toBeVisible({ timeout: 15_000 });
  await page.getByLabel("Wettbewerbsmodus").selectOption("champions-league");
  await page.getByLabel("Spiele pro Team").fill("4");
  await page.getByLabel("K.-o.-Qualifikation").selectOption("8");
  await page.getByRole("button", { name: /Vorschau erstellen|Vorschau aktualisieren/ }).click();
  await page.getByRole("button", { name: "Spielplan übernehmen", exact: true }).click();
  const replace = page.getByRole("button", { name: "Spielplan ersetzen", exact: true });
  if (await replace.isVisible().catch(() => false)) await replace.click();
  await expect(page.getByText("Der Spielplan wurde erfolgreich übernommen.")).toBeVisible({ timeout: 20_000 });

  // §F: the cockpit has three views.
  await page.goto(`/admin/turniere/${slug}/ko-runde`);
  await expect(page.getByRole("button", { name: "Planung", exact: true })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("button", { name: "Turnierbaum", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ergebnisse", exact: true })).toBeVisible();

  // Plan the whole end round with placeholders (before any league game).
  await page.getByRole("button", { name: /Endrunde vorab planen/ }).click();
  await expect(page.getByText(/Endrundenspiele mit Platzhaltern geplant/)).toBeVisible({ timeout: 20_000 });
  await shot(page, info, "cockpit-planung");

  // §F/P1: Turnierbaum view shows the REAL graphical bracket with seed/feeder
  // placeholders and connector lines.
  await page.getByRole("button", { name: "Turnierbaum", exact: true }).click();
  await expect(page.locator(".vflko-bracket").first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Platz 1", { exact: false }).first()).toBeVisible();
  await expect(page.getByText("Sieger VF 1", { exact: false }).first()).toBeVisible();
  await shot(page, info, "cockpit-turnierbaum");

  // §F: Ergebnisse view — compact cards; result entry disabled for unknown teams.
  await page.getByRole("button", { name: "Ergebnisse", exact: true }).click();
  await expect(page.getByText(/Ergebniseingabe ist deaktiviert/).first()).toBeVisible({ timeout: 15_000 });
  await shot(page, info, "cockpit-ergebnisse");

  // P0 §G: at zero games the qualification details mark NOBODY as qualified.
  await page.getByRole("button", { name: "Planung", exact: true }).click();
  await page.getByText("Qualifikationsdetails anzeigen").click();
  await expect(page.getByText(/Noch keine Spiele absolviert/).first()).toBeVisible({ timeout: 15_000 });

  // P0: a pre-planned placeholder bracket must NOT activate the knockout phase
  // and must NOT lock league result entry.
  await page.goto(`/admin/turniere/${slug}`);
  await expect(page.getByText("K.-o.-Phase läuft")).toHaveCount(0);
  await page.goto(`/admin/turniere/${slug}/ergebnisse`);
  await expect(page.getByText(/Gruppenergebnisse sind gesperrt/)).toHaveCount(0);
  // The first league result is editable (not locked): typing a score enables the
  // save button (which is deliberately disabled for an untouched row).
  const firstRow = page
    .locator("form")
    .filter({ has: page.getByRole("button", { name: "Ergebnis speichern", exact: true }) })
    .first();
  await firstRow.getByLabel("Heimtore").fill("1");
  await firstRow.getByLabel("Gasttore").fill("0");
  await expect(firstRow.getByRole("button", { name: "Ergebnis speichern", exact: true })).toBeEnabled({
    timeout: 15_000,
  });
  await shot(page, info, "ergebnisse-not-locked");

  // §C: the public KO tab shows the saved bracket with placeholders before the
  // league finishes (real names appear only after qualification).
  await page.goto(`/turniere/${slug}?tab=ko-runde`);
  await expect(page.getByText("Platz 1", { exact: false }).first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Sieger VF 1", { exact: false }).first()).toBeVisible();
  await shot(page, info, "public-bracket");

  // §B: the Champions League public navigation shows the Ligatabelle.
  await page.goto(`/turniere/${slug}?tab=uebersicht`);
  await expect(page.getByRole("heading", { name: "Ligatabelle" })).toBeVisible({ timeout: 15_000 });
});

test("§B/§E: Jeder gegen jeden — öffentliche Gesamttabelle, kein Gruppen-Tab", async ({ page }, info) => {
  // The round-robin scenario is seeded with a ready schedule (no groups); this
  // verifies the public projection — §E Gesamttabelle and §B mode navigation.
  const slug = rrSlug(info);

  // §E: the public Tabelle tab shows one Gesamttabelle over all teams.
  await page.goto(`/turniere/${slug}?tab=tabelle`);
  await expect(page.getByRole("heading", { name: "Gesamttabelle" })).toBeVisible({ timeout: 15_000 });
  await shot(page, info, "public-gesamttabelle");

  // §B: round robin shows a Tabelle but no Gruppen tab.
  await expect(page.getByRole("link", { name: "Gruppen", exact: true })).toHaveCount(0);
});
