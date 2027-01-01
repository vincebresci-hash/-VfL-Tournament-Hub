import { test } from "node:test";
import assert from "node:assert/strict";
import { hallFields, hallClock, hallMatchClock } from "@/lib/control/hall-display";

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
  assert.deepEqual(hallClock(boards,base+60_000),{label:"Gemeinsame Restzeit",value:"08:00",running:true});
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
