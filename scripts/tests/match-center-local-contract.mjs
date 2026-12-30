// Disposable CI only, no remote access. The exact pilot ID is seeded solely in local Supabase.
import assert from "node:assert/strict";
import {randomBytes,randomUUID} from "node:crypto";
import {createClient} from "@supabase/supabase-js";
const url=new URL(process.env.NEXT_PUBLIC_SUPABASE_URL??"");
assert.equal(url.protocol,"http:");assert.ok(["localhost","127.0.0.1"].includes(url.hostname));assert.equal(url.port,"54321");
assert.equal(process.env.INBOX_SQL_CI,"1");assert.ok(!process.env.SUPABASE_ACCESS_TOKEN);
const opts={auth:{persistSession:false,autoRefreshToken:false}};
const svc=createClient(url.href,process.env.SUPABASE_SERVICE_ROLE_KEY,opts);
const anon=createClient(url.href,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,opts);
const admin=createClient(url.href,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,opts);
const ok=({data,error})=>{assert.equal(error,null,error?.message);return data;};
const id="77199b57-7b98-402a-ae66-229a1f93dc76";
const pub=()=>svc.rpc("match_center_public_snapshot",{p_tournament_id:id}).then(ok);
assert.ok((await anon.rpc("match_center_public_snapshot",{p_tournament_id:id})).error);
assert.ok((await anon.from("match_center_pilot_events").select("id")).error);
if(Date.now()>=Date.parse("2026-12-30T19:30:00Z")){
  assert.equal(await pub(),null);
  console.log("Expired pilot and anon-denial PASS; operational window closed.");
  process.exit(0);
}
const suffix=randomBytes(4).toString("hex");
let created=false;
try {
  ok(await admin.auth.signInWithPassword({email:process.env.E2E_ADMIN_EMAIL,password:process.env.E2E_ADMIN_PASSWORD}));
  ok(await svc.from("tournaments").insert({id,slug:"ci-match-center-"+suffix,name:"Isolated pilot",age_group:"U16",date:"2026-12-30",competition_format:"groups-knockout",live_published_at:new Date().toISOString()}));created=true;
  const field=ok(await svc.from("tournament_fields").insert({tournament_id:id,name:"Pilot field",sort_order:1}).select("id").single()).id;
  ok(await svc.from("match_center_pilot_fields").insert({field_id:field}));
  const tokenHash=randomBytes(32).toString("hex"),sessionHash=randomBytes(32).toString("hex");
  const issued=ok(await admin.rpc("issue_tournament_helper_token_multi",{p_tournament_id:id,p_field_ids:[field],p_label:"Pilot test",p_token_hash:tokenHash,p_expires_at:new Date(Date.now()+3600000).toISOString()}));
  ok(await svc.rpc("exchange_tournament_helper_token",{p_token_hash:tokenHash,p_session_hash:sessionHash,p_session_ttl_seconds:1800}));
  const args={p_session_hash:sessionHash,p_field_id:field};
  let epoch=null;
  const action=(operation,match=null,event=null,kind=null,side=null)=>svc.rpc("match_center_helper_action",{...args,p_match_id:match,p_expected_started_at:epoch,p_operation:operation,p_event_id:event,p_kind:kind,p_side:side});
  assert.equal(ok(await svc.rpc("match_center_helper_snapshot",args)).enabled,false);
  assert.equal(await pub(),null);
  assert.ok((await svc.rpc("match_center_helper_action",{...args,p_field_id:randomUUID(),p_match_id:null,p_expected_started_at:null,p_operation:"enable",p_event_id:null,p_kind:null,p_side:null})).error);
  assert.equal(ok(await action("enable")).enabled,true);
  const club=ok(await svc.from("clubs").select("id").limit(1))[0].id;
  const teams=ok(await svc.from("applications").insert(["A","B"].map(t=>({tournament_id:id,status:"accepted",contact_email:t+suffix+"@example.test",contact_first_name:t,team_name:t,club_name:"Pilot",club_id:club}))).select("id"));
  const match=ok(await svc.from("tournament_matches").insert({tournament_id:id,field_id:field,home_application_id:teams[0].id,away_application_id:teams[1].id,scheduled_at:new Date().toISOString(),duration_minutes:10,status:"scheduled",phase:"group",sort_order:1}).select("id").single()).id;
  assert.ok((await action("add",match,randomUUID(),"corner","home")).error);
  ok(await svc.from("tournament_matches").update({status:"live",actual_started_at:new Date().toISOString(),live_home_score:0,live_away_score:0}).eq("id",match));
  const readMatch=()=>svc.from("tournament_matches").select("row_version,live_home_score,live_away_score,status,actual_started_at").eq("id",match).single().then(ok);
  const before=await readMatch(),event=randomUUID();epoch=before.actual_started_at;
  const a=await Promise.all([action("add",match,event,"chance","home"),action("add",match,event,"chance","home")]);
  assert.ok(a.every(x=>!x.error));assert.equal((await pub()).events.length,1);
  assert.ok((await action("undo",match,randomUUID())).error);
  assert.equal(ok(await action("undo",match,event)).events.length,0);
  assert.deepEqual(await readMatch(),before,"scoring row and version untouched");
  const second=randomUUID();ok(await action("add",match,second,"corner","away"));
  ok(await svc.from("tournaments").update({live_published_at:null}).eq("id",id));
  assert.equal(await pub(),null);
  ok(await svc.from("tournaments").update({live_published_at:new Date().toISOString()}).eq("id",id));
  ok(await svc.from("tournament_matches").update({actual_started_at:new Date(Date.now()+1000).toISOString()}).eq("id",match));
  assert.equal((await pub()).events.length,0,"old match epoch hidden");
  assert.ok((await action("add",match,randomUUID(),"chance","home")).error,"stale match epoch rejected");
  ok(await action("disable"));assert.equal(await pub(),null);
  ok(await admin.rpc("revoke_tournament_helper_token",{p_token_id:issued.token_id}));
  assert.ok((await action("enable")).error);
  console.log("Match center pilot RPC, scope, idempotency, undo, publication, reset and scoring isolation PASS");
} finally {
  if(created){await svc.from("tournaments").update({live_published_at:null}).eq("id",id);await svc.from("tournaments").delete().eq("id",id);}
}
