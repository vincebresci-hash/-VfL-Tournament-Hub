/**
 * Release 7.1.1 Hotfix — Bambini draft → preview → apply → reload.
 * Seed: e2e/seed/ci-seed-release-7-1.mjs (`<prefix>-bambini`).
 *
 * Clock / live-hide / scoring-reject / legacy / mode-switch are covered by
 * `npm run test:bambini-priority2-711` (no prod writes).
 */
import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? "admin@example.invalid";
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "change-me";
const SLUG = `${process.env.E2E_SLUG_71 ?? "release71-control"}-bambini`;

async function login(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel(/e-?mail/i).fill(ADMIN_EMAIL);
  await page.getByLabel(/passwort/i).fill(ADMIN_PASSWORD);
  await Promise.all([
    page.waitForURL(
      (url) => url.pathname.startsWith("/admin") && url.pathname !== "/admin/login",
      { timeout: 20_000 },
    ),
    page.getByRole("button", { name: /anmelden|login/i }).click(),
  ]);
}

test.describe("Release 7.1.1 Bambini workflow", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test("select Bambini → preview → apply → reload keeps stored mode", async ({ page, browser }) => {
    test.setTimeout(180_000);
    await page.goto(`/admin/turniere/${SLUG}/spielplan`);
    await expect(page.getByLabel("Wettbewerbsmodus")).toBeVisible({ timeout: 20_000 });

    await page.getByLabel("Wettbewerbsmodus").selectOption("bambini");
    await expect(
      page.getByText(/Bambini \/ Kinderfestival ist ein eigenständiger Modus/),
    ).toBeVisible();

    const previewBtn = page.getByRole("button", {
      name: /Vorschau erstellen|Vorschau aktualisieren/,
    });
    await expect(previewBtn).toBeEnabled();
    await previewBtn.click();

    await expect(page.getByRole("heading", { name: "Spielplan-Vorschau" })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText(/Die Vorschau konnte nicht geladen werden/)).toHaveCount(0);

    const applyBtn = page.getByRole("button", { name: "Spielplan übernehmen", exact: true });
    await expect(applyBtn).toBeEnabled();
    await applyBtn.click();
    const replace = page.getByRole("button", { name: "Spielplan ersetzen", exact: true });
    if (await replace.isVisible().catch(() => false)) {
      await replace.click();
    }
    await expect(
      page.getByText("Der Spielplan wurde erfolgreich übernommen.", { exact: true }),
    ).toBeVisible({ timeout: 25_000 });

    await page.reload();
    await expect(page.getByLabel("Wettbewerbsmodus")).toHaveValue("bambini");
    await expect(page.locator("#duration")).toHaveValue("8");
    await expect(page.locator("#break")).toHaveValue("2");
    await expect(
      page.getByRole("button", { name: "Spiel speichern", exact: true }).first(),
    ).toBeVisible({ timeout: 15_000 });

    // A real helper session and real public renderer against disposable CI only.
    const url = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
    expect(url.protocol).toBe("http:");
    expect(["localhost", "127.0.0.1"]).toContain(url.hostname);
    expect(url.port).toBe("54321");
    expect(process.env.INBOX_SQL_CI).toBe("1");
    const db = createClient(url.href, process.env.SUPABASE_SERVICE_ROLE_KEY ?? "", {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const tournamentResult = await db.from("tournaments").select("id").eq("slug",SLUG).single();
    expect(tournamentResult.error).toBeNull();
    const id = tournamentResult.data!.id;
    const fieldResult = await db.from("tournament_fields").select("id,name").eq("tournament_id",id).order("sort_order");
    expect(fieldResult.error).toBeNull();
    expect(fieldResult.data!.length).toBeGreaterThanOrEqual(2);
    const [field1, field2] = fieldResult.data!;
    const name = "Bambini Browser E2E Sponsor " + Date.now();
    const partner = await db.from("partners").insert({name,is_active:true}).select("id").single();
    expect(partner.error).toBeNull();
    const assignment = await db.from("tournament_partners").insert({tournament_id:id,partner_id:partner.data!.id,role:"main",show_live:true,sort_order:0});
    expect(assignment.error).toBeNull();

    await page.goto(`/admin/turniere/${SLUG}/steuerung`);
    const panel = page.locator('[data-helper-token-panel="true"]');
    await expect(panel.getByRole("heading",{name:"Helfer-Zugänge pro Feld"})).toBeVisible();
    await panel.getByRole("button",{name:"Auswahl löschen"}).click();
    await panel.getByRole("checkbox",{name:field1.name,exact:true}).check();
    await panel.locator("label").filter({hasText:/^Bezeichnung/}).locator("input").fill("Bambini E2E");
    await panel.locator("label").filter({hasText:/^Gültigkeit/}).locator("select").selectOption({label:"1 Stunde"});
    await panel.getByRole("button",{name:"Zugang erstellen"}).click();
    const issued=panel.locator('[data-helper-issued="true"]');
    await expect(issued).toBeVisible();
    const link=new URL((await issued.locator("p.break-all").first().textContent())!.trim());
    const helperContext=await browser.newContext({baseURL:"http://localhost:3000",viewport:{width:390,height:844}});
    const spectatorContext=await browser.newContext({baseURL:"http://localhost:3000",viewport:{width:390,height:844}});
    try {
      const helper=await helperContext.newPage();
      await helper.goto(link.pathname+link.search);
      await helper.waitForURL(url=>url.pathname===`/helper/feld/${field1.id}`);
      const settings=helper.locator("[data-helper-bambini-sponsor]");
      await expect(settings).toBeVisible();
      await expect(settings.getByLabel("Automatisch beim Anpfiff")).toHaveCount(0);
      await settings.getByRole("button",{name:/Sponsorenanimation/}).click();
      await expect(settings.getByLabel("Automatisch beim Anpfiff")).toBeChecked();
      await expect(settings.getByLabel("Automatisch zur Spielhälfte")).toBeChecked();
      await expect(settings.getByLabel("Automatisch in der Spielpause")).toBeChecked();
      await expect(settings.locator("select")).toHaveValue("main");
      await settings.getByLabel("Automatisch beim Anpfiff").uncheck();
      await settings.getByRole("button",{name:"Speichern",exact:true}).click();
      await expect(settings.getByRole("status")).toContainText("Gespeichert");
      await helper.reload();
      await settings.getByRole("button",{name:/Sponsorenanimation/}).click();
      await expect(settings.getByLabel("Automatisch beim Anpfiff")).not.toBeChecked();
      const present=settings.locator("[data-helper-bambini-present]");
      await present.click();
      await expect(settings.getByRole("status")).toContainText("Einblendung erfasst");
      await expect(present).toBeDisabled();

      const persisted=await db.from("tournament_bambini_sponsor_fields").select("field_id,auto_start,manual_at").in("field_id",[field1.id,field2.id]);
      expect(persisted.error).toBeNull();
      expect(persisted.data).toHaveLength(1);
      expect(persisted.data![0]).toMatchObject({field_id:field1.id,auto_start:false});
      expect(persisted.data![0].manual_at).toBeTruthy();

      // First public viewer uses the normal cached snapshot, no artificial refresh burst.
      const spectator=await spectatorContext.newPage();
      await spectator.goto(`/live/${id}`);
      const banner=spectator.locator(`[data-bambini-live-sponsor="manual"][data-bambini-field="${field1.id}"]`);
      await expect(banner).toContainText(name,{timeout:15_000});
      await expect(spectator.locator(`[data-bambini-live-sponsor][data-bambini-field="${field2.id}"]`)).toHaveCount(0);
      await expect(banner).toHaveCount(0,{timeout:12_000});

      // Real multi-field helper overview, with the existing isolated fixture.
      // Issue a distinct access token scoped to all three fields.
      await panel.getByRole("button",{name:"Auswahl löschen"}).click();
      for (const field of fieldResult.data!) {
        await panel.getByRole("checkbox",{name:field.name,exact:true}).check();
      }
      await panel.locator("label").filter({hasText:/^Bezeichnung/}).locator("input").fill("Bambini Multi Start E2E");
      await panel.locator("label").filter({hasText:/^Gültigkeit/}).locator("select").selectOption({label:"1 Stunde"});
      await panel.getByRole("button",{name:"Zugang erstellen"}).click();
      await expect(issued).toBeVisible();
      await expect(issued.locator("p.break-all").first()).not.toHaveText(link.href);
      const multiLink=new URL((await issued.locator("p.break-all").first().textContent())!.trim());
      const multiContext=await browser.newContext({baseURL:"http://localhost:3000",viewport:{width:390,height:844}});
      try {
        const multi=await multiContext.newPage();
        await multi.goto(multiLink.pathname+multiLink.search);
        await multi.waitForURL(url=>url.pathname==="/helper/uebersicht");
        const start=multi.locator("[data-helper-together-start-button]");
        await expect(start).toBeEnabled({timeout:15_000});
        await expect(start).toHaveText(/Alle [23] Spiele starten/);
        const count=Number((await start.textContent())!.match(/Alle (\d+)/)![1]);
        await start.click();
        await expect(multi.locator("[data-helper-together-start]").getByRole("status")).toContainText(count+" Spiele gleichzeitig gestartet.");
        const live=await db.from("tournament_matches").select("id,field_id,actual_started_at").eq("tournament_id",id).eq("status","live");
        expect(live.error).toBeNull();
        expect(live.data).toHaveLength(count);
        expect(new Set(live.data!.map(m=>m.actual_started_at)).size).toBe(1);
        expect(new Set(live.data!.map(m=>m.field_id)).size).toBe(count);
      } finally { await multiContext.close(); }
    } finally {
      await helperContext.close();
      await spectatorContext.close();
    }

    // Same real edit form as the production report: an unfinished festival
    // must be blocked, but completed scoreless fixtures need no final.
    await page.goto(`/admin/turniere/${id}/bearbeiten`);
    await page.getByLabel("Öffentlicher Turnierstatus").selectOption("completed");
    await page.getByRole("button", { name: "Änderungen speichern", exact: true }).click();
    await expect(page.getByText(/Alle Bambini-Spiele müssen zuerst beendet/)).toBeVisible();
    const unfinished = await db.from("tournaments").select("status,lifecycle_state").eq("id",id).single();
    expect(unfinished.error).toBeNull();
    expect(unfinished.data!.status).not.toBe("completed");

    // Fixture preparation only, explicitly guarded local Supabase above.
    const completed = await db.from("tournament_matches").update({
      status: "completed", home_score: null, away_score: null,
      actual_ended_at: new Date().toISOString(), paused_at: null,
      live_home_score: null, live_away_score: null, live_home_penalties: null, live_away_penalties: null,
    }).eq("tournament_id",id).eq("phase","group");
    expect(completed.error).toBeNull();
    const before = await db.from("tournament_matches").select("*").eq("tournament_id",id).order("id");
    expect(before.error).toBeNull();
    expect(before.data!.length).toBeGreaterThan(0);
    expect(before.data!.every(m => m.phase === "group" && m.status === "completed" && m.home_score === null && m.away_score === null)).toBe(true);
    await page.reload();
    await page.getByLabel("Öffentlicher Turnierstatus").selectOption("completed");
    await page.getByRole("button", { name: "Änderungen speichern", exact: true }).click();
    await expect(page.getByText("Turnier gespeichert.", { exact: true })).toBeVisible();
    const closed = await db.from("tournaments").select("status,lifecycle_state").eq("id",id).single();
    expect(closed.error).toBeNull();
    expect(closed.data).toEqual({status:"completed",lifecycle_state:"completed"});
    const after = await db.from("tournament_matches").select("*").eq("tournament_id",id).order("id");
    expect(after.error).toBeNull();
    expect(after.data).toEqual(before.data);
  });
});
