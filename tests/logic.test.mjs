import test from "node:test";
import assert from "node:assert/strict";
import { SAMPLE_USE_CASES, validateUseCase, computeMetrics, scoreUseCase, verdictForScore, governanceReadiness, rankUseCases, filterByVerdict, toCSV, buildSummary, buildInterviewStory, formatPayback } from "../assets/logic.js";

const base={name:"Test agent",processArea:"Finance",users:10,hoursSavedPerUserMonth:5,hourlyCost:50,buildEffortWeeks:4,dataReadiness:4,risk:2,controls:["human-approval","audit-trail"]};

test("sample library has 6 fictional cases",()=>{assert.equal(SAMPLE_USE_CASES.length,6);assert.ok(SAMPLE_USE_CASES.every(u=>u.sample));});
test("valid use case passes validation",()=>{assert.equal(validateUseCase(base).valid,true);});
test("short name fails validation",()=>{const r=validateUseCase({...base,name:"x"});assert.equal(r.valid,false);assert.ok(r.errors.name);});
test("out-of-range risk and users fail",()=>{const r=validateUseCase({...base,users:0,risk:9});assert.ok(r.errors.users);assert.ok(r.errors.risk);});
test("unknown process area and control fail",()=>{const r=validateUseCase({...base,processArea:"Moon",controls:["nope"]});assert.ok(r.errors.processArea);assert.ok(r.errors.controls);});
test("annual value and build cost maths",()=>{const m=computeMetrics(base);assert.equal(m.monthlyValue,2500);assert.equal(m.annualValue,30000);assert.equal(m.estimatedBuildCost,8000);});
test("payback maths and formatting",()=>{const m=computeMetrics(base);assert.equal(Math.round(m.paybackMonths*10)/10,3.2);assert.equal(formatPayback(0.5),"Under 1 month");assert.equal(formatPayback(Infinity),"No payback");});
test("governance readiness labels",()=>{assert.deepEqual(governanceReadiness([]),{count:0,total:5,percent:0,label:"Weak"});assert.equal(governanceReadiness(["human-approval","audit-trail","access-control","monitoring"]).label,"Strong");assert.equal(governanceReadiness(["human-approval","audit-trail","access-control"]).label,"Developing");});
test("verdict thresholds",()=>{assert.equal(verdictForScore(75),"Scale candidate");assert.equal(verdictForScore(60),"Pilot candidate");assert.equal(verdictForScore(45),"Validate first");assert.equal(verdictForScore(44),"Hold / redesign");});
test("score is bounded and breakdown present",()=>{const s=scoreUseCase(base);assert.ok(s.score>=0&&s.score<=100);assert.ok("value" in s.breakdown);assert.ok(s.verdict);});
test("stronger governance raises score",()=>{const weak=scoreUseCase({...base,controls:[]});const strong=scoreUseCase({...base,controls:["human-approval","audit-trail","access-control","data-classification","monitoring"]});assert.ok(strong.score>weak.score);});
test("ranking sorts by score descending",()=>{const r=rankUseCases(SAMPLE_USE_CASES);for(let i=1;i<r.length;i++)assert.ok(r[i-1].score>=r[i].score);});
test("filter by verdict",()=>{const r=rankUseCases(SAMPLE_USE_CASES);assert.equal(filterByVerdict(r,"All").length,6);assert.ok(filterByVerdict(r,"Pilot candidate").every(u=>u.verdict==="Pilot candidate"));});
test("CSV has header, rows and quoting",()=>{const csv=toCSV(rankUseCases([{...base,name:'Agent, "quoted"'}]));assert.match(csv,/Rank,Name/);assert.match(csv,/"Agent, ""quoted""/);assert.ok(csv.endsWith("\n"));});
test("summary and story mention fictional / not affiliated",()=>{const r=rankUseCases(SAMPLE_USE_CASES);assert.match(buildSummary(r),/not affiliated with SAP/i);assert.match(buildInterviewStory(r),/fictional/i);assert.match(buildSummary([]),/no use cases/i);});

import { LIMITS, clampNumber, sanitiseUseCase, edgeCaseExamples, formatCurrency } from "../assets/logic.js";

test("users up to 1,000,000 accepted, above capped with explanation",()=>{
  assert.equal(validateUseCase({...base,users:1000000}).valid,true);
  const over=validateUseCase({...base,users:1000001});
  assert.equal(over.valid,false); assert.match(over.errors.users,/1,000,000/);
});
test("zero and negative inputs rejected with plain explanation",()=>{
  assert.match(validateUseCase({...base,users:0}).errors.users,/no value and no payback/i);
  assert.match(validateUseCase({...base,users:-5}).errors.users,/no value and no payback/i);
  assert.match(validateUseCase({...base,hoursSavedPerUserMonth:0}).errors.hoursSavedPerUserMonth,/£0/);
  assert.match(validateUseCase({...base,hourlyCost:-1}).errors.hourlyCost,/above £0/);
});
test("computeMetrics clamps extremes, never negative or NaN",()=>{
  const m=computeMetrics({users:-5,hoursSavedPerUserMonth:NaN,hourlyCost:1e9,buildEffortWeeks:-2});
  assert.equal(m.annualValue,0); assert.equal(m.estimatedBuildCost,0);
  assert.equal(formatPayback(m.paybackMonths),"No payback");
  const huge=computeMetrics({users:1e12,hoursSavedPerUserMonth:1e6,hourlyCost:1e6,buildEffortWeeks:1e6});
  assert.ok(Number.isFinite(huge.annualValue));
  assert.equal(huge.annualValue, LIMITS.users.max*160*1000*12);
});
test("score stays bounded at extremes and value component caps at 35",()=>{
  const s=scoreUseCase({users:1000000,hoursSavedPerUserMonth:160,hourlyCost:1000,buildEffortWeeks:1,dataReadiness:99,risk:-3,controls:["human-approval","audit-trail","access-control","data-classification","monitoring"]});
  assert.ok(s.score>=0&&s.score<=100); assert.equal(s.breakdown.value,35);
  const z=scoreUseCase({users:0,hoursSavedPerUserMonth:0,hourlyCost:0,buildEffortWeeks:104,dataReadiness:0,risk:99,controls:[]});
  assert.ok(z.score>=0&&z.score<=100); assert.equal(z.annualValue,0);
});
test("sanitiseUseCase clamps stored or hand-edited data",()=>{
  const c=sanitiseUseCase({users:-1,dataReadiness:0,risk:42,controls:"nope"});
  assert.equal(c.users,0); assert.equal(c.dataReadiness,1); assert.equal(c.risk,5);
  assert.deepEqual(c.controls,[]);
  assert.equal(clampNumber("abc",1,5,3),3);
});
test("payback formatting at extremes",()=>{
  assert.equal(formatPayback(0),"Immediate (no build cost)");
  assert.equal(formatPayback(-4),"No payback");
  assert.equal(formatPayback(NaN),"No payback");
  assert.match(formatPayback(832),/Over 10 years \(832 months\)/);
});
test("edge case examples are computed, labelled and honest",()=>{
  const [zero,slow,scale]=edgeCaseExamples();
  assert.equal(zero.annualValue,0); assert.equal(formatPayback(zero.paybackMonths),"No payback");
  assert.ok(zero.firstYearNet<0);
  assert.ok(slow.paybackMonths>12); assert.ok(slow.firstYearNet<0);
  assert.equal(scale.breakdown.value,35); assert.ok(scale.annualValue>500000);
  assert.match(scale.note,/35\/35/);
  assert.match(formatCurrency(-16000),/^-£16,000$/);
});
