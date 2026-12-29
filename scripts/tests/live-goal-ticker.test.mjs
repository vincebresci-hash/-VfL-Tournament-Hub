import test from "node:test";
import assert from "node:assert/strict";
import { goalTickerForMatch, goalTickerFieldSettings, goalSponsor, parseGoalTickerSnapshot } from "../../src/lib/live/goal-ticker.ts";
const settings = { animation:true,history:true,sponsor_mode:"main",sponsor_ids:[] };
const goal=(id,home,away,side="home")=>({id,home,away,side,recordedAt:"2026-12-28T15:00:00Z",elapsedSeconds:30});
const fixture=()=>parseGoalTickerSnapshot({settings,disabledFieldIds:["field-3"],fieldOverrides:{"field-2":{sponsor_mode:"fixed",sponsor_ids:["p"]}},matches:{"m1":[goal(1,1,0)],"m2":[goal(1,0,1,"away")],"m3":[goal(1,1,0)]}});
const partner=id=>({id,name:id,logoUrl:null,websiteUrl:null,description:null,sortOrder:0});
test("field scope and score consistency: no inferred or cross-field event",()=>{
  const snap=fixture();
  assert.equal(goalTickerForMatch(snap,"field-1","m1",1,0).length,1);
  assert.equal(goalTickerForMatch(snap,"field-2","m2",0,1).length,1);
  assert.equal(goalTickerForMatch(snap,"field-3","m3",1,0).length,0);
  assert.deepEqual(goalTickerForMatch(snap,"field-1","m1",2,0),[]);
  assert.deepEqual(goalTickerForMatch(snap,"field-1","unknown",1,0),[]);
});
test("main sponsor follows tournament; field override never changes other fields",()=>{
  const snap=fixture(), sponsors={mainSponsor:partner("main"),partners:[partner("p"),partner("p2")]};
  assert.equal(goalSponsor(goalTickerFieldSettings(snap,"field-1"),sponsors,0).id,"main");
  assert.equal(goalSponsor(goalTickerFieldSettings(snap,"field-1"),{...sponsors,mainSponsor:partner("new")},0).id,"new");
  assert.equal(goalSponsor(goalTickerFieldSettings(snap,"field-2"),sponsors,0).id,"p");
  assert.equal(goalSponsor({...settings,sponsor_mode:"rotate",sponsor_ids:["p","p2"]},sponsors,1).id,"p2");
  assert.equal(goalSponsor({...settings,sponsor_mode:"fixed",sponsor_ids:["unassigned"]},sponsors,0),null);
  assert.equal(goalSponsor({...settings,sponsor_mode:"none"},sponsors,0),null);
});
test("500 spectators deserialize identical cached events for 18 teams and three fields",()=>{
  const snapshot={teams:Array.from({length:18},(_,i)=>"team-"+i),ticker:fixture()};
  const wire=JSON.stringify(snapshot);
  for(let i=0;i<500;i++){
    const parsed=JSON.parse(wire);
    assert.equal(parsed.teams.length,18);
    const ticker=parseGoalTickerSnapshot(parsed.ticker);
    assert.equal(goalTickerForMatch(ticker,"field-1","m1",1,0).length,1);
    assert.equal(goalTickerForMatch(ticker,"field-2","m2",0,1).length,1);
    assert.equal(goalTickerForMatch(ticker,"field-3","m3",1,0).length,0);
  }
});
test("invalid or disabled snapshot fails closed",()=>{
  assert.equal(parseGoalTickerSnapshot(null),null);
  assert.equal(parseGoalTickerSnapshot({settings:{...settings,animation:false,history:false},disabledFieldIds:[],matches:{}}),null);
  assert.deepEqual(parseGoalTickerSnapshot({settings,disabledFieldIds:[],matches:{m:[{side:"fake"}]}}).matches,{});
});
