// Pure logic for SAP Joule Agent Value Studio. No DOM, no storage.
export const PROCESS_AREAS = ["Finance","Procurement","HR","Supply Chain","Customer Service","IT Operations","Sales"];
export const GOVERNANCE_CONTROLS = [
  { id:"human-approval", label:"Human approval for consequential actions" },
  { id:"audit-trail", label:"Audit trail and traceability" },
  { id:"access-control", label:"Role-based access control" },
  { id:"data-classification", label:"Data classification and retention" },
  { id:"monitoring", label:"Monitoring, evaluation and fallback" },
];
export const SAMPLE_USE_CASES = [
  { id:"sample-1", name:"Invoice exception triage assistant", processArea:"Finance", users:120, hoursSavedPerUserMonth:6, hourlyCost:55, buildEffortWeeks:8, dataReadiness:4, risk:3, controls:["human-approval","audit-trail","access-control","monitoring"], sample:true },
  { id:"sample-2", name:"Supplier onboarding document checker", processArea:"Procurement", users:45, hoursSavedPerUserMonth:9, hourlyCost:50, buildEffortWeeks:10, dataReadiness:4, risk:3, controls:["human-approval","audit-trail","data-classification","monitoring"], sample:true },
  { id:"sample-3", name:"Employee policy question agent", processArea:"HR", users:800, hoursSavedPerUserMonth:1.5, hourlyCost:45, buildEffortWeeks:6, dataReadiness:4, risk:2, controls:["access-control","data-classification","monitoring","audit-trail"], sample:true },
  { id:"sample-4", name:"Delivery delay root-cause summariser", processArea:"Supply Chain", users:60, hoursSavedPerUserMonth:7, hourlyCost:60, buildEffortWeeks:12, dataReadiness:3, risk:4, controls:["audit-trail","access-control"], sample:true },
  { id:"sample-5", name:"Service ticket draft and routing agent", processArea:"Customer Service", users:200, hoursSavedPerUserMonth:5, hourlyCost:40, buildEffortWeeks:7, dataReadiness:5, risk:2, controls:["human-approval","audit-trail","access-control","data-classification","monitoring"], sample:true },
  { id:"sample-6", name:"Access request pre-check assistant", processArea:"IT Operations", users:35, hoursSavedPerUserMonth:4, hourlyCost:65, buildEffortWeeks:9, dataReadiness:2, risk:5, controls:["human-approval","access-control"], sample:true },
];

export function validateUseCase(input={}) {
  const errors={};
  const name=String(input.name??"").trim();
  if(name.length<3) errors.name="Enter a use-case name of at least 3 characters.";
  if(name.length>90) errors.name="Keep the name under 90 characters.";
  if(!PROCESS_AREAS.includes(input.processArea)) errors.processArea="Choose a process area.";
  const num=(k,label,min,max,integer=false)=>{
    const v=Number(input[k]);
    if(!Number.isFinite(v)||v<min||v>max) errors[k]=`${label} must be between ${min} and ${max}.`;
    else if(integer&&!Number.isInteger(v)) errors[k]=`${label} must be a whole number.`;
    return v;
  };
  num("users","Users",1,100000,true);
  num("hoursSavedPerUserMonth","Hours saved per user per month",0.1,160);
  num("hourlyCost","Hourly cost",1,1000);
  num("buildEffortWeeks","Build effort (weeks)",1,104);
  num("dataReadiness","Data readiness",1,5,true);
  num("risk","Risk",1,5,true);
  if(input.controls!==undefined && !Array.isArray(input.controls)) errors.controls="Governance controls must be a list.";
  else if(Array.isArray(input.controls)){
    const valid=new Set(GOVERNANCE_CONTROLS.map(c=>c.id));
    if(input.controls.some(c=>!valid.has(c))) errors.controls="Choose only listed governance controls.";
  }
  return { valid:Object.keys(errors).length===0, errors };
}

export function governanceReadiness(controls=[]) {
  const valid=new Set(GOVERNANCE_CONTROLS.map(c=>c.id));
  const count=[...new Set(controls)].filter(c=>valid.has(c)).length;
  const percent=Math.round((count/GOVERNANCE_CONTROLS.length)*100);
  const label=percent>=80?"Strong":percent>=50?"Developing":"Weak";
  return { count, total:GOVERNANCE_CONTROLS.length, percent, label };
}

export function verdictForScore(score){
  if(score>=75) return "Scale candidate";
  if(score>=60) return "Pilot candidate";
  if(score>=45) return "Validate first";
  return "Hold / redesign";
}

export function computeMetrics(uc){
  const users=Number(uc.users)||0, hours=Number(uc.hoursSavedPerUserMonth)||0, hourly=Number(uc.hourlyCost)||0, weeks=Number(uc.buildEffortWeeks)||0;
  const monthlyValue=users*hours*hourly;
  const annualValue=monthlyValue*12;
  // Transparent fictional assumption: build cost approximated as 40h/week at the entered blended hourly cost.
  const estimatedBuildCost=weeks*40*hourly;
  const paybackMonths=monthlyValue>0?estimatedBuildCost/monthlyValue:Infinity;
  const firstYearNet=annualValue-estimatedBuildCost;
  return { monthlyValue, annualValue, estimatedBuildCost, paybackMonths, firstYearNet };
}

