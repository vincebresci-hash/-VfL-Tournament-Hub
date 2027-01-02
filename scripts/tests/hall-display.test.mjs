import { test } from "node:test";
import assert from "node:assert/strict";
import { hallFields, hallClock, hallMatchClock, hallProgress, hallSponsorAt, HALL_SPONSOR_ROTATION_MS, hallGoalAnnouncements, hallNextTeamBadges, mergeHallGoalWindows, HALL_GOAL_DURATION_MS } from "@/lib/control/hall-display";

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
  assert.deepEqual(hallClock(boards,base+60_000),{label:"Gemeinsame Restzeit",value:"08:00",running:true,shared:true,finalThirty:false,progress:{percent:480/540*100,tone:"green"}});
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

test("only the chosen match clock turns red from 30 seconds including paused and expired", () => {
  const boards=hallFields(fields,[match("a","a")]);
  assert.equal(hallClock(boards,base+509_000).finalThirty,false);
  assert.equal(hallClock(boards,base+510_000).finalThirty,true);
  assert.equal(hallClock(boards,base+540_000).finalThirty,true);
  assert.equal(hallClock([],base+510_000).finalThirty,false);
  const paused=hallFields(fields,[match("a","a","live",{pausedAt:new Date(base+520_000).toISOString()})]);
  assert.equal(hallClock(paused,base+600_000).finalThirty,true);
});

const sponsor = id => ({id,name:id,logoUrl:null,websiteUrl:null,description:null,sortOrder:0});
const game = (id, fieldId, home=0, away=0, status="live", extra={}) =>
  match(id, fieldId, status, {liveHomeScore:home, liveAwayScore:away,...extra});
const event = (id,home,away,side="home",recordedAt=new Date(base+15_000).toISOString()) =>
  ({id,home,away,side,recordedAt,elapsedSeconds:15});
const goalFeed = (ms, games, events={}, options={}) => ({
  generatedAt:new Date(base+ms).toISOString(),
  sponsors:{mainSponsor:sponsor("main"),partners:[sponsor("field")]},
  data:{stage:{matches:games},goalTicker:{
    settings:{animation:true,history:true,sponsor_mode:"main",sponsor_ids:[],...options.settings},
    disabledFieldIds:options.disabledFieldIds??[],
    matches:events,fieldOverrides:options.fieldOverrides??{},
  }},
});

test("confirmed fresh goals are scoped to their match/field and existing assigned sponsor",()=>{
  const before=goalFeed(10_000,[game("a","a"),game("b","b"),game("c","c")]);
  const after=goalFeed(20_000,[game("a","a",1),game("b","b"),game("c","c",0,1)],{
    a:[event(1,1,0)],c:[event(2,0,1,"away")],
  },{fieldOverrides:{c:{sponsor_mode:"fixed",sponsor_ids:["field"]}}});
  const result=hallGoalAnnouncements(before,after,base+20_000);
  assert.deepEqual(result.map(g=>[g.fieldId,g.eventId,g.home,g.away,g.sponsor.id]),[["a",1,1,0,"main"],["c",2,0,1,"field"]]);
  assert.equal(HALL_GOAL_DURATION_MS,6000);
  assert.deepEqual(hallGoalAnnouncements(null,after,base+20_000),[]);
  assert.deepEqual(hallGoalAnnouncements(after,{...after,generatedAt:new Date(base+25_000).toISOString()},base+25_000),[]);
});

