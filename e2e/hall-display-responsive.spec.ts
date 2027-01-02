/**
 * Hallenanzeige viewport acceptance. Playwright config enforces a local origin.
 * Reuses the read-only local control seed and mocks a live snapshot in this
 * browser only. Does not start games, change data, or call production.
 */
import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import type { HallSnapshot } from "../src/lib/control/hall-feed";

const SLUG = (process.env.E2E_SLUG_71 ?? "release71-control") + "-desktop";
const VIEWPORTS = [
  { width: 1024, height: 600, landscape: true },
  { width: 1280, height: 720, landscape: true },
  { width: 1366, height: 768, landscape: true },
  { width: 1920, height: 1080, landscape: true },
  { width: 1920, height: 1200, landscape: true },
  { width: 3440, height: 1440, landscape: true },
  { width: 3840, height: 2160, landscape: true },
  { width: 5120, height: 1440, landscape: true },
  { width: 820, height: 1180, landscape: false },
  { width: 390, height: 844, landscape: false },
];
const SHOTS = path.join("e2e", "screenshots", "hall-display");

async function login(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel(/e-?mail/i).fill(process.env.E2E_ADMIN_EMAIL ?? "admin@example.invalid");
  await page.getByLabel(/passwort/i).fill(process.env.E2E_ADMIN_PASSWORD ?? "change-me");
  await Promise.all([
    page.waitForURL(url => url.pathname.startsWith("/admin") && url.pathname !== "/admin/login"),
    page.getByRole("button", { name: /anmelden|login/i }).click(),
  ]);
}

function logo(index: number) {
  const colors = ["#1746a0", "#b91c1c", "#047857"];
  // Synthetic artwork, never a request to an external logo server.
  return "data:image/svg+xml," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><rect width="160" height="160" fill="white"/><circle cx="80" cy="80" r="72" fill="' + colors[index % colors.length] + '"/><text x="80" y="95" text-anchor="middle" fill="white" font-size="44" font-weight="bold">' + (index + 1) + '</text></svg>',
  );
}

function liveFixture(snapshot: HallSnapshot) {
  const wire = structuredClone(snapshot);
  const stage = { fields:wire.metadata.fields, matches:wire.matches };
  const fieldNames = [
    "Kreissparkasse Esslingen-Nürtingen Court",
    "Scaffidi Markisen Court",
    "Haus & Holz Court",
  ];
  const names = ["Blau-Weiß Testmannschaft 01", "SG Testverein 02", "FC Testmannschaft 03", "VfL Testverein 04", "SV Testmannschaft 05", "TSV Testverein 06"];
  wire.tournamentName = "U12 – Kreissparkassen Next Generation Cup";
  const startedAt = Date.now();
  stage.fields.sort((a,b) => a.sortOrder-b.sortOrder).forEach((field,index) => {
    field.name = fieldNames[index];
    const current = stage.matches.filter(m => m.fieldId === field.id && m.status === "scheduled")
      .sort((a,b) => (a.scheduledAt ?? "").localeCompare(b.scheduledAt ?? "") || a.sortOrder-b.sortOrder)[0];
    if (!current) throw new Error("Missing local match fixture");
    current.status = "live";
    current.actualStartedAt = new Date(startedAt - Math.max(0, current.durationMinutes*60_000-44_000)).toISOString();
    current.pauseTotalSeconds = 0;
    current.pausedAt = null;
    current.liveHomeScore = index === 1 ? 10 : 1;
    current.liveAwayScore = index === 1 ? 12 : 0;
  });
  wire.metadata.teamMapEntries = wire.metadata.teamMapEntries.map(([id,team],index) => [
    id, { ...team, label: names[index % names.length], clubName: names[index % names.length], logoUrl: index === 2 ? null : logo(index) },
  ]);
  // Same club crest on both upcoming teams; aliases retain identical team data.
  const next = stage.matches.filter(m => m.fieldId === stage.fields[0].id && m.status === "scheduled")
    .sort((a,b) => (a.scheduledAt ?? "").localeCompare(b.scheduledAt ?? "") || a.sortOrder-b.sortOrder)[0];
  if (!next) throw new Error("Missing next match fixture");
  const map = new Map(wire.metadata.teamMapEntries);
  const a = map.get(next.homeApplicationId ?? next.homeExternalTeamId ?? "");
  const b = map.get(next.awayApplicationId ?? next.awayExternalTeamId ?? "");
  if (!a || !b || a.id === b.id) throw new Error("Missing distinct teams for next-match badge fixture");
  wire.metadata.teamMapEntries = wire.metadata.teamMapEntries.map(([id,team]) => {
    const number = team.id === a.id ? "1" : team.id === b.id ? "2" : null;
    return [id, number ? {...team, clubName: "VfL Testclub", teamName: number, label: "VfL Testclub " + number, logoUrl: logo(1)} : team];
  });
  wire.goalTicker = { settings: { animation: true, history: true, sponsor_mode: "main", sponsor_ids: [] }, disabledFieldIds: [], matches: {} };
  wire.metadata.sponsors = { mainSponsor: { id: "local-sponsor", name: "Kreissparkasse Esslingen-Nürtingen", logoUrl: logo(1), websiteUrl: null, description: null, sortOrder: 0 }, partners: [] };
  wire.generatedAt = new Date().toISOString();
  return wire;
}