export function scoreUseCase(uc){
  const m=computeMetrics(uc);
  const gov=governanceReadiness(uc.controls||[]);
  const valueScore=Math.min(m.annualValue/500000,1)*35;
  const dataScore=((Number(uc.dataReadiness)||0)/5)*20;
  const governanceScore=(gov.percent/100)*20;
  const riskScore=((6-(Number(uc.risk)||5))/5)*15;
  const effortScore=Math.max(0,1-(Number(uc.buildEffortWeeks)||104)/26)*10;
  const breakdown={
    value:Math.round(valueScore*10)/10,
    dataReadiness:Math.round(dataScore*10)/10,
    governance:Math.round(governanceScore*10)/10,
    risk:Math.round(riskScore*10)/10,
    effort:Math.round(effortScore*10)/10,
  };
  const score=Math.round(valueScore+dataScore+governanceScore+riskScore+effortScore);
  return { ...m, governance:gov, breakdown, score, verdict:verdictForScore(score) };
}

export function enrich(uc){ return { ...uc, ...scoreUseCase(uc) }; }
export function rankUseCases(list=[]){ return list.map(enrich).sort((a,b)=>b.score-a.score||b.annualValue-a.annualValue||a.name.localeCompare(b.name)); }
export function filterByVerdict(ranked=[], verdict="All"){ return verdict==="All"?[...ranked]:ranked.filter(u=>u.verdict===verdict); }

export function formatCurrency(value){
  if(!Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-GB",{style:"currency",currency:"GBP",maximumFractionDigits:0}).format(value);
}
export function formatNumber(value,digits=0){
  if(!Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-GB",{minimumFractionDigits:digits,maximumFractionDigits:digits}).format(value);
}
export function formatPayback(months){
  if(!Number.isFinite(months)) return "No payback";
  if(months<1) return "Under 1 month";
  return `${formatNumber(months,1)} months`;
}

function csvCell(v){ const s=String(v??""); return /[",\n]/.test(s)?`"${s.replaceAll('"','""')}"`:s; }
export function toCSV(ranked=[]){
  const header=["Rank","Name","Process area","Users","Hours saved/user/month","Hourly cost","Build effort (weeks)","Data readiness","Risk","Governance %","Governance label","Score","Verdict","Annual value","Estimated build cost","Payback (months)","First-year net"];
  const rows=ranked.map((u,i)=>[i+1,u.name,u.processArea,u.users,u.hoursSavedPerUserMonth,u.hourlyCost,u.buildEffortWeeks,u.dataReadiness,u.risk,u.governance.percent,u.governance.label,u.score,u.verdict,Math.round(u.annualValue),Math.round(u.estimatedBuildCost),Number.isFinite(u.paybackMonths)?Math.round(u.paybackMonths*10)/10:"",Math.round(u.firstYearNet)]);
  return [header,...rows].map(r=>r.map(csvCell).join(",")).join("\n")+"\n";
}

export function buildSummary(ranked=[]){
  if(!ranked.length) return "SAP Joule Agent Value Studio: no use cases in the portfolio yet.";
  const total=ranked.reduce((s,u)=>s+u.annualValue,0);
  const top=ranked[0];
  return [
    "SAP Joule Agent Value Studio — portfolio summary (fictional sample / user-entered data, not affiliated with SAP)",
    `${ranked.length} use case(s) ranked. Combined estimated annual value: ${formatCurrency(total)}.`,
    `Top ranked: ${top.name} (${top.processArea}) — score ${top.score}/100, ${top.verdict}, annual value ${formatCurrency(top.annualValue)}, payback ${formatPayback(top.paybackMonths)}, governance ${top.governance.percent}% (${top.governance.label}).`,
    ...ranked.map((u,i)=>`${i+1}. ${u.name} — ${u.score}/100, ${u.verdict}, ${formatCurrency(u.annualValue)}/year`),
  ].join("\n");
}

export function buildInterviewStory(ranked=[]){
  if(!ranked.length) return "Add or restore a use case first, then copy an interview story about how you would prioritise it.";
  const top=ranked[0];
  const weak=ranked.filter(u=>u.governance.label==="Weak").length;
  return [
    "How I would prioritise Joule-style AI agents in an enterprise portfolio:",
    "",
    `I start with the business process, not the model. In this fictional portfolio, ${top.name} in ${top.processArea} ranks first with a score of ${top.score}/100 because it combines an estimated ${formatCurrency(top.annualValue)} in annual value with ${top.governance.percent}% governance readiness and a payback of ${formatPayback(top.paybackMonths)}.`,
    "",
    "My scoring weights value most heavily, then data readiness and governance, then risk and build effort. That order matters: a high-value agent with weak controls or poor data is a pilot risk, not a scale candidate.",
    "",
    weak?`I would hold back ${weak} use case(s) with weak governance until human approval, audit, access and monitoring controls are in place, then re-score before funding a pilot.`:"Every use case here has at least developing governance, so I would pilot the top candidate with human approval, audit trails and measured outcomes before scaling.",
    "",
    "This is an independent portfolio demo with fictional data, not a claim about any real SAP deployment.",
  ].join("\n");
}

const api={PROCESS_AREAS,GOVERNANCE_CONTROLS,SAMPLE_USE_CASES,validateUseCase,governanceReadiness,verdictForScore,computeMetrics,scoreUseCase,enrich,rankUseCases,filterByVerdict,formatCurrency,formatNumber,formatPayback,toCSV,buildSummary,buildInterviewStory};
if(typeof window!=="undefined") window.JouleValueLogic=api;
export default api;