test("no fabricated banner for corrections, mismatched snapshots, old events, match changes or no-scoring/disabled ticker",()=>{
  const before=goalFeed(10_000,[game("a","a",1,0)],{a:[event(1,1,0,"home",new Date(base+5000).toISOString())]});
  const feed=(mk,events,options)=>goalFeed(20_000,[mk],events,options);
  const fresh=event(2,2,0);
  const next=feed(game("a","a",2),{a:[fresh]});
  assert.equal(hallGoalAnnouncements(before,next,base+20_000).length,1);
  for (const bad of [
    feed(game("a","a",2),{}),
    feed(game("a","a",2),{a:[event(2,3,0)]}),
    feed(game("a","a",0),{a:[event(2,0,0)]}),
    feed(game("a","a",2),{a:[fresh]},{settings:{animation:false}}),
    feed(game("a","a",2),{a:[fresh]},{disabledFieldIds:["a"]}),
    feed(game("a","a",2,0,"completed"),{a:[fresh]}),
    feed(game("new","a",2),{new:[fresh]}),
    feed(game("a","a",2,0,"live",{actualStartedAt:new Date(base+12_000).toISOString()}),{a:[fresh]}),
    feed(game("a","a",1,1,"live",{phase:"knockout",liveHomePenalties:1,liveAwayPenalties:0}),{a:[event(2,1,1,"away")]}),
    feed(game("a","a",2),{a:[event(2,2,0,"home",new Date(base-1).toISOString())]}),
  ]) assert.deepEqual(hallGoalAnnouncements(before,bad,base+20_000),[]);
  assert.deepEqual(hallGoalAnnouncements(before,next,base+100_000),[]);
  const withoutSponsor=feed(game("a","a",2),{a:[fresh]},{settings:{sponsor_mode:"none"}});
  assert.equal(hallGoalAnnouncements(before,withoutSponsor,base+20_000)[0].sponsor,null);
});

test("next-match badges distinguish explicitly numbered same-crest teams and deduplicate aliases",()=>{
  const team=(id,clubName,teamName,label,logoUrl="crest")=>({id,clubName,teamName,label,logoUrl});
  const a=team("1","VfL Kirchheim","U12-1","VfL Kirchheim 1");
  const b=team("2","VFL KIRCHHEIM","2","VfL Kirchheim 2");
  const c=team("3","FV 09","FV 09","FV 09","other");
  const d=team("4","TSV","TSV","TSV","x");
  const e=team("5","TSV","TSV II","TSV II","x");
  const actual=hallNextTeamBadges([a,a,b,c,d,e]);
  assert.deepEqual([...actual],[["1","1"],["2","2"],["4",null],["5","II"]]);
  assert.equal(hallNextTeamBadges([a,a]).size,0);
  assert.equal(hallNextTeamBadges([a,{...b,logoUrl:"different"}]).size,0);
});

test("private hall feed merges metadata-free updates, rejects cross-tournament and stale data", async () => {
  const {mergeHallUpdate, hallRetryDelay, HALL_POLL_MS}=await import("../../src/lib/control/hall-feed.ts");
  const id="a6344690-3748-434a-9dfd-d2ebc6f235c8";
  const initial={version:1,tournamentId:id,tournamentName:"Cup",scoring:true,generatedAt:"2027-01-01T20:00:00Z",matches:[],goalTicker:null,
    metadata:{fields:[],teamMapEntries:[],sponsors:{mainSponsor:null,partners:[]}}};
  const first=mergeHallUpdate(null,initial,id);
  assert.ok(first);
  const delta={...initial,metadata:undefined,generatedAt:"2027-01-01T20:00:03Z"};
  const merged=mergeHallUpdate(first,delta,id);
  assert.equal(merged.metadata,first.metadata);
  assert.equal(mergeHallUpdate(merged,initial,id),merged);
  assert.equal(mergeHallUpdate(first,{...delta,tournamentId:"other"},id),null);
  assert.equal(mergeHallUpdate(null,delta,id),null);
  assert.equal(HALL_POLL_MS,3000);
  assert.equal(hallRetryDelay(1,null,0),3000);
  assert.equal(hallRetryDelay(1,null,0,true),5000);
  assert.equal(hallRetryDelay(1,"5",0),5000);
  assert.equal(hallRetryDelay(2,null,0),6000);
  assert.equal(hallRetryDelay(3,null,0),12000);
  assert.equal(hallRetryDelay(10,null,0),60000);
  assert.equal(hallRetryDelay(1,"120",0),120000);
  assert.equal(hallRetryDelay(1,"Thu, 01 Jan 1970 00:01:00 GMT",0),60000);
});

