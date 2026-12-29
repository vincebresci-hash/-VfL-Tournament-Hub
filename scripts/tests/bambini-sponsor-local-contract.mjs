// Disposable CI Supabase only; tests real RPCs, RLS and field/session isolation.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
const url=process.env.NEXT_PUBLIC_SUPABASE_URL??"";
const parsed=new URL(url);
assert.equal(parsed.protocol,"http:");
assert.ok(["localhost","127.0.0.1"].includes(parsed.hostname));
assert.equal(parsed.port,"54321");
assert.equal(process.env.INBOX_SQL_CI,"1");
assert.ok(!process.env.SUPABASE_ACCESS_TOKEN);
const opts={auth:{persistSession:false,autoRefreshToken:false}};
const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const service=createClient(url,process.env.SUPABASE_SERVICE_ROLE_KEY,opts);
const anon=createClient(url,key,opts);
const admin=createClient(url,key,opts);
const suffix=randomBytes(4).toString("hex");
const unwrap=({data,error})=>{assert.equal(error,null,error?.message);return data;};
const ids=[];
const partners=[];
try {
  unwrap(await admin.auth.signInWithPassword({email:process.env.E2E_ADMIN_EMAIL,password:process.env.E2E_ADMIN_PASSWORD}));
  const date=new Date(Date.now()+7*86400000).toISOString().slice(0,10);
  const own=unwrap(await service.from("tournaments").insert({slug:"contract-bambini-"+suffix,name:"Isolated Bambini sponsor contract",age_group:"U7",date,competition_format:"bambini",live_published_at:new Date().toISOString()}).select("id").single());
  ids.push(own.id);
  const scoring=unwrap(await service.from("tournaments").insert({slug:"contract-scoring-"+suffix,name:"Isolated scoring contract",age_group:"U13",date,competition_format:"groups-knockout",live_published_at:new Date().toISOString()}).select("id").single());
  ids.push(scoring.id);
  const fields=unwrap(await service.from("tournament_fields").insert([1,2,3].map((n)=>({tournament_id:own.id,name:"Feld "+n,sort_order:n}))).select("id,sort_order"));
  fields.sort((a,b)=>a.sort_order-b.sort_order);
  const [a,b,c]=fields.map(f=>f.id);
  const other=unwrap(await service.from("tournament_fields").insert({tournament_id:scoring.id,name:"Fremdes Feld",sort_order:1}).select("id").single()).id;
  for (const n of ["Main","Second","Outside"]) {
    const p=unwrap(await service.from("partners").insert({name:"Contract "+n+" "+suffix,is_active:true}).select("id").single()); partners.push(p.id);
  }
  unwrap(await service.from("tournament_partners").insert([
    {tournament_id:own.id,partner_id:partners[0],role:"main",show_live:true,sort_order:0},
    {tournament_id:own.id,partner_id:partners[1],role:"partner",show_live:true,sort_order:1},
  ]));
  const snapshot=()=>anon.rpc("get_public_bambini_sponsor_snapshot",{p_tournament_id:own.id}).then(unwrap);
  const initial=await snapshot();
  assert.equal(Object.keys(initial.fields).length,3);
  assert.equal(initial.fields[a].autoStart,true);
  assert.equal(initial.fields[a].sponsorId,null);
  assert.equal(unwrap(await anon.rpc("get_public_bambini_sponsor_snapshot",{p_tournament_id:scoring.id})),null);
  const tokenHash=randomBytes(32).toString("hex"), sessionHash=randomBytes(32).toString("hex");
  const issued=unwrap(await admin.rpc("issue_tournament_helper_token_multi",{p_tournament_id:own.id,p_field_ids:[a,b],p_label:"Contract "+suffix,p_token_hash:tokenHash,p_expires_at:new Date(Date.now()+3600000).toISOString()}));
  unwrap(await service.rpc("exchange_tournament_helper_token",{p_token_hash:tokenHash,p_session_hash:sessionHash,p_session_ttl_seconds:1800}));
  const args=field=>({p_session_hash:sessionHash,p_field_id:field});
  assert.equal(unwrap(await service.rpc("helper_get_bambini_sponsor",args(a))).autoStart,true);
  assert.ok((await anon.rpc("helper_present_bambini_sponsor",args(a))).error,"anon RPC forbidden");
  assert.ok((await anon.from("tournament_bambini_sponsor_fields").insert({field_id:c})).error,"anon write forbidden");
  assert.ok((await service.rpc("helper_present_bambini_sponsor",args(c))).error,"ungranted field forbidden");
  assert.ok((await service.rpc("helper_present_bambini_sponsor",args(other))).error,"cross-tournament field forbidden");
  const save=(field,enabled,sponsor)=>service.rpc("helper_save_bambini_sponsor",{...args(field),p_enabled:enabled,p_auto_start:true,p_auto_half:false,p_auto_break:true,p_sponsor_id:sponsor});
  assert.ok((await save(b,true,partners[2])).error,"unassigned sponsor forbidden");
  unwrap(await save(b,true,partners[1]));
  const results=await Promise.all([service.rpc("helper_present_bambini_sponsor",args(a)),service.rpc("helper_present_bambini_sponsor",args(a))]);
  const values=results.map(unwrap);
  assert.equal(values.filter(v=>v.ok).length,1,"atomic duplicate prevention");
  assert.ok(values.some(v=>v.reason==="cooldown"));
  assert.equal(unwrap(await service.rpc("helper_present_bambini_sponsor",args(b))).ok,true);
  const confirmed=await snapshot();
  assert.equal(confirmed.fields[b].sponsorId,partners[1]);
  assert.equal(confirmed.fields[b].autoHalf,false);
  assert.equal(confirmed.fields[a].sponsorId,null);
  assert.ok(confirmed.fields[a].manualAt);
  assert.ok(confirmed.fields[b].manualAt);
  assert.equal(confirmed.fields[c].manualAt,null);
  unwrap(await save(b,false,partners[1]));
  assert.equal((await snapshot()).fields[b].manualAt,null);
  assert.equal(unwrap(await service.rpc("helper_present_bambini_sponsor",args(b))).reason,"disabled");
  unwrap(await save(b,true,partners[1]));
  assert.equal((await snapshot()).fields[b].manualAt,null,"old event cannot revive");
  assert.equal(unwrap(await service.rpc("helper_present_bambini_sponsor",args(b))).reason,"cooldown","config does not bypass cooldown");
  unwrap(await admin.rpc("revoke_tournament_helper_token",{p_token_id:issued.token_id}));
  assert.ok((await service.rpc("helper_present_bambini_sponsor",args(a))).error,"revoked session forbidden");
  unwrap(await service.from("tournaments").update({live_published_at:null}).eq("id",own.id));
  assert.equal(await snapshot(),null,"unpublished tournament not readable");
  console.log("Bambini sponsor RPC/RLS/field isolation/cooldown contract PASS");
} finally {
  // All fixtures are local and unique to this CI run; remove them before other E2E scenarios.
  for(const id of ids) {
    await service.from("tournaments").update({live_published_at:null}).eq("id",id);
    await service.from("tournaments").delete().eq("id",id);
  }
  for(const id of partners) await service.from("partners").delete().eq("id",id);
}
