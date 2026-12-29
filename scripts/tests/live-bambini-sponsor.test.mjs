import test from "node:test";
import assert from "node:assert/strict";
import { parseBambiniSponsorSettings, parseBambiniSponsorSnapshot, bambiniSponsorEvent, resolveBambiniSponsor } from "../../src/lib/live/bambini-sponsor.ts";
const ids = ["00000000-0000-4000-8000-000000000001","00000000-0000-4000-8000-000000000002","00000000-0000-4000-8000-000000000003"];
const [fieldId, other, partnerId] = ids;
const now = Date.parse("2026-12-29T11:00:00Z");
const iso = n => new Date(n).toISOString();
const settings = {enabled:true,autoStart:true,autoHalf:true,autoBreak:true,sponsorId:null,manualAt:null};
const match = {id:"match",fieldId,status:"live",durationMinutes:10,actualStartedAt:iso(now-1000),actualEndedAt:null};
const input = {fieldId,settings,match,elapsedSeconds:1,paused:false,now,snapshotAt:iso(now-1000)};
test("snapshot parser accepts only real field ids and allow-listed settings",()=>{
  assert.deepEqual(parseBambiniSponsorSnapshot({fields:{[fieldId]:{...settings,secret:"not public"},[other]:settings}},[fieldId]),{fields:{[fieldId]:settings}});
  assert.equal(parseBambiniSponsorSettings({...settings,sponsorId:"invalid"}),null);
  assert.equal(parseBambiniSponsorSettings({...settings,manualAt:"invalid"}),null);
});
test("official kickoff, half-time and break; never infer scores",()=>{
  assert.equal(bambiniSponsorEvent(input).trigger,"kickoff");
  assert.equal(bambiniSponsorEvent({...input,match:{...match,actualStartedAt:iso(now-300000)},elapsedSeconds:300}).trigger,"half");
  assert.equal(bambiniSponsorEvent({...input,match:{...match,status:"completed",actualStartedAt:iso(now-600000),actualEndedAt:iso(now-5000)}}).trigger,"break");
  assert.equal(bambiniSponsorEvent({...input,match:{...match,status:"scheduled"}}),null);
  assert.equal(bambiniSponsorEvent({...input,match:{...match,fieldId:other}}),null);
});
test("paused, stale, disabled and old events fail closed",()=>{
  assert.equal(bambiniSponsorEvent({...input,paused:true}),null);
  assert.equal(bambiniSponsorEvent({...input,snapshotAt:iso(now-151000)}),null);
  assert.equal(bambiniSponsorEvent({...input,settings:{...settings,enabled:false}}),null);
  assert.equal(bambiniSponsorEvent({...input,match:{...match,actualStartedAt:iso(now-180000)},elapsedSeconds:180}),null);
  assert.equal(bambiniSponsorEvent({...input,match:{...match,actualStartedAt:iso(now-310000)},elapsedSeconds:310}),null);
});
test("manual presentation survives normal cached refresh but expires after 120 seconds",()=>{
  const manual={...settings,manualAt:iso(now-75000)};
  const e=bambiniSponsorEvent({...input,settings:manual,match:null});
  assert.equal(e.trigger,"manual");
  assert.match(e.key,new RegExp(fieldId));
  assert.equal(bambiniSponsorEvent({...input,settings:{...settings,manualAt:iso(now-121000)},match:null}),null);
  assert.equal(bambiniSponsorEvent({...input,settings:{...settings,manualAt:iso(now+5000)},match:null}),null);
});
test("main or assigned sponsor is selected without field crossover",()=>{
  const main={id:partnerId,name:"Main",logoUrl:null};
  const fixed={id:other,name:"Field partner",logoUrl:null};
  const s={mainSponsor:main,partners:[fixed]};
  assert.equal(resolveBambiniSponsor(settings,s),main);
  assert.equal(resolveBambiniSponsor({...settings,sponsorId:other},s),fixed);
  assert.equal(resolveBambiniSponsor({...settings,sponsorId:fieldId},s),null);
});
