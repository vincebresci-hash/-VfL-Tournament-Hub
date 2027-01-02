// Offline regression: run the real snapshot module with a fake anonymous
// database and intentionally stale Data Cache. No network or real tournament.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { AsyncLocalStorage } from "node:async_hooks";
import ts from "typescript";
import { isPilotTournament, PILOT_TOURNAMENT_ID, PILOT_EXPIRES_AT } from "../../src/lib/live/smart-match-center.ts";
import { createFreshPublicationBatcher } from "../../src/lib/live/fresh-publication-batcher.ts";

const id="a1234567-1234-4234-8234-123456789abc";
const a="2026-12-29T02:00:00+00:00";
const b="2026-12-29T02:00:03+00:00";
const source=readFileSync(new URL("../../src/lib/db/public-live-snapshot.ts",import.meta.url),"utf8");
const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});

function createHarness(initial=a, matchCenter=null, tournamentId=id, {scoring=true, sponsorFailure=false, messageFailure=false}={}){
  let now=Date.parse("2026-12-30T14:00:00Z");
  class HarnessDate extends Date { static now(){return now;} }
  let published=initial, failure=false, heavy=0, checks=0, pendingRead=null, pendingAuthorization=null;
  let overviewReads=0, sponsorReads=0;
  const scope=anonymousScope(async url=>({status:(url==="sponsors" && sponsorFailure || url==="messages" && messageFailure)?503:200}));
  const sponsors={mainSponsor:{id:"main",name:"Test partner",logoUrl:"https://example.test/main.png"},partners:[{id:"field",name:"Field partner",logoUrl:"https://example.test/field.png"}]};
  const ticker={settings:{animation:true,history:true,sponsor_mode:"main",sponsor_ids:[]},disabledFieldIds:[],fieldOverrides:{f:{sponsor_mode:"fixed",sponsor_ids:["field"]}},matches:{}};
  const modules={
    "server-only":{},
    "@/lib/live/fresh-publication-batcher":{createFreshPublicationBatcher},
    "@/lib/live/smart-match-center":{isPilotTournament},
    // Intentionally keep every cache entry, even after a simulated updateTag.
    "next/cache":{unstable_cache:(fn)=>{const entries=new Map();return (...args)=>{
      const key=JSON.stringify(args);
      if(!entries.has(key)) entries.set(key,fn(...args));
      return entries.get(key);
    };}},
    react:{cache:fn=>fn},
    "@/lib/supabase/server":{
      withAnonymousPublicRead:scope.withAnonymousPublicRead,
      createClient:async()=>({from:table=>{
        assert.equal(table,"tournaments");
        const query={
          select(column){assert.equal(column,"id, live_published_at");return query;},
          in(column,values){assert.equal(column,"id");assert.ok(values.includes(tournamentId));return query;},
          is(column,value){assert.equal(column,"archived_at");assert.equal(value,null);return query;},
          async not(column,operator,value){assert.equal(column,"live_published_at");assert.equal(operator,"is");assert.equal(value,null);checks++;const version=published;if(pendingAuthorization)await pendingAuthorization;return failure?{data:null,error:{message:"offline"}}:{data:version?[{id:tournamentId,live_published_at:version}]:[],error:null};},
        };
        return query;
      }}),
    },
    "@/lib/db/live-queries":{getLivePageData:async()=>{overviewReads++;return {primary:published?{id:tournamentId,livePublishedAt:published}:null,stage:published?{ready:true,fields:[]}:null,league:{competitionFormat:"groups-knockout"},teamMap:new Map()};},getLivePageDataForTournamentId:async()=>{
      heavy++;const version=published;
      if(pendingRead)await pendingRead;
      return version?{primary:{id:tournamentId,livePublishedAt:version},stage:{ready:true,fields:[]},league:{competitionFormat:"groups-knockout"},teamMap:new Map()}:null;
    }},
    "@/lib/db/live-message-queries":{listPublicForTournament:async()=>{await (await scope.createClient()).fetch("messages");return [{id:"public-message",expiresAt:null}];}},
    "@/lib/partners/queries":{listTournamentSponsorsForSurface:async (target,surface)=>{assert.equal(target,tournamentId);assert.equal(surface,"live");sponsorReads++;await (await scope.createClient()).fetch("sponsors");return sponsors;}},
    "@/lib/db/goal-ticker-queries":{getPublicGoalTickerSnapshot:async()=>ticker},
    "@/lib/db/match-center-queries":{getPublicMatchCenter:async()=>matchCenter},
    "@/lib/db/bambini-sponsor-queries":{getPublicBambiniSponsorSnapshot:async()=>null},
    "@/lib/schedule/tournament-navigation":{tournamentScoringEnabled:()=>scoring},
  };
  const exports={};
  runInNewContext(outputText,{exports,require:module=>{assert.ok(module in modules,module);return modules[module];},Date:HarnessDate,Map});
  return {get:exports.getPublicLiveSnapshotById,overview:exports.getPublicLiveOverviewSnapshot,overviewCounts:()=>({overviewReads,sponsorReads}),advance:ms=>{now+=ms;},setTime:ms=>{now=ms;},publish:version=>{published=version;},fail:()=>{failure=true;},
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


test("fast pilot shares three-second buckets but never bypasses withdrawal or expiry",async()=>{
  const h=createHarness(a,null,PILOT_TOURNAMENT_ID);
  await h.get(PILOT_TOURNAMENT_ID);
  h.advance(2999);await h.get(PILOT_TOURNAMENT_ID);
  assert.deepEqual(h.counts(),{heavy:1,checks:2});
  h.advance(1);await h.get(PILOT_TOURNAMENT_ID);
  assert.deepEqual(h.counts(),{heavy:2,checks:3});
  h.setTime(Date.parse(PILOT_EXPIRES_AT));await h.get(PILOT_TOURNAMENT_ID);
  h.advance(3000);await h.get(PILOT_TOURNAMENT_ID);
  assert.deepEqual(h.counts(),{heavy:3,checks:5});
  h.publish(null);assert.equal(await h.get(PILOT_TOURNAMENT_ID),null);
  assert.deepEqual(h.counts(),{heavy:3,checks:6});
});


test("regular live overview includes main and field sponsors with one shared read per bucket",async()=>{
  const h=createHarness();
  const [first,second]=await Promise.all([h.overview(),h.overview()]);
  for(const snapshot of [first,second]){
    assert.equal(snapshot.sponsors?.mainSponsor?.id,"main");
    assert.equal(snapshot.sponsors?.partners[0]?.id,"field");
    assert.equal(snapshot.data.goalTicker.fieldOverrides.f.sponsor_ids[0],"field");
  }
  await h.overview();
  assert.deepEqual(h.overviewCounts(),{overviewReads:1,sponsorReads:1});
  h.advance(30_000);await h.overview();
  assert.deepEqual(h.overviewCounts(),{overviewReads:2,sponsorReads:2});
});

test("overview sponsor failure does not hide the scoreboard",async()=>{
  const h=createHarness(a,null,id,{sponsorFailure:true});
  const snapshot=await h.overview();
  assert.equal(snapshot.data.primary.id,id);
  assert.equal(snapshot.sponsors,undefined);
  assert.equal(snapshot.data.goalTicker.settings.animation,true);
});

test("Bambini overview keeps sponsors and no-primary overview does not query sponsors",async()=>{
  const bambini=createHarness(a,null,id,{scoring:false});
  assert.equal((await bambini.overview()).sponsors?.mainSponsor?.id,"main");
  assert.equal((await bambini.overview()).data.goalTicker,null);
  const empty=createHarness(null);
  const snapshot=await empty.overview();
  assert.equal(snapshot.data.primary,null);
  assert.equal(empty.overviewCounts().sponsorReads,0);
});

/** Exercise the actual anonymous transport guard, including its per-scope
 * failure flag. No network, cookies, service role or production data. */
function loadModule(path, modules, globals={}) {
  const {outputText}=ts.transpileModule(readFileSync(new URL(path,import.meta.url),"utf8"),
    {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
  const exports={};
  runInNewContext(outputText,{exports,require:name=>{assert.ok(name in modules,name);return modules[name];},...globals});
  return exports;
}
function anonymousScope(fetchImpl, clientQueries=()=>({})) {
  return loadModule("../../src/lib/supabase/server.ts",{
    "@supabase/ssr":{createServerClient:()=>assert.fail("cookie client must never be used")},
    "@supabase/supabase-js":{createClient:(_url,_key,options)=>({
      fetch:options.global.fetch,...clientQueries(options.global.fetch)
    })},
    "node:async_hooks":{AsyncLocalStorage},
    "next/headers":{cookies:()=>assert.fail("cookies must never be accessed")},
    "@/lib/supabase/env":{getSupabasePublicConfig:()=>({url:"https://example.test",publishableKey:"anon"})},
    "@/lib/supabase/cookie-options":{},
  },{AbortController,AbortSignal,setTimeout,clearTimeout,fetch:fetchImpl});
}

test("actual anonymous guard isolates a handled optional 500, but rejects a handled mandatory 500",async()=>{
  const scope=anonymousScope(async url=>({status:url==="ok"?200:500}));
  const result=await scope.withAnonymousPublicRead(async()=>{
    const parent=await scope.createClient();
    await parent.fetch("ok");
    const optional=await scope.withAnonymousPublicRead(async()=>{
      const child=await scope.createClient();
      assert.notEqual(child,parent);
      await child.fetch("fail"); // caller swallowed the transport failure
      return "empty";
    }, 100).catch(()=>null);
    assert.equal(optional,null);
    assert.equal(await scope.createClient(),parent);
    return "scores";
  });
  assert.equal(result,"scores");
  await assert.rejects(scope.withAnonymousPublicRead(async()=>{
    await (await scope.createClient()).fetch("fail");
    return "incorrectly successful";
  }),/upstream unavailable/);
});

test("actual anonymous deadline aborts only the optional request",async()=>{
  const scope=anonymousScope((_url,{signal})=>new Promise((resolve,reject)=>{
    signal.addEventListener("abort",()=>reject(Error("timeout")),{once:true});
  }));
  await scope.withAnonymousPublicRead(async()=>{
    const parent=await scope.createClient();
    await assert.rejects(scope.withAnonymousPublicRead(async()=>{
      try { await (await scope.createClient()).fetch("slow"); } catch {}
      return null;
    },20),/upstream unavailable/);
    assert.equal(await scope.createClient(),parent);
  });
});

test("real guest hall query serves all three current scores when optional ticker returns 500/429 or times out",async()=>{
  const fieldIds=["f1","f2","f3"];
  const matches=fieldIds.map((field_id,i)=>({
    id:"m"+i,tournament_id:id,field_id,status:"live",phase:"group",
    duration_minutes:9,live_home_score:i,live_away_score:1,actual_started_at:a
  }));
  for (const failure of [500,429,"timeout",null]) {
    const scope=anonymousScope(async (url,{signal})=>{
      if(url==="ticker" && failure==="timeout") return new Promise((resolve,reject)=>{
        signal.addEventListener("abort",()=>reject(Error("timeout")),{once:true});
      });
      return {status:url==="ticker" && typeof failure==="number"?failure:200};
    },fetch=>({
      from:table=>{
        const q={select:()=>q,eq:()=>q,is:()=>q,not:()=>q,order:()=>q,
          abortSignal:()=>q,maybeSingle:()=>q,
          then:async(resolve,reject)=>{try{
            const response=await fetch(table);
            resolve({error:response.status>=400?{}:null,data:table==="tournaments"?
              {id,name:"Cup",competition_format:"champions-league",slug:"cup"}:matches});
          }catch(error){reject(error);}}
        };return q;
      },
      rpc:()=>({abortSignal:async()=>{
        const response=await fetch("ticker");
        return {error:response.status>=400?{}:null,data:{test:"ticker"}};
      }})
    }));
    const hall=loadModule("../../src/lib/db/hall-display-queries.ts",{
      "server-only":{}, "@/lib/supabase/server":scope,
      "@/lib/db/tournament-participants-queries":{},
      "@/lib/tournament-participants":{}, "@/lib/partners/queries":{},
      "@/lib/live/live-standings":{},
      "@/lib/live/goal-ticker":{parseGoalTickerSnapshot:data=>data},
      "@/lib/schedule/tournament-navigation":{tournamentScoringEnabled:()=>true},
    },{AbortSignal});
    const result=await hall.readGuestHallUpdate(id,false);
    assert.equal(result.matches.length,3);
    assert.equal(result.matches[2].liveHomeScore,2);
    assert.equal(result.goalTicker?.test??null,failure===null?"ticker":null);
  }
});

test("public ID snapshot does not discard scores if optional sponsors fail",async()=>{
  const h=createHarness(a,null,id,{sponsorFailure:true});
  const result=await h.get(id);
  assert.equal(result.data.primary.id,id);
  assert.equal(result.sponsors.mainSponsor,null);
  assert.equal(result.sponsors.partners.length,0);
  assert.equal(result.data.goalTicker.settings.animation,true);
});

test("public ID fallback keeps all core data when both optional sponsor and message transports fail",async()=>{
  const healthy=await createHarness().get(id);
  assert.equal(healthy.liveMessages[0].id,"public-message");
  const h=createHarness(a,null,id,{sponsorFailure:true,messageFailure:true});
  const snapshot=await h.get(id);
  assert.equal(snapshot.data.primary.id,id);
  assert.equal(snapshot.data.stage.ready,true);
  assert.equal(snapshot.liveMessages.length,0);
  assert.equal(snapshot.sponsors.mainSponsor,null);
  h.publish(null);
  assert.equal(await h.get(id),null);
});
