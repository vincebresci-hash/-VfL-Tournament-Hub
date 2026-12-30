import {test,expect} from "@playwright/test";
import {createClient} from "@supabase/supabase-js";
import {randomBytes,createHash} from "node:crypto";
import {mkdirSync} from "node:fs";

test("U16 pilot compact mobile controls and public scene display (localhost only)",async({page,browser},info)=>{
  test.skip(info.project.name!=="mobile-chromium","single isolated mobile scenario");
  test.skip(Date.now()>=Date.parse("2026-12-30T19:30:00Z"),"pilot expired");
  test.setTimeout(180_000);
  const url=new URL(process.env.NEXT_PUBLIC_SUPABASE_URL??"");
  if(url.protocol!=="http:"||!["localhost","127.0.0.1"].includes(url.hostname)||url.port!=="54321"||process.env.INBOX_SQL_CI!=="1"||process.env.SUPABASE_ACCESS_TOKEN)throw Error("Local isolation required");
  const opts={auth:{persistSession:false,autoRefreshToken:false}};
  const svc=createClient(url.href,process.env.SUPABASE_SERVICE_ROLE_KEY!,opts);
  const admin=createClient(url.href,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,opts);
  const id="77199b57-7b98-402a-ae66-229a1f93dc76";
  const suffix=randomBytes(4).toString("hex");
  let created=false;
  try {
    expect((await admin.auth.signInWithPassword({email:process.env.E2E_ADMIN_EMAIL!,password:process.env.E2E_ADMIN_PASSWORD!})).error).toBeNull();
    // The preceding DB contract can leave an unpublished synthetic tournament
    // because historical FK constraints prevent parent deletion. Reuse only
    // that explicitly identified local fixture; never touch any other row.
    const existing=await svc.from("tournaments").select("id,slug,live_published_at").eq("id",id).maybeSingle();
    expect(existing.error).toBeNull();
    if(existing.data){
      expect(existing.data.slug).toMatch(/^ci-match-center-[0-9a-f]+$/);
      expect(existing.data.live_published_at).toBeNull();
      expect((await svc.from("tournament_matches").delete().eq("tournament_id",id)).error).toBeNull();
      expect((await svc.from("tournaments").update({slug:"ci-match-center-mobile-"+suffix,name:"Pilot Mobile",live_published_at:new Date().toISOString()}).eq("id",id)).error).toBeNull();
    }else{
      expect((await svc.from("tournaments").insert({id,slug:"ci-match-center-mobile-"+suffix,name:"Pilot Mobile",age_group:"U16",date:"2026-12-30",competition_format:"groups-knockout",live_published_at:new Date().toISOString()})).error).toBeNull();
    }
    created=true;
    expect((await svc.from("tournament_goal_ticker_settings").upsert({tournament_id:id,animation:true,history:true,sponsor_mode:"none",sponsor_ids:[]})).error).toBeNull();
    const existingFields=await svc.from("tournament_fields").select("id").eq("tournament_id",id);
    expect(existingFields.error).toBeNull();
    let field:string;
    if(existingFields.data!.length===1)field=existingFields.data![0].id;
    else{
      expect(existingFields.data!.length).toBe(0);
      const f=await svc.from("tournament_fields").insert({tournament_id:id,name:"Pilot field",sort_order:1}).select("id").single();expect(f.error).toBeNull();field=f.data!.id;
    }
    expect((await svc.from("match_center_pilot_fields").upsert({field_id:field,enabled:false})).error).toBeNull();
    const roster=await svc.from("applications").select("id").eq("tournament_id",id).eq("status","accepted");expect(roster.error).toBeNull();
    let teams=roster.data!;
    if(teams.length===0){
      const clubs=await svc.from("clubs").select("id").limit(1);expect(clubs.error).toBeNull();
      const inserted=await svc.from("applications").insert(["A","B"].map(t=>({tournament_id:id,status:"accepted",contact_email:t+suffix+"@example.test",contact_first_name:t,team_name:"Pilot "+t,club_name:"Pilot",club_id:clubs.data![0].id}))).select("id");expect(inserted.error).toBeNull();teams=inserted.data!;
    }
    expect(teams.length).toBe(2);
    const m=await svc.from("tournament_matches").insert({tournament_id:id,field_id:field,home_application_id:teams[0].id,away_application_id:teams[1].id,scheduled_at:new Date().toISOString(),duration_minutes:10,status:"scheduled",phase:"group",sort_order:1}).select("id").single();expect(m.error).toBeNull();
    const token=randomBytes(32).toString("base64url");
    expect((await admin.rpc("issue_tournament_helper_token_multi",{p_tournament_id:id,p_field_ids:[field],p_label:"Pilot Mobile",p_token_hash:createHash("sha256").update(token).digest("hex"),p_expires_at:new Date(Date.now()+3600000).toISOString()})).error).toBeNull();
    await page.setViewportSize({width:390,height:844});
    await page.goto("/helper?token="+encodeURIComponent(token));await page.waitForURL(new RegExp("/helper/feld/"+field+"$"),{timeout:30_000});
    const section=page.getByRole("region",{name:"Optionale Spielszenen"});
    await expect(section.getByRole("button",{name:/Spielszenen Aus/})).toBeVisible();
    await expect(section.getByRole("button",{name:"Spielszenen aktivieren"})).toHaveCount(0);
    await section.getByRole("button",{name:/Spielszenen Aus/}).click();
    await section.getByRole("button",{name:"Spielszenen aktivieren"}).click();
    await expect(section.getByRole("button",{name:"Spielszenen ausschalten"})).toBeVisible();
    await page.getByRole("button",{name:"Spiel starten",exact:true}).click();
    await expect(page.getByRole("heading",{name:"Aktuelles Spiel"})).toBeVisible();
    await section.getByRole("button",{name:/Spielszenen An/}).click();
    await section.getByRole("button",{name:/: Chance$/}).first().click();
    await expect(section.getByRole("button",{name:/Letzte Szene zurücknehmen/})).toBeVisible();
    await expect(section.getByRole("button",{name:/: Großchance$/}).first()).toBeEnabled();
    await page.waitForTimeout(450);
    await section.getByRole("button",{name:/: Großchance$/}).first().click();
    await expect(section.getByRole("button",{name:/Letzte Szene zurücknehmen · Großchance/})).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBeTruthy();
    mkdirSync("e2e/screenshots",{recursive:true});
    await page.screenshot({path:"e2e/screenshots/u16-pilot-helper-mobile.png",fullPage:true});
    const spectator=await browser.newContext({viewport:{width:390,height:844}});
    try {
      const live=await spectator.newPage();await live.goto("/live/"+id);
      await expect(live.getByText("Spielverlauf",{exact:true})).toBeVisible();
      await live.getByText("Letzte Spielszenen",{exact:true}).click();
      await expect(live.getByText("Großchance",{exact:true})).toBeVisible();
      expect(await live.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBeTruthy();
      await live.screenshot({path:"e2e/screenshots/u16-pilot-live-mobile.png",fullPage:true});
      // A third scene must arrive on the already-open spectator page; no reload,
      // manual refresh, focus change or interaction with the spectator is needed.
      await expect(live.getByText("Abruf etwa alle 3 Sekunden",{exact:true})).toBeVisible();
      await expect(live.getByText("Freistoß",{exact:true})).toHaveCount(0);
      await section.getByRole("button",{name:/: Freistoß$/}).first().click();
      await expect(section.getByRole("button",{name:/Letzte Szene zurücknehmen · Freistoß/})).toBeVisible();
      await expect(live.getByText("Freistoß",{exact:true})).toBeVisible({timeout:25_000});
      await page.getByRole("button",{name:/Tor \+1$/}).first().click();
      await expect(live.locator('[data-goal-animation="true"]')).toBeVisible({timeout:25_000});
      await expect(live.getByText("Torverlauf · 1",{exact:true})).toBeVisible();
      await section.getByRole("button",{name:/Letzte Szene zurücknehmen/}).click();
      await expect(section.getByRole("button",{name:/Letzte Szene zurücknehmen · Großchance/})).toBeVisible();
    } finally {await spectator.close();}
    await section.getByRole("button",{name:/Letzte Szene zurücknehmen/}).click();
    await expect(section.getByRole("button",{name:/Letzte Szene zurücknehmen · Chance/})).toBeVisible();
  } finally {if(created){await svc.from("tournaments").update({live_published_at:null}).eq("id",id);await svc.from("tournaments").delete().eq("id",id);}}
});
