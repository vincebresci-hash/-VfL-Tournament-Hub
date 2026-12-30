// Offline regression: run the real snapshot module with a fake anonymous
// database and intentionally stale Data Cache. No network or real tournament.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { createFreshPublicationBatcher } from "../../src/lib/live/fresh-publication-batcher.ts";

const id="a1234567-1234-4234-8234-123456789abc";
const a="2026-12-29T02:00:00+00:00";
const b="2026-12-29T02:00:03+00:00";
const source=readFileSync(new URL("../../src/lib/db/public-live-snapshot.ts",import.meta.url),"utf8");
const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});

function createHarness(initial=a, matchCenter=null){
  let published=initial, failure=false, heavy=0, checks=0, pendingRead=null, pendingAuthorization=null;
  const modules={
    "server-only":{},
    "@/lib/live/fresh-publication-batcher":{createFreshPublicationBatcher},
    // Intentionally keep every cache entry, even after a simulated updateTag.
    "next/cache":{unstable_cache:(fn)=>{const entries=new Map();return (...args)=>{
      const key=JSON.stringify(args);
      if(!entries.has(key)) entries.set(key,fn(...args));
      return entries.get(key);
    };}},
    react:{cache:fn=>fn},
    "@/lib/supabase/server":{
      withAnonymousPublicRead:async fn=>fn(),
      createClient:async()=>({from:table=>{
        assert.equal(table,"tournaments");
        const query={
          select(column){assert.equal(column,"id, live_published_at");return query;},
          in(column,values){assert.equal(column,"id");assert.ok(values.includes(id));return query;},
          is(column,value){assert.equal(column,"archived_at");assert.equal(value,null);return query;},
          async not(column,operator,value){assert.equal(column,"live_published_at");assert.equal(operator,"is");assert.equal(value,null);checks++;const version=published;if(pendingAuthorization)await pendingAuthorization;return failure?{data:null,error:{message:"offline"}}:{data:version?[{id,live_published_at:version}]:[],error:null};},
        };
        return query;
      }}),
    },
    "@/lib/db/live-queries":{getLivePageDataForTournamentId:async()=>{
      heavy++;const version=published;
      if(pendingRead)await pendingRead;
      return version?{primary:{id,livePublishedAt:version},stage:{ready:true,fields:[]},league:{competitionFormat:"groups-knockout"},teamMap:new Map()}:null;
    }},
    "@/lib/db/live-message-queries":{listPublicForTournament:async()=>[]},
    "@/lib/partners/queries":{listTournamentSponsorsForSurface:async()=>({})},
    "@/lib/db/goal-ticker-queries":{getPublicGoalTickerSnapshot:async()=>null},
    "@/lib/db/match-center-queries":{getPublicMatchCenter:async()=>matchCenter},
    "@/lib/db/bambini-sponsor-queries":{getPublicBambiniSponsorSnapshot:async()=>null},
    "@/lib/schedule/tournament-navigation":{tournamentScoringEnabled:()=>true},
  };
  const exports={};
  runInNewContext(outputText,{exports,require:module=>{assert.ok(module in modules,module);return modules[module];},Date,Map});
  return {get:exports.getPublicLiveSnapshotById,publish:version=>{published=version;},fail:()=>{failure=true;},
    hold:()=>{let release;pendingRead=new Promise(resolve=>{release=resolve;});return ()=>{pendingRead=null;release();};},
    holdAuthorization:()=>{let release;pendingAuthorization=new Promise(resolve=>{release=resolve;});return ()=>{pendingAuthorization=null;release();};},
    counts:()=>({heavy,checks})};
}

test("warm data cache cannot bypass fresh publication; republish gets new generation",async()=>{
  const h=createHarness();
  assert.equal((await h.get(id)).data.primary.livePublishedAt,a);
  assert.equal((await h.get(id)).data.primary.livePublishedAt,a);
  assert.deepEqual(h.counts(),{heavy:1,checks:2});
  h.publish(null);
  assert.equal(await h.get(id),null);
  assert.equal(h.counts().heavy,1);
  h.publish(b);
  assert.equal((await h.get(id)).data.primary.livePublishedAt,b);
  assert.equal(h.counts().heavy,2);
  h.publish(null);
  assert.equal(await h.get(id),null);
});

test("in-flight old publication can finish but cannot refill new publication generation",async()=>{
  const h=createHarness();
  const release=h.hold();
  const old=h.get(id);
  await until(()=>h.counts().heavy===1);
  assert.equal(h.counts().heavy,1);
  h.publish(null);
  assert.equal(await h.get(id),null);
  h.publish(b);
  release();
  assert.equal((await old).data.primary.livePublishedAt,a);
  assert.equal((await h.get(id)).data.primary.livePublishedAt,b);
  assert.equal(h.counts().heavy,2);
});

test("database failure is unavailable, rather than returning cached public data",async()=>{
  const h=createHarness();
  await h.get(id);h.fail();
  await assert.rejects(h.get(id),/Public live publication unavailable/);
  assert.equal(await h.get("not-a-uuid"),null);
  assert.equal(h.counts().heavy,1);
});

async function until(predicate) {
  const end=Date.now()+1000;
  while (!predicate()) {
    if(Date.now()>end) throw Error("test condition timed out");
    await new Promise(resolve=>setTimeout(resolve,1));
  }
}

test("new request after withdrawal cannot join an already-dispatched authorization read",async()=>{
  const h=createHarness();
  // Warm the generation so the old read can return a cached snapshot.
  await h.get(id);
  const release=h.holdAuthorization();
  const old=h.get(id);
  await until(()=>h.counts().checks===2);
  h.publish(null);
  const newer=h.get(id);
  release();
  assert.equal((await old).data.primary.livePublishedAt,a);
  assert.equal(await newer,null);
  assert.equal(h.counts().checks,3);
  assert.equal(h.counts().heavy,1);
});


test("optional match center cannot bypass publication withdrawal through warm cache",async()=>{
  const pilot={enabled:true,fieldId:"f",matchId:"m",startedAt:a,events:[{id:"1",kind:"chance",side:"home",recordedAt:a}]};
  const h=createHarness(a,pilot);
  assert.equal((await h.get(id)).data.matchCenter.events.length,1);
  h.publish(null);
  assert.equal(await h.get(id),null);
  assert.equal(h.counts().heavy,1);
});