async function measure(page: Page, landscape: boolean) {
  return page.locator("[data-hall-display]").evaluate((element, wide) => {
    const root = element as HTMLElement;
    const rect = root.getBoundingClientRect();
    const essential = Array.from(root.querySelectorAll<HTMLElement>("[data-hall-main-clock],[data-hall-field],[data-hall-next-match],[data-hall-sponsor]"));
    const scores = Array.from(root.querySelectorAll<HTMLElement>("[data-hall-score],[data-hall-kickoff]"));
    const cards = Array.from(root.querySelectorAll<HTMLElement>("[data-hall-field]"));
    const horizontal = essential.filter(node => {
      const r = node.getBoundingClientRect();
      return r.left < rect.left-2 || r.right > rect.right+2 || node.scrollWidth > node.clientWidth+2;
    }).map(node => node.getAttribute("data-hall-field") ?? node.getAttribute("data-hall-next-match") ?? node.textContent);
    return {
      horizontal: root.scrollWidth-root.clientWidth,
      vertical: root.scrollHeight-root.clientHeight,
      outside: horizontal,
      clippedScores: scores.filter(node => node.scrollWidth > node.clientWidth+2).map(node => node.textContent),
      allCardsFit: !wide || cards.every(node => {
        const r = node.getBoundingClientRect();
        // Inspect the body as well as the card: overflow-hidden must not hide a clipped match.
        const match = node.querySelector<HTMLElement>("[data-hall-match-layout]");
        const heading = node.querySelector<HTMLElement>("header");
        const body = match?.parentElement;
        return r.bottom <= rect.bottom+2 && r.top >= rect.top-2 &&
          (!heading || (heading.scrollHeight <= heading.clientHeight+2 && heading.scrollWidth <= heading.clientWidth+2)) &&
          (!body || (body.scrollHeight <= body.clientHeight+2 && body.scrollWidth <= body.clientWidth+2));
      }),
      oneRow: !wide || cards.every(node => Math.abs(node.getBoundingClientRect().top - cards[0].getBoundingClientRect().top) <= 2),
    };
  }, landscape);
}

