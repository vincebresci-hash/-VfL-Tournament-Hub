import { mkdirSync } from "node:fs";
import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? "admin@example.invalid";
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "change-me";
const SLUG_PREFIX = process.env.E2E_SLUG_B ?? "cl5-scenario-b";

function isDesktop(info: TestInfo) {
  return !info.project.name.startsWith("mobile");
}

async function shot(page: Page, name: string) {
  mkdirSync("e2e/screenshots", { recursive: true });
  await page.screenshot({ path: `e2e/screenshots/full-${name}.png`, fullPage: true });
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

// Click a save button and wait for the server-action round-trip to finish.
async function saveAndWait(page: Page, button: Locator) {
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "POST", { timeout: 30_000 }),
    button.click(),
  ]);
}

const timeOf = (meta: string) => meta.match(/\d{2}:\d{2}/)?.[0] ?? "";

type KoResult = { h: number; a: number; pen?: [number, number] };

async function playKnockoutRound(page: Page, title: string, results: KoResult[]) {
  const section = page.locator("section").filter({
    has: page.getByRole("heading", { name: title, exact: true }),
  });
  await expect(section).toBeVisible({ timeout: 20_000 });
  for (let index = 0; index < results.length; index += 1) {
    const card = section.locator("article").nth(index);
    const result = results[index];
    await card.getByLabel("Heimtore").fill(String(result.h));
    await card.getByLabel("Gasttore").fill(String(result.a));
    if (result.pen) {
      await card.getByLabel("Entscheidung").selectOption("penalties");
      await card.getByLabel("Heim-Elfmeter").fill(String(result.pen[0]));
      await card.getByLabel("Gast-Elfmeter").fill(String(result.pen[1]));
    }
    await saveAndWait(page, card.getByRole("button", { name: "Speichern", exact: true }));
    // Let router.refresh + winner/loser propagation settle before the next card.
    await page.waitForTimeout(400);
  }
}

