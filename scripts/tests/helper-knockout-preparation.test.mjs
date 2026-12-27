import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildHelperKnockoutPreparation, scopeHelperQualifierAssignments } from "@/lib/control/helper-knockout-preparation";

const A = "00000000-0000-4000-8000-000000000001";
const B = "00000000-0000-4000-8000-000000000002";
const C = "00000000-0000-4000-8000-000000000003";
const seeds = { 4:[[1,4],[2,3]],8:[[1,8],[4,5],[2,7],[3,6]],16:[[1,16],[8,9],[4,13],[5,12],[2,15],[7,10],[3,14],[6,11]] };
const rounds = {4:"semifinal",8:"quarterfinal",16:"round-of-16"};
function fixture(cutoff = 8) {
  const members = Array.from({length:cutoff}, (_, i) => `Team-${String(i+1).padStart(2,"0")}`);
  const league = Array.from({length:cutoff/2}, (_, i) => ({
    id: `L${i}`, tournamentId:"T", phase:"group", groupId:"G", status:"completed",
    homeApplicationId:members[2*i], awayApplicationId:members[2*i+1], homeScore:0, awayScore:0,
  }));
  const ko = seeds[cutoff].map(([homeSeed,awaySeed], i) => ({
    id:`K${i}`, tournamentId:"T", phase:"knockout", round:rounds[cutoff], status:"scheduled", fieldId:i%2===0?A:B,
    homeSeed,awaySeed,homeApplicationId:null,awayExternalTeamId:null,awayApplicationId:null,homeExternalTeamId:null,
    homeScore:null,awayScore:null,rowVersion:1,scheduledAt:`time${i}`,durationMinutes:9,
  }));
  const assignments = ko.flatMap((m) => [
    { id:m.id, slot:"home", participantId:members[m.homeSeed-1] },
    { id:m.id, slot:"away", participantId:members[m.awaySeed-1] },
  ]);
  return { stage:{ready:true,groups:[{id:"G"}],memberIdsByGroupId:{G:members},matches:[...league,...ko]},
    config:{status:"ok",competitionFormat:"champions-league",leagueMatchesPerTeam:1,knockoutCutoff:cutoff},
    locked:false,tournamentId:"T",grantedFieldIds:[A],cutoff,assignments,ko,league,members };
}
for(const cutoff of [4,8,16]){
  test(`helper Top ${cutoff}: global qualification, only granted-field assignments`,()=>{
    const f=fixture(cutoff);
    const before=structuredClone(f);
    const scoped=scopeHelperQualifierAssignments(f);
    const model=buildHelperKnockoutPreparation(f);
    assert.equal(model.qualifiedCount,cutoff);
    assert.equal(model.status,"ready");
    assert.equal(model.scopedSlotCount,cutoff/2);
    assert.equal(model.canFillScoped,true);
    assert.equal(scoped.length,cutoff/2);
    assert(scoped.every(a=>f.ko.find(m=>m.id===a.id).fieldId===A));
    assert.deepEqual(f,before);
    f.grantedFieldIds=[A,B];
    assert.equal(scopeHelperQualifierAssignments(f).length,cutoff);
    assert.equal(buildHelperKnockoutPreparation(f).scopedSlotCount,cutoff);
  });
}
test("no foreign, unassigned, started, cancelled or non-first-round match writes; never replace an occupied slot",()=>{
  const f=fixture(16);
  f.grantedFieldIds=[A,B];
  f.ko[0].tournamentId="OTHER";
  f.ko[1].fieldId=null;
  f.ko[2].status="live";
  f.ko[3].status="cancelled";
  f.ko[4].round="quarterfinal";
  f.ko[5].homeApplicationId="existing";
  f.ko[6].fieldId=C;
  f.ko[7].awayScore=1;
  const scoped=scopeHelperQualifierAssignments(f);
  assert.deepEqual(scoped,[f.assignments.find(a=>a.id==="K5"&&a.slot==="away")]);
});
test("no grants, pending league, locked tournament and manual mismatch cannot enable bulk fill",()=>{
  const f=fixture();
  f.grantedFieldIds=[];
  assert.equal(buildHelperKnockoutPreparation(f).canFillScoped,false);
  assert.equal(scopeHelperQualifierAssignments(f).length,0);
  f.grantedFieldIds=[A];
  f.league[0].status="scheduled";
  assert.equal(buildHelperKnockoutPreparation(f).qualifiedCount,0);
  assert.equal(buildHelperKnockoutPreparation(f).canFillScoped,false);
  f.league[0].status="completed";
  f.locked=true;
  assert.equal(buildHelperKnockoutPreparation(f).canFillScoped,false);
  f.locked=false;
  f.ko[0].homeApplicationId=f.members[1];
  assert.equal(buildHelperKnockoutPreparation(f).status,"review");
  assert.equal(buildHelperKnockoutPreparation(f).canFillScoped,false);
});
test("a field with its own filled places cannot change other fields",()=>{
  const f=fixture();
  for(const m of f.ko.filter(m=>m.fieldId===A)){
    m.homeApplicationId=f.members[m.homeSeed-1];
    m.awayExternalTeamId=f.members[m.awaySeed-1];
  }
  const model=buildHelperKnockoutPreparation(f);
  assert.equal(model.status,"ready");
  assert.equal(model.scopedAssignedCount,model.scopedSlotCount);
  assert.equal(model.canFillScoped,false);
  assert.equal(scopeHelperQualifierAssignments(f).length,0);
});
test("Bambini and non-CL are excluded",()=>{
  const f=fixture();
  for(const competitionFormat of ["bambini","groups-knockout","round-robin"]){
    f.config.competitionFormat=competitionFormat;
    assert.equal(buildHelperKnockoutPreparation(f),null);
  }
});
test("helper retries derive all IDs from session; use scoped existing RPC, stop on conflict and never write from preview",()=>{
  const src=(path)=>readFileSync(new URL("../../"+path,import.meta.url),"utf8");
  const source=src("src/lib/db/helper-live-actions.ts");
  const action=source.slice(source.indexOf("export async function helperFillKnockoutQualifiersAction()"));
  assert.match(action,/helperFillKnockoutQualifiersAction\(\)/);
  assert.match(action,/VERCEL_ENV === "preview"/);
  assert.match(action,/isModuleFWritesEnabled\(\)/);
  assert.match(action,/await requireHelper\(\)/);
  assert.match(action,/tournamentId = helper\.context\.tournamentId/);
  assert.match(action,/planChampionsLeagueKnockoutQualifierFill/);
  assert.match(action,/scopeHelperQualifierAssignments/);
  assert.match(action,/grantedFieldIds: helper\.context\.fieldIds/);
  assert.match(action,/helper\.admin\.rpc\("helper_assign_knockout_participants"/);
  assert.match(action,/p_session_hash: helper\.context\.sessionHash/);
  assert.match(action,/p_expected_row_version: write\.expected_row_version/);
  assert.match(action,/if \(error\) \{[\s\S]*?break;/);
  assert.doesNotMatch(action,/\.update\(|\.insert\(|\.delete\(|applyKnockoutControlWrites|adminFillControl/);
});
test("single-field and overview have the card once, existing board scope and helper theme stay intact",()=>{
  const src=(path)=>readFileSync(new URL("../../"+path,import.meta.url),"utf8");
  const board=src("src/components/helper/HelperFieldBoard.tsx");
  assert.match(board,/!isOverviewCard && knockoutPreparation/);
  assert.equal(board.split("<HelperKnockoutPreparationPanel").length-1,1);
  const overview=src("src/app/helper/uebersicht/page.tsx");
  assert.equal(overview.split("<HelperKnockoutPreparationPanel").length-1,1);
  assert(overview.indexOf("<HelperKnockoutPreparationPanel")<overview.indexOf("views.map((view)"));
  const field=src("src/app/helper/feld/[fieldId]/page.tsx");
  assert.match(field,/loadHelperKnockoutPreparation\(resolved\.context\)/);
  assert.match(field,/knockoutPreparation=\{knockoutPreparation\}/);
  const preview=src("src/app/admin/steuerung/helfer-ko-vorschau/page.tsx");
  assert.match(preview,/if \(process\.env\.VERCEL_ENV !== "preview"\) notFound\(\)/);
  assert.match(preview,/previewReadOnly/);
});