test("hall feed bridges only bounded outages and preserves the server retry window", async () => {
  const {hallFeedHealth,hallRequestTimeout,hallRetryAfterMs,HALL_WARNING_MS,HALL_STALE_MS}=await import("../../src/lib/control/hall-feed.ts");
  const iso=new Date(base).toISOString();
  assert.equal(hallFeedHealth(null,base,false),"missing");
  assert.equal(hallFeedHealth("invalid",base,false),"expired");
  assert.equal(hallFeedHealth(new Date(base+6_000).toISOString(),base,false),"expired");
  assert.equal(hallFeedHealth(iso,base+3_000,false),"fresh");
  assert.equal(hallFeedHealth(iso,base+3_000,true),"recovering");
  assert.equal(hallFeedHealth(iso,base+HALL_WARNING_MS-1,true),"recovering");
  assert.equal(hallFeedHealth(iso,base+HALL_WARNING_MS,false),"delayed");
  assert.equal(hallFeedHealth(iso,base+20_001,true),"delayed");
  assert.equal(hallFeedHealth(iso,base+HALL_STALE_MS-1,true),"delayed");
  assert.equal(hallFeedHealth(iso,base+HALL_STALE_MS,true),"expired");
  assert.equal(hallFeedHealth(new Date(base+46_000).toISOString(),base+46_000,false),"fresh");
  assert.equal(hallRequestTimeout(true,true),5000);
  assert.equal(hallRequestTimeout(true,false),9000);
  assert.equal(hallRequestTimeout(false,true),9000);
  assert.equal(hallRetryAfterMs("5",base),5000);
  assert.equal(hallRetryAfterMs(new Date(base+60_000).toUTCString(),base),60000);
  assert.equal(hallRetryAfterMs("not a date",base),0);
  assert.equal(hallRetryAfterMs(new Date(base-1_000).toUTCString(),base),0);
});

test("each hall field keeps an independent six-second goal announcement",()=>{
  const a={fieldId:"a",matchId:"ma",eventId:1,home:1,away:0,sponsor:null};
  const b={fieldId:"b",matchId:"mb",eventId:2,home:1,away:0,sponsor:null};
  const first=mergeHallGoalWindows([], [a],1000);
  assert.equal(first[0].expiresAt,7000);
  assert.equal(mergeHallGoalWindows(first,[],4500),first);
  const two=mergeHallGoalWindows(first,[b],4500);
  assert.equal(two.length,2);
  assert.deepEqual(two.map(g=>g.expiresAt),[7000,10500]);
  assert.deepEqual(mergeHallGoalWindows(two,[],7000).map(g=>g.fieldId),["b"]);
  assert.deepEqual(mergeHallGoalWindows(two,[{...a,eventId:3}],5000).map(g=>[g.fieldId,g.expiresAt]),[["b",10500],["a",11000]]);
});


