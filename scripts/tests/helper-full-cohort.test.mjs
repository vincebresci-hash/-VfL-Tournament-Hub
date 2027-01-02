import test from "node:test";
import assert from "node:assert/strict";
import { helperTogetherStartPlan } from "../../src/lib/control/helper-together-start.ts";
const slot = "2027-01-02T10:00:00Z";
const previous = "2027-01-02T09:50:00Z";
const nextSlot = "2027-01-02T10:10:00Z";
const ids = ["f1","f2","f3"];
const fields = ids.map((id,i)=>({id,name:"Feld "+(i+1)}));
const match = (id, patch={}) => ({id,phase:"group",status:"scheduled",scheduledAt:slot,sortOrder:1,rowVersion:1,homeLabel:"A",awayLabel:"B",actualStartedAt:null,homeIsPlaceholder:false,awayIsPlaceholder:false,...patch});
const view = (i,matches=[match("m"+i)]) => ({fieldId:ids[i],fieldName:fields[i].name,grantedFields:fields,matches});
test("all three planned fields ready",()=> {
  const plan=helperTogetherStartPlan(ids.map((_,i)=>view(i)),ids);
  assert.equal(plan.matches.length,3); assert.deepEqual(plan.waiting,[]);
});
test("missing first view never silently starts two",()=> {
  const plan=helperTogetherStartPlan([view(1),view(2)],ids);
  assert.equal(plan.matches.length,0); assert.equal(plan.waiting[0].fieldId,"f1");
});
test("previous game still live, next cohort blocked",()=> {
  const plan=helperTogetherStartPlan([view(0,[match("prev",{scheduledAt:previous,status:"live"}),match("m0")]),view(1),view(2)],ids);
  assert.equal(plan.matches.length,2); assert.equal(plan.waiting[0].fieldId,"f1");
});
test("empty pairing blocks cohort",()=> {
  const plan=helperTogetherStartPlan([view(0,[match("m0",{homeIsPlaceholder:true})]),view(1),view(2)],ids);
  assert.equal(plan.waiting.length,1);
});
test("already individually started or completed first match blocks partial batch",()=> {
  for(const status of ["live","completed"]) {
    const plan=helperTogetherStartPlan([view(0,[match("m0",{status})]),view(1),view(2)],ids);
    assert.equal(plan.waiting[0].fieldId,"f1");
  }
});
test("two planned knockout games with third field intentionally empty",()=> {
  const plan=helperTogetherStartPlan([view(0,[match("m0",{phase:"knockout"})]),view(1,[match("m1",{phase:"knockout"})]),view(2,[])],ids);
  assert.equal(plan.matches.length,2); assert.deepEqual(plan.waiting,[]);
});
test("cancelled field not required",()=> {
  const plan=helperTogetherStartPlan([view(0,[match("m0",{status:"cancelled"})]),view(1),view(2)],ids);
  assert.equal(plan.matches.length,2); assert.deepEqual(plan.waiting,[]);
});
test("earlier single game never skipped for later batch",()=> {
  const plan=helperTogetherStartPlan([view(0,[match("early",{scheduledAt:previous}),match("m0",{scheduledAt:nextSlot})]),view(1,[match("m1",{scheduledAt:nextSlot})]),view(2,[match("m2",{scheduledAt:nextSlot})])],ids);
  assert.equal(plan,null);
});
test("restricted two-field token stays restricted",()=>{
  const plan=helperTogetherStartPlan([view(0),view(1)],ids.slice(0,2));
  assert.equal(plan.matches.length,2);assert.deepEqual(plan.waiting,[]);
});