test("Hallenanzeige fits projectors, ultrawide and narrow displays", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop-chromium", "explicit viewport matrix");
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await login(page);
  await page.goto("/admin/turniere/" + SLUG + "/bearbeiten");
  const liveUrl = await page.locator("section").filter({ hasText: "Smart Live & QR" }).locator("p.font-mono").first().textContent();
  const id = new URL(liveUrl!.trim()).pathname.split("/").at(-1)!;
  expect(id).toMatch(/^[0-9a-f-]{36}$/);
  const feedPath = "/admin/turniere/" + id + "/hallenanzeige/daten";
  const guest = await page.context().browser()!.newContext({baseURL:page.url().split("/admin/")[0]});
  try {
    const blocked = await guest.request.get(feedPath + "?voll=1",{maxRedirects:0});
    expect([302,303,307,308,401,403]).toContain(blocked.status());
  } finally { await guest.close(); }
  const snapshotResponse = await page.request.get(feedPath + "?voll=1");
  expect(snapshotResponse.ok()).toBeTruthy();
  const original: HallSnapshot = await snapshotResponse.json();
  expect(original.metadata.fields).toHaveLength(3);
  expect(snapshotResponse.headers()["cache-control"]).toContain("no-store");
  const deltaResponse = await page.request.get(feedPath);
  expect(deltaResponse.ok()).toBeTruthy();
  expect((await deltaResponse.json()).metadata).toBeUndefined();

  // Only the intercepted response is changed. The seeded tournament remains untouched.
  let fixture: HallSnapshot | null = null;
  let requestGoal = false;
  let allowFixture = false;
  let recordedAt: string | null = null;
  let goalDeliveries = 0;
  let spectatorRequests=0;
  let failNext=false;
  let failed=0;
  await page.route("**/live/snapshot/**",route=>{spectatorRequests++;return route.fulfill({status:429,body:"rate limited"});});
  await page.route(url=>url.pathname===feedPath, async route => {
    expect(new URL(route.request().url()).hostname).toMatch(/^(localhost|127\.0\.0\.1)$/);
    if (failNext) {
      failNext=false;
      failed++;
      await route.fulfill({status:503,headers:{"Retry-After":"5"},json:{error:"temporarily_unavailable"}});
      return;
    }
    if (!allowFixture) {
      await route.fulfill({status:200,json:{...original,generatedAt:new Date().toISOString()},headers:{Date:new Date().toUTCString()}});
      return;
    }
    const wire = structuredClone(fixture ??= liveFixture(original));
    wire.generatedAt = new Date().toISOString();
    if (requestGoal) {
      const firstField = wire.metadata.fields[0];
      const current = wire.matches.find(m => m.fieldId === firstField.id && m.status === "live")!;
      const goalHome = (current.liveHomeScore ?? 0) + 1;
      current.liveHomeScore = goalHome;
      recordedAt ??= wire.generatedAt;
      wire.goalTicker!.matches[current.id] = [{id:1,side:"home",home:goalHome,away:current.liveAwayScore ?? 0,recordedAt,elapsedSeconds:1}];
      goalDeliveries++;
    }
    await route.fulfill({ status: 200, json: wire, headers: { Date: new Date().toUTCString() } });
  });
  await page.goto("/admin/turniere/" + id + "/hallenanzeige");
  const board = page.locator("[data-hall-display]");
  await expect(board).toBeVisible();
  await expect(board.locator("[data-hall-field]")).toHaveCount(3);
  await expect(board.locator("[data-hall-kickoff]")).toHaveCount(3);
  const scheduled = await measure(page, true);
  expect(scheduled.horizontal).toBeLessThanOrEqual(2);
  expect(scheduled.clippedScores).toEqual([]);
  expect(scheduled.allCardsFit).toBe(true);
  expect(scheduled.vertical).toBeLessThanOrEqual(2);

  allowFixture=true;
  // The actual HallDisplay refresh transport consumes the isolated fixture.
  await expect(board.locator("[data-hall-score]")).toHaveCount(3, { timeout: 40_000 });
  await expect(board.locator("[data-hall-time-bar]")).toHaveCount(1);
  await expect(board.locator("[data-hall-next-match]")).toHaveCount(3);
  await expect(board.locator("[data-hall-sponsor]")).toHaveCount(1);
  await expect(board.locator("[data-hall-score]").nth(1)).toHaveText("10:12");
  await expect(board.locator("[data-hall-goal-banner]")).toHaveCount(0);
  const nextFirst = board.locator("[data-hall-next-match]").first();
  await expect(nextFirst.locator('[data-hall-team-number="1"]')).toHaveCount(1);
  await expect(nextFirst.locator('[data-hall-team-number="2"]')).toHaveCount(1);
  await page.evaluate(async () => { await document.fonts.ready; });
  mkdirSync(SHOTS, { recursive: true });

  for (const viewport of VIEWPORTS) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    const label = viewport.width + "x" + viewport.height;
    await expect.poll(async () => measure(page, viewport.landscape), { message: label }).toMatchObject({
      outside: [], clippedScores: [], allCardsFit: true, oneRow: true,
    });
    const fitted = await measure(page, viewport.landscape);
    expect(fitted.horizontal, label + " no horizontal scroll").toBeLessThanOrEqual(2);
    if (viewport.landscape) expect(fitted.vertical, label + " all fields fit without scrolling").toBeLessThanOrEqual(2);
    await page.screenshot({path: path.join(SHOTS, label + ".png")});
  }

  // A new, persisted goal appears in the next intercepted response only.
  // Never send a write or simulate a goal on the actual database.
  await page.setViewportSize({width:1920,height:1080});
  const goalRequestedAt=Date.now();
  requestGoal = true;
  const firstCard = board.locator("[data-hall-field]").first();
  await expect(firstCard.locator("[data-hall-goal-banner]")).toBeVisible({timeout:7_000});
  expect(Date.now()-goalRequestedAt).toBeLessThan(7_000);
  const firstGoalDelivery=goalDeliveries;
  await expect(board.locator("[data-hall-goal-active]")).toHaveCount(1);
  await expect(firstCard.locator("[data-hall-goal-sponsor]")).toHaveAttribute("data-hall-goal-sponsor","local-sponsor");
  await expect(firstCard.locator("[data-hall-score]")).toHaveText("2:0");
  await expect(board.locator("[data-hall-score]").nth(1)).toHaveText("10:12");
  await expect(board.locator("[data-hall-score]").nth(2)).toHaveText("1:0");
  await expect(board.locator("[data-hall-main-clock]")).toBeVisible();
  expect(await measure(page,true)).toMatchObject({outside:[],clippedScores:[],allCardsFit:true,oneRow:true});
  await page.screenshot({path:path.join(SHOTS,"goal-1920x1080.png")});
  await expect.poll(()=>goalDeliveries,{timeout:5_000}).toBeGreaterThan(firstGoalDelivery);
  await expect(firstCard.locator("[data-hall-goal-banner]")).toBeVisible();
  await expect(board.locator("[data-hall-main-clock]")).toHaveAttribute("data-hall-final-thirty","true",{timeout:20_000});
  await expect(board.locator("[data-hall-goal-banner]")).toHaveCount(0,{timeout:8000});
  const delivered = goalDeliveries;
  await expect.poll(()=>goalDeliveries,{timeout:25_000}).toBeGreaterThan(delivered);
  await expect(board.locator("[data-hall-goal-banner]")).toHaveCount(0);
  // A transient hall failure retains the three latest scores; viewer 429
  // is independently simulated and must not reach the hall transport.
  failNext=true;
  await expect.poll(()=>failed,{timeout:7_000}).toBe(1);
  await expect(board).toHaveAttribute("data-hall-feed-health","recovering");
  await expect(board.locator("[data-hall-main-clock]")).toHaveAttribute("data-hall-clock-estimated","true");
  await expect(board.getByText(/Verbindung gestört/)).toHaveCount(0);
  await expect(board.locator("[data-hall-score]")).toHaveCount(3);
  await expect(firstCard.locator("[data-hall-score]")).toHaveText("2:0");
  await expect(board).toHaveAttribute("data-hall-feed-health","fresh",{timeout:10_000});
  expect(spectatorRequests).toBe(0);
});


