import { test } from "node:test";
import assert from "node:assert/strict";
import { hallFields, hallClock, hallMatchClock, hallProgress, hallSponsorAt, HALL_SPONSOR_ROTATION_MS, hallSnapshotCredentials } from "@/lib/control/hall-display";

const base = Date.parse("2027-01-02T08:00:00Z");
const field = (id,sortOrder) => ({id, tournamentId:"t",name:"Feld "+sortOrder,sortOrder});
const fields = [field("c",3),field("a",1),field("b",2)];
const match = (id, fieldId, status="live", extra={}) => ({
  id,fieldId,status,tournamentId:"t",phase:"group",sortOrder:1,scheduledAt:new Date(base).toISOString(),
  actualStartedAt:new Date(base).toISOString(),durationMinutes:9,pauseTotalSeconds:0,pausedAt:null,
  ...extra
});
test("three fields in stable order, current games only and no duplicate field",()=>{
  const boards=hallFields(fields,[match("b","b"),match("a","a"),match("c","c"),match("next","a","scheduled"),match("unassigned",null)]);
  assert.deepEqual(boards.map(b=>b.match.id),["a","b","c"]);
  assert.deepEqual(hallClock(boards,base+60_000),{label:"Gemeinsame Restzeit",value:"08:00",running:true,shared:true,progress:{percent:480/540*100,tone:"green"}});
});
test("offset starts must never be shown as a shared clock",()=>{
  const boards=hallFields(fields,[match("a","a"),match("b","b","live",{actualStartedAt:new Date(base+10_000).toISOString()}),match("c","c")]);
  assert.equal(hallClock(boards,base+60_000).label,"Feld 1 · Restzeit");
  assert.equal(hallMatchClock(boards[1].match,base+60_000).remainingSeconds,490);
});
test("pause freezes field clock and never shares the running clock",()=>{
  const boards=hallFields(fields,[match("a","a","live",{pausedAt:new Date(base+20_000).toISOString()}),match("b","b")]);
  assert.equal(hallMatchClock(boards[0].match,base+60_000).remainingSeconds,520);
  assert.equal(hallClock(boards,base+60_000).label,"Feld 2 · Restzeit");
});
test("next games and final completed result when no next game, no invented countdown",()=>{
  const boards=hallFields(fields,[match("old","a","completed"),match("next","a","scheduled",{scheduledAt:new Date(base+600_000).toISOString()}),match("last","b","completed"),match("cancel","c","cancelled")]);
  assert.deepEqual(boards.map(b=>b.match?.id??null),["next","last",null]);
  assert.equal(hallClock(boards,base).label,"Uhrzeit");
  assert.equal(hallMatchClock(boards[0].match,base),null);
});
test("regulation end is 00:00 and shootout or missing timestamp has no clock",()=>{
  const boards=hallFields(fields,[match("a","a")]);
  assert.equal(hallClock(boards,base+600_000).value,"00:00");
  assert.equal(hallMatchClock(match("p","b","live",{phase:"knockout",liveHomeScore:1,liveAwayScore:1,liveHomePenalties:2,liveAwayPenalties:1}),base),null);
  assert.equal(hallMatchClock(match("x","c","live",{actualStartedAt:null}),base),null);
});

