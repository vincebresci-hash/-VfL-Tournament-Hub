import test from "node:test";
import assert from "node:assert/strict";
import {PILOT_TOURNAMENT_ID,PILOT_EXPIRES_AT,isPilotTournament,parseMatchCenter,matchCenterTrend} from "../../src/lib/live/smart-match-center.ts";
const now=Date.parse("2026-12-30T14:00:00Z");
const event=(id,kind,side,age=0)=>({id,kind,side,recordedAt:new Date(now-age).toISOString()});
test("pilot only for exact tournament before expiry",()=>{
  assert.equal(isPilotTournament(PILOT_TOURNAMENT_ID,now),true);
  assert.equal(isPilotTournament("another",now),false);
  assert.equal(isPilotTournament(PILOT_TOURNAMENT_ID,Date.parse(PILOT_EXPIRES_AT)),false);
});
test("requires current snapshot, valid kinds and bounded events",()=>{
  const snap={enabled:true,fieldId:"f",matchId:"m",startedAt:new Date(now).toISOString(),events:[event("1","corner","home")]};
  assert.deepEqual(parseMatchCenter({...snap,privateToken:"not projected"}),snap);
  assert.equal(parseMatchCenter({...snap,events:[event("1","goal","home")]}),null);
  assert.equal(parseMatchCenter({...snap,events:Array(81).fill(snap.events[0])}),null);
  assert.equal(parseMatchCenter({...snap,startedAt:"invalid"}),null);
});
test("trend is limited to recent manually logged scenes, never one event",()=>{
  assert.equal(matchCenterTrend([event("1","big_chance","home")],now).side,null);
  assert.equal(matchCenterTrend([event("1","big_chance","home"),event("2","corner","away")],now).side,"home");
  assert.equal(matchCenterTrend([event("1","corner","home"),event("2","corner","away")],now).side,null);
  assert.equal(matchCenterTrend([event("1","big_chance","home",120001),event("2","corner","away")],now).side,null);
  assert.equal(matchCenterTrend([event("1","corner","home",-1000),event("2","corner","away")],now).count,1);
});
