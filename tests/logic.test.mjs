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