test("restzeit bar runs from 100 percent through yellow to red and zero",()=>{
  const boards=hallFields(fields,[match("a","a")]);
  assert.deepEqual(hallClock(boards,base).progress,{percent:100,tone:"green"});
  assert.deepEqual(hallClock(boards,base+270_000).progress,{percent:50,tone:"yellow"});
  assert.deepEqual(hallClock(boards,base+432_000).progress,{percent:20,tone:"red"});
  assert.deepEqual(hallClock(boards,base+540_000).progress,{percent:0,tone:"red"});
});
test("paused progress stays frozen; no countdown means no progress",()=>{
  const paused=hallFields(fields,[match("a","a","live",{pausedAt:new Date(base+270_000).toISOString()})]);
  assert.deepEqual(hallClock(paused,base+300_000).progress,{percent:50,tone:"yellow"});
  assert.deepEqual(hallClock(paused,base+400_000).progress,{percent:50,tone:"yellow"});
  assert.equal(hallClock([],base).progress,null);
  assert.equal(hallProgress(null,9),null);
  assert.equal(hallProgress(hallMatchClock(paused[0].match,base+300_000),0),null);
});
test("same end but different duration must not display shared percentage",()=>{
  const boards=hallFields(fields,[match("a","a"),match("b","b","live",{durationMinutes:8,actualStartedAt:new Date(base+60_000).toISOString()})]);
  const main=hallClock(boards,base+180_000);
  assert.equal(main.shared,false);
  assert.equal(main.label,"Feld 1 · Restzeit");
  assert.notEqual(main.progress.percent,hallProgress(hallMatchClock(boards[1].match,base+180_000),8).percent);
});

test("sponsor slider starts with main sponsor, rotates in assignment order, deduplicates and loops",()=>{
  const sponsor = (id,name=id) => ({id,name,logoUrl:null,websiteUrl:null,description:null,sortOrder:0});
  const main=sponsor("main"), a=sponsor("a"), b=sponsor("b");
  const sponsors={mainSponsor:main,partners:[a,main,b,a]};
  assert.deepEqual(hallSponsorAt(sponsors,0),{sponsor:main,main:true});
  assert.equal(hallSponsorAt(sponsors,HALL_SPONSOR_ROTATION_MS-1).sponsor.id,"main");
  assert.deepEqual(hallSponsorAt(sponsors,HALL_SPONSOR_ROTATION_MS),{sponsor:a,main:false});
  assert.equal(hallSponsorAt(sponsors,2*HALL_SPONSOR_ROTATION_MS).sponsor.id,"b");
  assert.equal(hallSponsorAt(sponsors,3*HALL_SPONSOR_ROTATION_MS).sponsor.id,"main");
});
test("no sponsors hides slider; a single partner is stable and has no main-sponsor label",()=>{
  const partner={id:"p",name:"Partner",logoUrl:null,websiteUrl:null,description:null,sortOrder:0};
  assert.equal(hallSponsorAt(undefined,0),null);
  assert.equal(hallSponsorAt({mainSponsor:null,partners:[]},0),null);
  assert.deepEqual(hallSponsorAt({mainSponsor:null,partners:[partner]},999_999),{sponsor:partner,main:false});
});

test("preview snapshot uses existing same-origin protection credentials; production remains anonymous",()=>{
  assert.equal(hallSnapshotCredentials(true),"same-origin");
  assert.equal(hallSnapshotCredentials(false),"omit");
});

test("each court previews its next distinct scheduled match, in scheduled order",()=>{
  const at = minutes => new Date(base+minutes*60_000).toISOString();
  const boards=hallFields(fields,[
    match("a-now","a"),match("a-later","a","scheduled",{scheduledAt:at(20)}),
    match("a-next","a","scheduled",{scheduledAt:at(10)}),
    match("a-cancelled","a","cancelled",{scheduledAt:at(5)}),
    match("b-first","b","scheduled",{scheduledAt:at(10)}),
    match("b-second","b","scheduled",{scheduledAt:at(20)}),
    match("b-finished","b","completed",{scheduledAt:at(-10)}),
    match("c-final","c","completed"),match("unassigned",null,"scheduled"),
  ]);
  assert.deepEqual(boards.map(b=>[b.match?.id??null,b.nextMatch?.id??null]),[
    ["a-now","a-next"],["b-first","b-second"],["c-final",null],
  ]);
});
test("no duplicate next preview with one scheduled match, no matches or no actual clock",()=>{
  const boards=hallFields(fields,[match("only","a","scheduled"),match("live","b","live",{actualStartedAt:null})]);
  assert.deepEqual(boards.map(b=>b.nextMatch),[null,null,null]);
  assert.equal(boards[0].match.id,"only");
  assert.equal(hallClock(boards,base).label,"Uhrzeit");
});