test("Hallenanzeige bridges a 20-second outage with a labelled countdown and recovers without reload", async ({page},info) => {
  test.skip(info.project.name !== "desktop-chromium", "isolated hall transport coverage");
  test.setTimeout(100_000);
  await page.setViewportSize({width:1920,height:1080});
  await login(page);
  await page.goto("/admin/turniere/"+SLUG+"/bearbeiten");
  const liveUrl=await page.locator("section").filter({hasText:"Smart Live & QR"}).locator("p.font-mono").first().textContent();
  const id=new URL(liveUrl!.trim()).pathname.split("/").at(-1)!;
  const path="/admin/turniere/"+id+"/hallenanzeige";
  const seed=await page.request.get(path+"/daten?voll=1");
  expect(seed.ok()).toBeTruthy();
  const fixture=liveFixture(await seed.json());
  // A started match with ample remaining time; no database writes.
  for(const match of fixture.matches.filter(m=>m.status==="live")) {
    match.actualStartedAt = new Date(Date.now()-60_000).toISOString();
  }
  let outage=false, forbidden=false, requests=0, lastGood=0;
  let publicRequests=0;
  await page.route("**/live/snapshot/**",route=>{publicRequests++;return route.fulfill({status:429,body:"rate limited"});});
  await page.route(url=>url.pathname===path+"/daten",async route=>{
    expect(new URL(route.request().url()).hostname).toMatch(/^(localhost|127\.0\.0\.1)$/);
    requests++;
    if(forbidden) return route.fulfill({status:401,json:{error:"invalid_access"}});
    if(outage) return route.fulfill({status:503,headers:{"Retry-After":"5"},json:{error:"temporarily_unavailable"}});
    lastGood=Date.now();
    return route.fulfill({status:200,json:{...fixture,generatedAt:new Date(lastGood).toISOString()},headers:{Date:new Date(lastGood).toUTCString()}});
  });
  await page.goto(path);
  const board=page.locator("[data-hall-display]");
  const clock=board.locator("[data-hall-main-clock]");
  await expect(board.locator("[data-hall-score]")).toHaveCount(3,{timeout:15_000});
  await expect(board).toHaveAttribute("data-hall-feed-health","fresh");
  const firstTime=await clock.textContent();
  outage=true;
  await expect(board).toHaveAttribute("data-hall-feed-health","recovering",{timeout:9000});
  await expect(clock).toHaveAttribute("data-hall-clock-estimated","true");
  await expect(board.getByText(/Verbindung gestört/)).toHaveCount(0);
  await expect(board).toHaveAttribute("data-hall-feed-health","delayed",{timeout:16_000});
  await expect(board.getByText(/Verbindung gestört/)).toBeVisible();
  await expect.poll(()=>Date.now()-lastGood,{timeout:25_000}).toBeGreaterThan(22_000);
  await expect(clock).toHaveText(/^\d+:\d{2}$/);
  await expect(clock).not.toHaveText(firstTime!);
  await expect(clock).toHaveAttribute("data-hall-clock-estimated","true");
  await expect(board.locator("[data-hall-time-bar]")).toHaveCount(1);
  await expect(board.locator("[data-hall-score]")).toHaveCount(3);
  const current=fixture.matches.find(m=>m.status==="live"&&m.fieldId===fixture.metadata.fields[0].id)!;
  current.liveHomeScore=3;
  outage=false;
  await expect(board).toHaveAttribute("data-hall-feed-health","fresh",{timeout:25_000});
  await expect(clock).not.toHaveAttribute("data-hall-clock-estimated","true");
  await expect(board.locator("[data-hall-score]").first()).toHaveText("3:0");
  await expect(board.getByText(/Verbindung gestört/)).toHaveCount(0);
  forbidden=true;
  await expect(board.getByText(/Zugang oder Turnier nicht verfügbar/)).toBeVisible({timeout:10_000});
  await expect(board.locator("[data-hall-score]")).toHaveCount(0);
  const stopped=requests;
  await page.waitForTimeout(3500);
  expect(requests).toBe(stopped);
  expect(publicRequests).toBe(0);
});


