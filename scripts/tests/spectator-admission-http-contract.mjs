// Disposable HTTP/DB test with a separately started capped Next server.
import assert from "node:assert/strict";
import { loadLocalSupabaseEnv, createPgClient } from "../ci/inbox-sql/lib.mjs";
const url = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL??"");
assert.equal(url.protocol,"http:");assert.ok(["localhost","127.0.0.1"].includes(url.hostname));assert.equal(url.port,"54321");
assert.equal(process.env.INBOX_SQL_CI,"1");assert.ok(!process.env.SUPABASE_ACCESS_TOKEN);
const origin="http://localhost:3001";
const pg=createPgClient(loadLocalSupabaseEnv().dbUrl);
const request=(path,init={})=>fetch(origin+path,{redirect:"manual",...init});
const enter=(cookie,otherOrigin=origin)=>request("/live/einlass",{method:"POST",headers:{Origin:otherOrigin,"Content-Type":"application/x-www-form-urlencoded",...(cookie?{Cookie:cookie}:{})},body:"next=%2Flive"});
await pg.connect();
try {
  const page=await request("/live");
  assert.equal(page.status,303);assert.match(page.headers.get("location")??"",/\/live\/einlass/);
  const snapshot=await request("/live/snapshot/overview");
  assert.equal(snapshot.status,429);assert.equal(snapshot.headers.get("x-vfl-spectator-admission"),"required");
  assert.match(snapshot.headers.get("cache-control")??"",/no-store/);
  assert.equal((await request("/live/einlass")).status,200);
  assert.equal((await enter(null,"https://external.invalid")).status,403);
  const first=await enter();
  assert.equal(first.status,303);
  const cookie=(first.headers.get("set-cookie")??"").split(";")[0];
  assert.match(cookie,/^vfl_spectator_lease=/);assert.match(first.headers.get("set-cookie")??"",/HttpOnly/i);
  const tampered=cookie.slice(0,-1)+(cookie.endsWith("A")?"B":"A");
  assert.equal((await request("/live/snapshot/overview",{headers:{Cookie:tampered}})).status,429);
  // 49 additional distinct browser sessions. No real data read at admission.
  const cookies=[cookie];
  for(let i=0;i<49;i++){
    const response=await enter();
    assert.equal(response.status,303,"each free seat granted");
    const seat=(response.headers.get("set-cookie")??"").split(";")[0];
    assert.match(seat,/^vfl_spectator_lease=/);
    cookies.push(seat);
  }
  assert.equal(new Set(cookies).size,50);
  const full=await enter();assert.equal(full.status,429);assert.match(await full.text(),/Alle Plätze/);
  assert.equal((await pg.query("select count(*)::int as n from vfl_spectator_admission.leases")).rows[0].n,50);
  assert.equal((await enter(cookie)).status,303,"same valid cookie consumes no new seat");
  assert.equal((await request("/live/einlass",{method:"POST",headers:{Origin:origin,Cookie:cookie,"X-VfL-Spectator-Renew":"1"}})).status,204);
  const allowed=await request("/live/snapshot/00000000-0000-0000-0000-000000000000",{headers:{Cookie:cookie}});
  assert.equal(allowed.status,404,"valid lease reaches normal publication gate");
  assert.match(allowed.headers.get("cache-control")??"",/no-store/);
  // Real isolated HTTP load, not a production capacity claim. All 50 admitted
  // clients hit the shared snapshot while operational paths stay un-gated.
  const started=Date.now();
  const [results,admin,hall,helper]=await Promise.all([
    Promise.all(cookies.map(async seat=>{
      const response=await request("/live/snapshot/overview",{headers:{Cookie:seat}});
      const payload=await response.json();
      return {code:response.status,generatedAt:payload.generatedAt,cache:response.headers.get("cache-control")};
    })),
    request("/admin/login"),
    request("/hallenanzeige/00000000-0000-0000-0000-000000000000/daten"),
    request("/helper"),
  ]);
  assert.equal(results.length,50);
  assert.ok(results.every(x=>x.code===200 && typeof x.generatedAt==="string" && /no-store/.test(x.cache??"")),JSON.stringify(results));
  console.log("50 concurrent admitted local snapshots in "+(Date.now()-started)+" ms");
  for(const response of [admin,hall,helper]) {
    assert.notEqual(response.headers.get("x-vfl-spectator-admission"),"required");
    assert.doesNotMatch(response.headers.get("location")??"",/\/live\/einlass/);
    await response.arrayBuffer();
  }
  console.log("HTTP gate, signed cookie, full waiting page, 50 slots, no-store, admin isolation PASS");
} finally {
  await pg.query("delete from vfl_spectator_admission.leases");
  await pg.end();
}
