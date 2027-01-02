// Strictly disposable CI. Real helper RPC, auth scope, shared start timestamp,
// transaction rollback, cron execution, paused/extended clocks, scoring isolation.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { loadLocalSupabaseEnv, createPgClient } from "../ci/inbox-sql/lib.mjs";
const url=new URL(process.env.NEXT_PUBLIC_SUPABASE_URL??"");
assert.equal(url.protocol,"http:");
assert.ok(["localhost","127.0.0.1"].includes(url.hostname));
assert.equal(url.port,"54321");
assert.equal(process.env.INBOX_SQL_CI,"1");
assert.ok(!process.env.SUPABASE_ACCESS_TOKEN);
const env=loadLocalSupabaseEnv();
const pg=createPgClient(env.dbUrl);
const opts={auth:{persistSession:false,autoRefreshToken:false}};
const service=createClient(url.href,process.env.SUPABASE_SERVICE_ROLE_KEY,opts);
const anon=createClient(url.href,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,opts);
const admin=createClient(url.href,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,opts);
const suffix=randomBytes(4).toString("hex");
const unwrap=({data,error})=>{assert.equal(error,null,error?.message);return data;};
const ids=[];
const clubs=[];
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let connected=false;
try {
  await pg.connect(); connected=true;
  const job=await pg.query("select active,schedule from cron.job where jobname='vfl-bambini-auto-finish'");
  assert.equal(job.rows.length,1,"real pg_cron job installed");
  assert.equal(job.rows[0].active,true);
  assert.equal(job.rows[0].schedule,"10 seconds");
  const perms=await pg.query(`select has_function_privilege('anon','public.helper_start_matches_together(text,uuid[],integer[])','EXECUTE') anon,
    has_function_privilege('authenticated','public.helper_start_matches_together(text,uuid[],integer[])','EXECUTE') auth,
    has_function_privilege('service_role','public.helper_start_matches_together(text,uuid[],integer[])','EXECUTE') svc,
    has_schema_privilege('service_role','vfl_match_clock','USAGE') cron_svc`);
  assert.deepEqual(perms.rows[0],{anon:false,auth:false,svc:true,cron_svc:false});
  unwrap(await admin.auth.signInWithPassword({email:process.env.E2E_ADMIN_EMAIL,password:process.env.E2E_ADMIN_PASSWORD}));
  const club=unwrap(await service.from("clubs").insert({name:"Clock Contract "+suffix}).select("id").single());
  clubs.push(club.id);
  async function fixture(mode,fieldCount) {
    const name="clock-"+mode+"-"+suffix;
    const tournament=unwrap(await service.from("tournaments").insert({
      slug:name,name,age_group:mode==="bambini"?"U7":"U13",date:new Date().toISOString().slice(0,10),
      competition_format:mode,live_published_at:new Date().toISOString(),max_teams:fieldCount*2,allow_multiple_teams:true,
      ...(mode==="champions-league"?{league_matches_per_team:1,knockout_cutoff:4}:{}),
    }).select("id").single());
    ids.push(tournament.id);
    const fields=unwrap(await service.from("tournament_fields").insert(Array.from({length:fieldCount},(_,i)=>({tournament_id:tournament.id,name:"Feld "+(i+1),sort_order:i}))).select("id,sort_order")).sort((a,b)=>a.sort_order-b.sort_order);
    const teams=unwrap(await service.from("applications").insert(Array.from({length:fieldCount*2},(_,i)=>({
      tournament_id:tournament.id,status:"accepted",contact_email:name+"-"+i+"@example.test",contact_first_name:"Clock "+i,team_name:"Team "+i,club_name:"Clock Contract "+suffix,club_id:club.id,
    }))).select("id"));
    const slot=new Date(Date.now()+3600000).toISOString();
    const next=new Date(Date.now()+7200000).toISOString();
    const matches=unwrap(await service.from("tournament_matches").insert([
      ...fields.map((f,i)=>({tournament_id:tournament.id,field_id:f.id,home_application_id:teams[i*2].id,away_application_id:teams[i*2+1].id,scheduled_at:slot,duration_minutes:5,status:"scheduled",phase:"group",sort_order:i})),
      {tournament_id:tournament.id,field_id:fields[0].id,home_application_id:teams[0].id,away_application_id:teams[2].id,scheduled_at:next,duration_minutes:5,status:"scheduled",phase:"group",sort_order:fieldCount},
    ]).select("id,field_id,sort_order,row_version")).sort((a,b)=>a.sort_order-b.sort_order);
    const tokenHash=randomBytes(32).toString("hex"),sessionHash=randomBytes(32).toString("hex");
    const allowed=fields.slice(0,Math.min(3,fieldCount)).map(f=>f.id);
    const token=unwrap(await admin.rpc("issue_tournament_helper_token_multi",{p_tournament_id:tournament.id,p_field_ids:allowed,p_label:name,p_token_hash:tokenHash,p_expires_at:new Date(Date.now()+3600000).toISOString()}));
    unwrap(await service.rpc("exchange_tournament_helper_token",{p_token_hash:tokenHash,p_session_hash:sessionHash,p_session_ttl_seconds:1800}));
    return {id:tournament.id,fields,matches,sessionHash,token:token.token_id};
  }
  const b=await fixture("bambini",4);
  const c=await fixture("groups-knockout",2);
  const args=(f,ms=f.matches.slice(0,Math.min(3,f.fields.length)))=>({p_session_hash:f.sessionHash,p_match_ids:ms.map(m=>m.id),p_expected_row_versions:ms.map(m=>m.row_version)});
  const call=(f,ms)=>service.rpc("helper_start_matches_together",args(f,ms));
  const read=async f=>unwrap(await service.from("tournament_matches").select("id,status,actual_started_at,actual_ended_at,row_version,home_score,away_score,paused_at,pause_total_seconds").eq("tournament_id",f.id));
  const [a,p,z,outside,later]=b.matches;
  // Production ACL parity: service role has no direct table SELECT/UPDATE.
  // Temporary local transaction only; both ACL and trial match changes roll back.
  await pg.query("BEGIN");
  try {
    await pg.query("REVOKE SELECT, UPDATE ON public.tournaments, public.tournament_matches FROM service_role, PUBLIC");
    const acl=await pg.query(`select has_table_privilege('service_role','public.tournaments','SELECT') t_sel,
      has_table_privilege('service_role','public.tournaments','UPDATE') t_upd,
      has_table_privilege('service_role','public.tournament_matches','SELECT') m_sel,
      has_table_privilege('service_role','public.tournament_matches','UPDATE') m_upd,
      has_schema_privilege('anon','vfl_helper_batch','USAGE') anon_private,
      has_schema_privilege('authenticated','vfl_helper_batch','USAGE') auth_private,
      has_function_privilege('anon','vfl_helper_batch.start_matches_together(text,uuid[],integer[])','EXECUTE') anon_exec,
      has_function_privilege('authenticated','vfl_helper_batch.start_matches_together(text,uuid[],integer[])','EXECUTE') auth_exec`);
    assert.deepEqual(acl.rows[0],{t_sel:false,t_upd:false,m_sel:false,m_upd:false,anon_private:false,auth_private:false,anon_exec:false,auth_exec:false});
    await pg.query("SET LOCAL ROLE service_role");
    const strict=await pg.query("select public.helper_start_matches_together($1,$2::uuid[],$3::integer[]) as result",[b.sessionHash,[a.id,p.id,z.id],[a.row_version,p.row_version,z.row_version]]);
    assert.equal(strict.rows[0].result.ok,true,"batch succeeds under production-denied table ACL");
    await pg.query("RESET ROLE");
    const started=await pg.query("select status,actual_started_at from public.tournament_matches where id=any($1::uuid[])",[[a.id,p.id,z.id]]);
    assert.equal(started.rows.length,3);
    assert.ok(started.rows.every(m=>m.status==="live"));
    assert.equal(new Set(started.rows.map(m=>String(m.actual_started_at))).size,1);
  } finally { await pg.query("ROLLBACK"); }
  assert.ok((await read(b)).every(m=>m.status==="scheduled"),"local ACL trial rolled back cleanly");
  console.log("Production-denied table ACL, private guarded batch and identical start time PASS");

  assert.ok((await anon.rpc("helper_start_matches_together",args(b))).error);
  assert.ok((await call(b,[a,outside])).error,"ungranted field");
  assert.ok((await call(b,[a,c.matches[0]])).error,"different tournament");
  assert.ok((await call(b,[a,p,later])).error,"different kickoff");
  assert.ok((await call(b,[a,a])).error,"duplicate");
  const incomplete=await call(b,[p,z]);
  assert.match(incomplete.error?.message??"",/Incomplete simultaneous start cohort/,"missing first granted field rejected");
  assert.ok((await read(b)).every(m=>m.status==="scheduled"),"incomplete selection leaves all matches unchanged");
  assert.ok((await service.rpc("helper_start_matches_together",{...args(b),p_expected_row_versions:[a.row_version,p.row_version+1,z.row_version]})).error,"stale version");
  assert.ok((await read(b)).every(m=>m.status==="scheduled"),"invalid batch is atomic");
  const race=await Promise.all([call(b,[a,p,z]),call(b,[a,p,z])]);
  assert.equal(race.filter(r=>!r.error).length,1,"only one concurrent batch succeeds");
  let rows=await read(b);
  let live=rows.filter(m=>m.status==="live");
  assert.equal(live.length,3);
  assert.equal(new Set(live.map(m=>m.actual_started_at)).size,1,"same transaction timestamp");
  assert.ok(live.every(m=>m.row_version===b.matches.find(x=>x.id===m.id).row_version+1));
  assert.equal(rows.find(m=>m.id===outside.id).status,"scheduled");
  assert.equal(rows.find(m=>m.id===later.id).status,"scheduled");
  unwrap(await call(c,c.matches.slice(0,2)));
  // Verify genuine scheduler execution, not direct invocation. Backdate clocks
  // atomically in local fixture only. Match a due, p paused, z extended by pauses.
  await pg.query("BEGIN");
  await pg.query("update public.tournament_matches set actual_started_at=clock_timestamp()-interval '310 seconds' where id=any($1::uuid[])",[[a.id,p.id,z.id,...c.matches.slice(0,2).map(m=>m.id)]]);
  await pg.query("update public.tournament_matches set paused_at=clock_timestamp() where id=$1",[p.id]);
  await pg.query("update public.tournament_matches set pause_total_seconds=120 where id=$1",[z.id]);
  await pg.query("COMMIT");
  for(let i=0;i<20;i++){rows=await read(b);if(rows.find(m=>m.id===a.id).status==="completed")break;await wait(1000);}
  const ended=rows.find(m=>m.id===a.id);
  assert.equal(ended.status,"completed","cron must finish due match without browser or helper action");
  assert.equal(ended.home_score,null);assert.equal(ended.away_score,null);
  assert.equal(Date.parse(ended.actual_ended_at)-Date.parse(ended.actual_started_at),300000);
  assert.equal(ended.row_version,a.row_version+2);
  assert.equal(rows.find(m=>m.id===p.id).status,"live","paused never auto-finishes");
  assert.equal(rows.find(m=>m.id===z.id).status,"live","accumulated pauses extend deadline");
  assert.equal(rows.find(m=>m.id===later.id).status,"scheduled","no automatic next kickoff");
  assert.equal((await read(c)).filter(m=>m.status==="completed").length,0,"scoring tournaments unaffected");
  const audit=await pg.query("select actor_type,action from public.tournament_control_audit where entity_id=$1 and action='bambini_auto_finish'",[a.id]);
  assert.deepEqual(audit.rows,[{actor_type:"system",action:"bambini_auto_finish"}]);
  await wait(11000);
  assert.equal((await pg.query("select count(*)::int as n from public.tournament_control_audit where entity_id=$1 and action='bambini_auto_finish'",[a.id])).rows[0].n,1,"idempotent scheduler");
  unwrap(await admin.rpc("revoke_tournament_helper_token",{p_token_id:b.token}));
  assert.ok((await call(b,[a,p])).error,"revoked access rejected");
  console.log("Atomic multi-field start, permissions, cron auto-finish, pause and scoring isolation PASS");
  // Explicit opt-in group and Champions League clock contract. No production.
  const l=await fixture("champions-league",4);
  const g=await fixture(null,2);
  const settingArgs=f=>({p_tournament_id:f.id});
  const getSetting=f=>admin.rpc("get_group_auto_finish",settingArgs(f));
  const setSetting=(f,enabled)=>admin.rpc("set_group_auto_finish",{...settingArgs(f),p_enabled:enabled});
  for(const f of [l,g]){
    assert.equal(unwrap(await getSetting(f)).enabled,false,"scoring tournaments default OFF");
    assert.ok((await anon.rpc("set_group_auto_finish",{...settingArgs(f),p_enabled:true})).error);
    assert.ok((await service.rpc("set_group_auto_finish",{...settingArgs(f),p_enabled:true})).error);
    assert.equal(unwrap(await setSetting(f,true)).enabled,true);
    assert.equal(unwrap(await getSetting(f)).enabled,true);
  }
  assert.equal(unwrap(await getSetting(b)).reason,"bambini");
  assert.ok((await setSetting(b,false)).error,"existing Bambini policy unchanged");
  const [lDraw,lPaused,lMissing,lKo,lNext]=l.matches;
  const [gWin,gExtended,gNext]=g.matches;
  // Make a separate scheduled knockout row before matchday begins.
  await pg.query("update public.tournament_matches set phase='knockout',round='quarterfinal' where id=$1",[lKo.id]);
  unwrap(await call(l,[lDraw,lPaused,lMissing]));
  unwrap(await call(g,[gWin,gExtended]));
  assert.equal(unwrap(await getSetting(l)).reason,"live");
  assert.ok((await setSetting(l,false)).error,"cannot change setting during a live game");
  // Install results/clock times in a single local fixture transaction. A due
  // match without a persisted score, a paused game and any knockout stay live.
  await pg.query("BEGIN");
  await pg.query("update public.tournament_matches set actual_started_at=clock_timestamp()-interval '310 seconds' where id=any($1::uuid[])",[[lDraw.id,lPaused.id,lMissing.id,gWin.id,gExtended.id]]);
  await pg.query("update public.tournament_matches set live_home_score=2,live_away_score=2 where id=$1",[lDraw.id]);
  await pg.query("update public.tournament_matches set paused_at=clock_timestamp() where id=$1",[lPaused.id]);
  await pg.query("update public.tournament_matches set live_home_score=null,live_away_score=null where id=$1",[lMissing.id]);
  await pg.query("update public.tournament_matches set status='live',actual_started_at=clock_timestamp()-interval '310 seconds',live_home_score=1,live_away_score=1 where id=$1",[lKo.id]);
  await pg.query("update public.tournament_matches set live_home_score=3,live_away_score=1 where id=$1",[gWin.id]);
  await pg.query("update public.tournament_matches set pause_total_seconds=120 where id=$1",[gExtended.id]);
  await pg.query("COMMIT");
  for(let i=0;i<20;i++){
    if((await read(l)).find(m=>m.id===lDraw.id).status==="completed"&&(await read(g)).find(m=>m.id===gWin.id).status==="completed")break;
    await wait(1000);
  }
  let lr=await read(l),gr=await read(g);
  const ld=lr.find(m=>m.id===lDraw.id),gw=gr.find(m=>m.id===gWin.id);
  assert.deepEqual([ld.status,ld.home_score,ld.away_score],["completed",2,2],"CL draw official result");
  assert.deepEqual([gw.status,gw.home_score,gw.away_score],["completed",3,1],"classic league official result");
  assert.equal(Date.parse(ld.actual_ended_at)-Date.parse(ld.actual_started_at),300000);
  assert.equal(lr.find(m=>m.id===lPaused.id).status,"live");
  assert.equal(lr.find(m=>m.id===lMissing.id).status,"live","never invent a missing score");
  assert.equal(lr.find(m=>m.id===lKo.id).status,"live","KO remains manual");
  assert.equal(gr.find(m=>m.id===gExtended.id).status,"live","accumulated pauses extend deadline");
  assert.equal(lr.find(m=>m.id===lNext.id).status,"scheduled");
  assert.equal(gr.find(m=>m.id===gNext.id).status,"scheduled");
  assert.equal((await read(c)).filter(m=>m.status==="completed").length,0,"non-opted-in normal tournament unaffected");
  const groupAudit=await pg.query("select entity_id,actor_type from public.tournament_control_audit where action='group_auto_finish' and entity_id=any($1::uuid[])",[[lDraw.id,gWin.id]]);
  assert.equal(groupAudit.rows.length,2);
  assert.ok(groupAudit.rows.every(a=>a.actor_type==="system"));
  const priv=await pg.query("select has_table_privilege('authenticated','vfl_group_clock_settings.tournament_settings','SELECT') AS read, has_table_privilege('authenticated','vfl_group_clock_settings.tournament_settings','UPDATE') AS write,has_schema_privilege('anon','vfl_group_clock_settings','USAGE') AS anon_schema");
  assert.deepEqual(priv.rows[0],{read:false,write:false,anon_schema:false});
  console.log("Opt-in league scoring, official draws, paused/KO/missing scores and unchanged ACL PASS");

} finally {
  if(connected){try{await pg.query("ROLLBACK");}catch{}}
  for(const id of ids){
    await service.from("tournament_matches").delete().eq("tournament_id",id);
    await service.from("tournaments").update({live_published_at:null}).eq("id",id);
    await service.from("tournaments").delete().eq("id",id);
  }
  for(const id of clubs) await service.from("clubs").delete().eq("id",id);
  if(connected) await pg.end();
}