test("Hallenlink grants only the selected board in a fresh browser without an account", async ({page,browser}, info) => {
  test.skip(info.project.name !== "desktop-chromium", "isolated hall guest coverage");
  test.setTimeout(60_000);
  await login(page);
  await page.goto("/admin/turniere/"+SLUG+"/bearbeiten");
  const liveUrl = await page.locator("section").filter({hasText:"Smart Live & QR"}).locator("p.font-mono").first().textContent();
  const id = new URL(liveUrl!.trim()).pathname.split("/").at(-1)!;
  const origin = new URL(page.url()).origin;
  const hall = "/hallenanzeige/"+id;
  await page.goto("/admin/turniere/"+id+"/hallenlink");
  const link=await page.getByRole("link",{name:/Hallenanzeige ohne Anmeldung öffnen/}).getAttribute("href");
  expect(link).toMatch(new RegExp("^"+hall+"/zugang#v1\\."));
  const token=link!.split("#")[1];
  const ctx=await browser.newContext({baseURL:origin});
  try {
    const noAccess=await ctx.request.get(hall+"/daten?voll=1");
    expect(noAccess.status()).toBe(401);
    expect(await noAccess.json()).toEqual({error:"invalid_access"});
    const screen=await ctx.newPage();
    await screen.goto(hall);
    await expect(screen.getByText(/Kein gültiger Zugang/)).toBeVisible();
    await expect(screen.locator("[data-hall-display]")).toHaveCount(0);
    const header={"Origin":origin,"Content-Type":"text/plain"};
    const other="00000000-0000-4000-8000-000000000001";
    expect((await ctx.request.post("/hallenanzeige/"+other+"/session",{headers:header,data:token})).status()).toBe(401);
    expect((await ctx.request.post(hall+"/session",{headers:{...header,Origin:"https://example.invalid"},data:token})).status()).toBe(403);
    const tampered=token.slice(0,-1)+(token.endsWith("a")?"b":"a");
    expect((await ctx.request.post(hall+"/session",{headers:header,data:tampered})).status()).toBe(401);
    let publicRequests=0;
    await screen.route("**/live/snapshot/**",route=>{publicRequests++;return route.fulfill({status:429,body:"rate limited"});});
    await screen.goto(link!);
    await screen.waitForURL(url=>url.pathname===hall&&!url.hash);
    await expect(screen.locator("[data-hall-display] [data-hall-field]")).toHaveCount(3,{timeout:15_000});
    const cookies=await ctx.cookies();
    const cookie=cookies.find(c=>c.name==="vfl_hall_read");
    expect(cookie).toBeDefined();
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe("Strict");
    expect(cookie?.path).toBe(hall);
    expect(cookies.some(c=>c.name==="vfl_helper_session"||c.name.startsWith("sb-"))).toBe(false);
    const result=await ctx.request.get(hall+"/daten?voll=1");
    expect(result.status()).toBe(200);
    expect(result.headers()["cache-control"]).toContain("no-store");
    const snapshot:HallSnapshot=await result.json();
    expect(snapshot.tournamentId).toBe(id);
    expect(snapshot.metadata.fields).toHaveLength(3);
    expect(snapshot.metadata.teamMapEntries.length).toBeGreaterThan(0);
    expect((await ctx.request.get("/hallenanzeige/"+other+"/daten")).status()).toBe(401);
    expect((await ctx.request.get("/helper/tabelle/daten")).status()).toBe(401);
    const denied=await ctx.request.get("/admin/turniere/"+id+"/hallenanzeige/daten",{maxRedirects:0});
    expect([302,303,307,308,401,403]).toContain(denied.status());
    expect((await ctx.request.post(hall+"/daten",{data:{homeScore:99}})).status()).toBe(405);
    // Actual client transport, not a mock score update.
    await screen.reload();
    await expect(screen.locator("[data-hall-display] [data-hall-field]")).toHaveCount(3);
    const delta=await screen.waitForResponse(r=>new URL(r.url()).pathname===hall+"/daten",{timeout:12_000});
    expect(delta.status()).toBe(200);
    expect((await delta.json()).metadata).toBeUndefined();
    expect(publicRequests).toBe(0);
  } finally {await ctx.close();}
});