import { hallTableVisible, hallTableGroups, HALL_TABLE_MS, HALL_FINAL_TABLE_MS } from "@/lib/control/hall-standings";
const tableFixture = () => ({
  scoring:true,
  metadata:{standings:{groups:[{id:null,name:"Ligaphase",memberIds:["a","b","c","d","e","f"]}],knockoutCutoff:4,matchesPerTeam:1},
    teamMapEntries:["a","b","c","d","e","f"].map(id=>[id,{id,label:id,clubName:id,teamName:id,logoUrl:null}])},
  matches:[match("one","a","completed",{homeApplicationId:"a",awayApplicationId:"b",homeScore:3,awayScore:1,actualEndedAt:new Date(base).toISOString()}),
    match("two","b","scheduled",{homeApplicationId:"c",awayApplicationId:"d",homeScore:null,awayScore:null}),
    match("three","c","scheduled",{homeApplicationId:"e",awayApplicationId:"f",homeScore:null,awayScore:null})]
});
test("hall standings use official results and mark only provisional qualification during league",()=>{
  const snap=tableFixture();
  snap.matches.push(match("ko","c","scheduled",{phase:"knockout",homeApplicationId:"b",awayApplicationId:"a",homeScore:99,awayScore:0}));
  const [group]=hallTableGroups(snap);
  assert.equal(group.rows.length,6);
  assert.equal(group.rows[0].team.id,"a");
  assert.equal(group.rows[0].points,3);
  assert.equal(group.rows[0].goalDiff,2);
  assert.equal(group.rows[0].qualification,"provisional");
  assert.equal(group.rows[4].qualification,"none");
  assert.match(group.qualificationLabel,/vorläufiger/);
  for(const m of snap.matches.filter(m=>m.phase==="group")){m.status="completed";m.homeScore=2;m.awayScore=0;}
  assert.match(hallTableGroups(snap)[0].qualificationLabel,/qualifiziert/);
});
test("hall table only briefly between official games; live and shootouts always win",()=>{
  const snap=tableFixture();
  assert.equal(hallTableVisible(snap,base+1000,true,false),true);
  assert.equal(HALL_TABLE_MS,30_000);
  assert.equal(hallTableVisible(snap,base+29_000,true,false),true);
  assert.equal(hallTableVisible(snap,base+HALL_TABLE_MS,true,false),false);
  assert.equal(hallTableVisible(snap,base+1000,false,false),false);
  assert.equal(hallTableVisible(snap,base+1000,true,true),false);
  snap.matches[1].status="live";snap.matches[1].pausedAt=new Date(base).toISOString();
  assert.equal(hallTableVisible(snap,base+1000,true,false),false);
  snap.matches[1].phase="knockout";snap.matches[1].status="completed";
  assert.equal(hallTableVisible(snap,base+1000,true,false),false);
  snap.scoring=false;
  assert.deepEqual(hallTableGroups(snap),[]);
});
test("hall standings reject missing or duplicate members and do not mark a zero-game table",()=>{
  const snap=tableFixture();
  snap.matches[0].status="scheduled";
  assert.ok(hallTableGroups(snap)[0].rows.every(r=>r.qualification==="none"));
  snap.metadata.standings.groups[0].memberIds.push("a");
  assert.deepEqual(hallTableGroups(snap),[]);
});

test("final league standings remain five minutes only until knockout starts",()=>{
  const snap=tableFixture();
  for(const m of snap.matches){m.status="completed";m.homeScore=2;m.awayScore=0;m.actualEndedAt=new Date(base).toISOString();}
  snap.matches.push(match("ko","a","scheduled",{phase:"knockout",homeApplicationId:"a",awayApplicationId:"c",homeScore:null,awayScore:null}));
  assert.equal(hallTableGroups(snap)[0].leagueComplete,true);
  assert.equal(HALL_FINAL_TABLE_MS,300_000);
  assert.equal(hallTableVisible(snap,base+30_001,true,false),true);
  assert.equal(hallTableVisible(snap,base+299_999,true,false),true);
  assert.equal(hallTableVisible(snap,base+300_000,true,false),false);
  assert.equal(hallTableVisible(snap,base+180_000,false,false),false);
  assert.equal(hallTableVisible(snap,base+180_000,true,true),false);
  snap.matches.at(-1).status="live";
  assert.equal(hallTableVisible(snap,base+180_000,true,false),false);
  snap.matches.at(-1).status="completed";
  assert.equal(hallTableVisible(snap,base+180_000,true,false),false);
  snap.matches.at(-1).status="cancelled";
  assert.equal(hallTableVisible(snap,base+180_000,true,false),false);
});
test("an incomplete league or inconsistent members never extend the normal pause",()=>{
  const snap=tableFixture();
  for(const m of snap.matches){m.status="completed";m.homeScore=2;m.awayScore=0;m.actualEndedAt=new Date(base).toISOString();}
  snap.metadata.standings.matchesPerTeam=2;
  assert.equal(hallTableGroups(snap)[0].leagueComplete,false);
  assert.equal(hallTableVisible(snap,base+30_001,true,false),false);
  snap.metadata.standings.groups[0].memberIds.push("a");
  assert.deepEqual(hallTableGroups(snap),[]);
  assert.equal(hallTableVisible(snap,base+30_001,true,false),false);
});