test("30-Spiele-Komplettdurchlauf: 22 Liga + Auto-Qualifikation + 8 Endrunde + Abschluss", async ({ page }, info) => {
  test.skip(!isDesktop(info), "Der Komplettlauf läuft einmal auf Desktop; Mobile-Ansichten via Viewport.");
  test.setTimeout(300_000);
  const slug = `${SLUG_PREFIX}-62full-desktop`;
  await login(page);

  // --- Vorbereitung: Champions-League-Ligaspielplan erzeugen (11 Teams, 4 Gegner) ---
  await page.goto(`/admin/turniere/${slug}/spielplan`);
  await expect(page.getByLabel("Wettbewerbsmodus")).toBeVisible({ timeout: 15_000 });
  await page.getByLabel("Wettbewerbsmodus").selectOption("champions-league");
  // 9 min play, 1 min changeover, no extra minimum rest (the spec example).
  await page.getByLabel("Spielzeit in Minuten").fill("9");
  await page.getByLabel("Pause zwischen Spielen").fill("1");
  await page.getByLabel("Mindestruhezeit").fill("0");
  await page.getByRole("button", { name: "Einstellungen speichern" }).click();
  await expect(page.getByText("Die Spielplan-Einstellungen wurden gespeichert.")).toBeVisible({ timeout: 15_000 });
  await page.getByLabel("Spiele pro Team").fill("4");
  await page.getByLabel("K.-o.-Qualifikation").selectOption("8");
  await page.getByRole("checkbox", { name: /Mannschaften desselben Vereins/ }).check();
  await page.getByRole("button", { name: /Vorschau erstellen|Vorschau aktualisieren/ }).click();
  await expect(page.getByText(/22\s*\/\s*22 Ligabegegnungen/).first()).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Spielplan übernehmen", exact: true }).click();
  const replace = page.getByRole("button", { name: "Spielplan ersetzen", exact: true });
  if (await replace.isVisible().catch(() => false)) await replace.click();
  await expect(page.getByText("Der Spielplan wurde erfolgreich übernommen.")).toBeVisible({ timeout: 20_000 });

  // --- Vollständige Endrunde vorplanen und speichern ---
  await page.goto(`/admin/turniere/${slug}/ko-runde`);
  await page.getByRole("button", { name: /Endrunde vorab planen/ }).click();
  await expect(page.getByText(/Endrundenspiele mit Platzhaltern geplant/)).toBeVisible({ timeout: 20_000 });

  // Reload → placeholders + stored times; no false KO activation; results stay open.
  await page.reload();
  await page.getByRole("button", { name: "Turnierbaum", exact: true }).click();
  await expect(page.locator(".vflko-bracket").first()).toBeVisible({ timeout: 15_000 });
  // Before qualification the QF team slots are seed placeholders ("Platz n").
  await expect(page.locator(".vflko-team-name", { hasText: /^Platz \d+$/ }).first()).toBeVisible();
  const qfMetaBefore = await page.locator(".vflko-match").first().locator(".vflko-meta").innerText();
  await shot(page, "01-before-start");
  await page.goto(`/admin/turniere/${slug}`);
  await expect(page.getByText("K.-o.-Phase läuft")).toHaveCount(0);

  // --- Ligaphase: alle 22 Ergebnisse über die Oberfläche eingeben ---
  // Reload-basierte Pässe: nach einem echten Reload spiegeln die Eingabefelder
  // den gespeicherten Serverzustand (leer = ungespeichert), daher zuverlässig.
  const leagueSave = { name: "Ergebnis speichern", exact: true } as const;
  let during = false;
  for (let pass = 0; pass < 6; pass += 1) {
    await page.goto(`/admin/turniere/${slug}/ergebnisse`);
    await expect(page.getByText(/Gruppenergebnisse sind gesperrt/)).toHaveCount(0);
    const rows = page.locator("form").filter({ has: page.getByRole("button", leagueSave) });
    await expect(rows).toHaveCount(22, { timeout: 15_000 });
    const empties: number[] = [];
    for (let i = 0; i < 22; i += 1) {
      if ((await rows.nth(i).getByLabel("Heimtore").inputValue()) === "") empties.push(i);
    }
    if (empties.length === 0) break;
    for (const i of empties) {
      const row = rows.nth(i);
      await row.getByLabel("Heimtore").fill(String((i % 4) + 1));
      await row.getByLabel("Gasttore").fill(String(i % 3));
      if (pass === 0 && i === empties[0]) {
        // App reliability: an unsaved edit is shown as such, and a save is only
        // confirmed after the server persisted it.
        await expect(row.getByText("● Nicht gespeichert")).toBeVisible();
      }
      await saveAndWait(page, row.getByRole("button", leagueSave));
      if (pass === 0 && i === empties[0]) {
        await expect(row.getByText("✓ Gespeichert")).toBeVisible({ timeout: 10_000 });
      }
      await page.waitForTimeout(150); // let router.refresh settle before the next save
      if (!during && i >= 10) {
        await shot(page, "02-during-league");
        during = true;
      }
    }
    if (pass === 5) throw new Error("Nicht alle 22 Ligaergebnisse konnten gespeichert werden.");
  }
  await page.goto(`/admin/turniere/${slug}/ergebnisse`);
  await shot(page, "03-after-league-results");

  // --- Automatische Qualifikation: acht Mannschaften eingesetzt, ohne manuelle Aktion ---
  await page.goto(`/admin/turniere/${slug}/ko-runde`);
  await page.getByRole("button", { name: "Turnierbaum", exact: true }).click();
  await expect(page.locator(".vflko-bracket").first()).toBeVisible({ timeout: 15_000 });
  // The quarterfinals now carry real teams — no seed placeholder remains in a
  // TEAM slot. (The field name "Platz 1" lives in the meta line, not a slot, so
  // the check targets .vflko-team-name specifically.)
  await expect(page.locator(".vflko-team-name", { hasText: /^Platz \d+$/ })).toHaveCount(0);
  // Stored kick-off times are unchanged.
  const qfMetaAfter = await page.locator(".vflko-match").first().locator(".vflko-meta").innerText();
  expect(timeOf(qfMetaAfter)).toBe(timeOf(qfMetaBefore));
  await shot(page, "04-after-qualification");

  // --- Vollständige Endrunde über das Cockpit (eine Begegnung per Elfmeterschießen) ---
  await page.getByRole("button", { name: "Ergebnisse", exact: true }).click();
  await playKnockoutRound(page, "Viertelfinale", [
    { h: 2, a: 1 },
    { h: 3, a: 0 },
    { h: 1, a: 2 },
    { h: 0, a: 4 },
  ]);
  await shot(page, "05-after-qf");
  await playKnockoutRound(page, "Halbfinale", [
    { h: 1, a: 1, pen: [4, 3] }, // decided by penalties
    { h: 2, a: 0 },
  ]);
  await shot(page, "06-after-sf");
  await playKnockoutRound(page, "Spiel um Platz 3", [{ h: 2, a: 1 }]);
  await playKnockoutRound(page, "Finale", [{ h: 3, a: 2 }]);
  await shot(page, "07-after-final");

  // --- Turnier abschließen ---
  await page.getByRole("button", { name: "Planung", exact: true }).click();
  await page.getByRole("button", { name: "Turnier abschließen" }).click();
  await saveAndWait(page, page.getByRole("button", { name: "Abschließen", exact: true }));
  await page.reload();
  await expect(page.getByRole("button", { name: "Turnier abschließen" })).toHaveCount(0, { timeout: 15_000 });
  await shot(page, "08-completed");
  await shot(page, "09-completed-tournament");

  // --- Phase D: Schutz abgeschlossener Turniere + Wiedereröffnung ---
  const completedBanner = /Das Turnier ist abgeschlossen/;
  // 1) Ergebniseingabe gesperrt (Hinweis sichtbar, Felder read-only).
  await page.goto(`/admin/turniere/${slug}/ergebnisse`);
  await expect(page.getByText(completedBanner).first()).toBeVisible({ timeout: 15_000 });
  await shot(page, "D1-completed-protected");
  await expect(page.getByLabel("Heimtore").first()).toHaveJSProperty("readOnly", true);
  await shot(page, "D2-protected-result-entry");
  // 2) Spielplan- und K.-o.-Planung ebenfalls gesperrt.
  await page.goto(`/admin/turniere/${slug}/spielplan`);
  await expect(page.getByText(completedBanner).first()).toBeVisible({ timeout: 15_000 });
  await page.goto(`/admin/turniere/${slug}/ko-runde`);
  await expect(page.getByText(completedBanner).first()).toBeVisible({ timeout: 15_000 });
  await shot(page, "D3-protected-schedule-knockout");
  // 3) Wiedereröffnen über das Lifecycle-Panel (Planung-Ansicht des KO-Boards).
  // Vor jedem Klick auf Sichtbarkeit warten, damit nichts die Hydration überholt.
  await page.goto(`/admin/turniere/${slug}/ko-runde`);
  const reopenPlanung = page.getByRole("button", { name: "Planung", exact: true });
  await expect(reopenPlanung).toBeVisible({ timeout: 15_000 });
  await reopenPlanung.click();
  const reopenButton = page.getByRole("button", { name: "Turnier wieder öffnen" });
  await expect(reopenButton).toBeVisible({ timeout: 15_000 });
  await reopenButton.click();
  const confirmReopen = page.getByRole("button", { name: "Wieder öffnen", exact: true });
  await expect(confirmReopen).toBeVisible({ timeout: 10_000 });
  await saveAndWait(page, confirmReopen);
  // Wiedereröffnung wirksam: der Wieder-öffnen-Button und der Abschluss-Hinweis
  // verschwinden auf der aktuellen Ansicht, bevor wir navigieren (vermeidet
  // RSC-/Cache-Races nach dem Lifecycle-Write).
  await expect(reopenButton).toHaveCount(0, { timeout: 20_000 });
  await expect(page.getByText(completedBanner)).toHaveCount(0, { timeout: 20_000 });
  await shot(page, "D4-reopened");
  // 4) Nach Wiedereröffnung ist die Bearbeitung wieder frei (kein Hinweis mehr).
  await page.goto(`/admin/turniere/${slug}/ko-runde`);
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByText(completedBanner)).toHaveCount(0, { timeout: 15_000 });
  await shot(page, "D5-editable-after-reopen");
  // 5) Erneut abschließen (Planung-Ansicht des KO-Boards). Auf die Hydration
  // der Ansicht warten, damit der Klick nicht ins Leere läuft.
  await page.goto(`/admin/turniere/${slug}/ko-runde`);
  const recompletePlanung = page.getByRole("button", { name: "Planung", exact: true });
  await expect(recompletePlanung).toBeVisible({ timeout: 15_000 });
  await recompletePlanung.click();
  const recompleteButton = page.getByRole("button", { name: "Turnier abschließen" });
  await expect(recompleteButton).toBeVisible({ timeout: 15_000 });
  await recompleteButton.click();
  const confirmRecomplete = page.getByRole("button", { name: "Abschließen", exact: true });
  await expect(confirmRecomplete).toBeVisible({ timeout: 10_000 });
  await saveAndWait(page, confirmRecomplete);
  await expect(recompleteButton).toHaveCount(0, { timeout: 20_000 });
  await shot(page, "D6-recompleted");

  // --- Öffentlicher Turnierbaum (Desktop) + Mobile-Ansichten ---
  await page.goto(`/turniere/${slug}?tab=ko-runde`);
  await expect(page.locator(".vflko-bracket").first()).toBeVisible({ timeout: 15_000 });
  await shot(page, "09-public-bracket-desktop");
  await shot(page, "08-graphical-tournament-bracket");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.locator(".vflko-bracket").first()).toBeVisible({ timeout: 15_000 });
  await shot(page, "10-public-bracket-mobile");
  await page.getByRole("button", { name: "Liste", exact: true }).click();
  await shot(page, "11-public-list-mobile");

  // Full PDF with results + end round.
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/admin/turniere/${slug}/spielplan/pdf`);
  await expect(page.locator("[data-match-key]").first()).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('[data-match-result*="n.E."]')).toBeVisible();
  await expect(page.locator(".pdf-final-placement-card")).toHaveCount(4);
  await expect(page.locator(".pdf-final-placement-winner")).toContainText("Turniersieger");
  await shot(page, "12-pdf-view");
  mkdirSync("e2e/pdfs", { recursive: true });
  await page.pdf({ path: "e2e/pdfs/11-multipage-schedule.pdf", format: "A4", printBackground: true });
  await page.pdf({ path: "e2e/screenshots/full-13-tournament.pdf", format: "A4", printBackground: true });
});
