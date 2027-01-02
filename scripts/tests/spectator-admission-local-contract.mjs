// Disposable CI only, never against a real project.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { loadLocalSupabaseEnv, createPgClient } from "../ci/inbox-sql/lib.mjs";
const url=new URL(process.env.NEXT_PUBLIC_SUPABASE_URL??"");
assert.equal(url.protocol,"http:");assert.ok(["localhost","127.0.0.1"].includes(url.hostname));assert.equal(url.port,"54321");
assert.equal(process.env.INBOX_SQL_CI,"1");assert.ok(!process.env.SUPABASE_ACCESS_TOKEN);
const env=loadLocalSupabaseEnv(), pg=createPgClient(env.dbUrl);
const opts={auth:{persistSession:false,autoRefreshToken:false}};
const service=createClient(url.href,process.env.SUPABASE_SERVICE_ROLE_KEY,opts);
const anon=createClient(url.href,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,opts);
const call=(id,n=50)=>service.rpc("spectator_try_lease",{p_session_id:id,p_limit:n});
const unwrap=({data,error})=>{assert.equal(error,null,error?.message);return data;};
await pg.connect();
try {
  assert.deepEqual((await pg.query(`select
    has_function_privilege('anon','public.spectator_try_lease(uuid,integer)','EXECUTE') anon,
    has_function_privilege('authenticated','public.spectator_try_lease(uuid,integer)','EXECUTE') auth,
    has_function_privilege('service_role','public.spectator_try_lease(uuid,integer)','EXECUTE') svc,
    has_table_privilege('service_role','vfl_spectator_admission.leases','SELECT') direct_read,
    has_schema_privilege('anon','vfl_spectator_admission','USAGE') anon_schema`)).rows[0],
    {anon:false,auth:false,svc:true,direct_read:false,anon_schema:false});
  assert.ok((await anon.rpc("spectator_try_lease",{p_session_id:randomUUID(),p_limit:50})).error);
  assert.ok((await call(randomUUID(),500)).error,"stage capped");
  const pool=Array.from({length:75},()=>randomUUID());
  // Parallel burst is permitted to fail fast (busy). It must never oversubscribe.
  const burst=await Promise.all(pool.map(id=>call(id)));
  assert.ok(burst.every(r=>!r.error),burst.find(r=>r.error)?.error?.message);
  let live=(await pg.query("select session_id from vfl_spectator_admission.leases")).rows.map(r=>r.session_id);
  assert.ok(live.length>0&&live.length<=50);
  for(const id of pool) {
    if(live.length===50) break;
    if(live.includes(id)) continue;
    assert.equal(unwrap(await call(id)).ok,true);
    live.push(id);
  }
  assert.equal(live.length,50);
  assert.equal(unwrap(await call(randomUUID())).reason,"full");
  assert.equal(unwrap(await call(live[0])).ok,true,"same session renews even at cap");
  assert.equal((await pg.query("select count(*)::int as n from vfl_spectator_admission.leases")).rows[0].n,50);
  await pg.query("update vfl_spectator_admission.leases set expires_at=clock_timestamp()-interval '1 second' where session_id=$1",[live[0]]);
  assert.equal(unwrap(await call(randomUUID())).ok,true,"expired slot reclaimed");
  assert.equal((await pg.query("select count(*)::int as n from vfl_spectator_admission.leases")).rows[0].n,50);
  assert.equal(unwrap(await call(randomUUID())).reason,"full");
  console.log("Spectator lease global 50, concurrent requests, expiry/reuse, service-only ACL PASS");
} finally {
  await pg.query("delete from vfl_spectator_admission.leases");
  await pg.end();
}