test("Hallenanzeige shows an 18-team table only between games and returns immediately to live fields", async ({page},info) => {
  test.skip(info.project.name !== "desktop-chromium", "local board acceptance");
  test.setTimeout(60_000);
  await page.setViewportSize({width:1920,height:1080});
  await login(page);
  await page.goto("/admin/turniere/"+SLUG+"/bearbeiten");
  const liveUrl=await page.locator("section").filter({hasText:"Smart Live & QR"}).locator("p.font-mono").first().textContent();
  const id=new URL(liveUrl!.trim()).pathname.split("/").at(-1)!;
  const feedPath="/admin/turniere/"+id+"/hallenanzeige/daten";
  const original:HallSnapshot=await (await page.request.get(feedPath+"?voll=1")).json();
  const fixture=liveFixture(original);
  const ids=Array.from({length:18},(_,i)=>"table-team-"+i);
  fixture.scoring=true;
  fixture.metadata.teamMapEntries=ids.map((teamId,i)=>[teamId,{id:teamId,label:"Testverein "+(i+1),clubName:"Testverein "+(i+1),teamName:"",logoUrl:logo(i)}]);
  fixture.metadata.standings={groups:[{id:null,name:"Ligaphase",memberIds:ids}],knockoutCutoff:16,matchesPerTeam:5};
  const template=fixture.matches.find(m=>m.status==="live")!;
  const endTime=()=>new Date().toISOString();
  let end=endTime();
  let running=false;
  fixture.matches=fixture.metadata.fields.flatMap((field,i)=>[
    {...template,id:"done-"+i,fieldId:field.id,homeApplicationId:ids[i*2],awayApplicationId:ids[i*2+1],homeExternalTeamId:null,awayExternalTeamId:null,phase:"group" as const,status:"completed" as const,homeScore:3,awayScore:1,actualEndedAt:end},
    {...template,id:"next-"+i,fieldId:field.id,homeApplicationId:ids[6+i*2],awayApplicationId:ids[7+i*2],homeExternalTeamId:null,awayExternalTeamId:null,phase:"group" as const,status:"scheduled" as const,homeScore:null,awayScore:null,actualEndedAt:null,actualStartedAt:null},
  ]);
  let calls=0;
  await page.route(url=>url.pathname===feedPath,async route=>{
    calls++;
    const wire=structuredClone(fixture);
    wire.generatedAt=endTime();
    for(const m of wire.matches){
      if(m.id.startsWith("done"))m.actualEndedAt=end;
      else if(running){m.status="live";m.actualStartedAt=endTime();m.liveHomeScore=0;m.liveAwayScore=0;}
    }
    await route.fulfill({status:200,json:wire,headers:{Date:new Date().toUTCString()}});
  });
  await page.goto("/admin/turniere/"+id+"/hallenanzeige");
  const table=page.locator("[data-hall-standings]");
  await expect(table).toBeVisible({timeout:10_000});
  await expect(table.locator("tbody tr")).toHaveCount(18);
  await expect(table.locator("[data-hall-qualification=provisional]")).toHaveCount(16);
  await expect(table.getByText(/vorläufiger/)).toBeVisible();
  expect(await table.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(2);
  await page.screenshot({path:path.join(SHOTS,"standings-18-teams.png")});
  await page.getByRole("button",{name:"Tabelle automatisch: An"}).click();
  await expect(table).toHaveCount(0);
  await expect(page.locator("[data-hall-field]")).toHaveCount(3);
  end=endTime();
  await page.getByRole("button",{name:"Tabelle automatisch: Aus"}).click();
  await expect(table).toBeVisible({timeout:7_000});
  running=true;
  await expect(table).toHaveCount(0,{timeout:7_000});
  await expect(page.locator("[data-hall-field]")).toHaveCount(3);
  expect(calls).toBeGreaterThan(1);
});
