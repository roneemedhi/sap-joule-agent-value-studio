import { PROCESS_AREAS, GOVERNANCE_CONTROLS, SAMPLE_USE_CASES, validateUseCase, rankUseCases, filterByVerdict, formatCurrency, formatPayback, toCSV, buildSummary, buildInterviewStory } from "./logic.js";

const STATE_KEY="joulevalue-state-v1";
const THEME_KEY="joulevalue-theme";
const $=(id)=>document.getElementById(id);
const esc=(s)=>String(s??"").replace(/[&<>"']/g,(c)=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

let cases=load();
function load(){
  try{
    const raw=localStorage.getItem(STATE_KEY);
    if(raw){ const parsed=JSON.parse(raw); if(Array.isArray(parsed)) return parsed; }
  }catch{}
  return structuredClone(SAMPLE_USE_CASES);
}
function save(){ try{localStorage.setItem(STATE_KEY,JSON.stringify(cases));}catch{} }

// Theme
function applyTheme(theme){
  document.documentElement.dataset.theme=theme;
  const btn=$("themeToggle");
  btn.setAttribute("aria-pressed", String(theme==="dark"));
  btn.textContent=theme==="dark"?"Dark theme":"Light theme";
  try{localStorage.setItem(THEME_KEY,theme);}catch{}
}
applyTheme(localStorage.getItem(THEME_KEY)==="light"?"light":"dark");
$("themeToggle").addEventListener("click",()=>{
  applyTheme(document.documentElement.dataset.theme==="dark"?"light":"dark");
});

// Form options
$("processArea").innerHTML=PROCESS_AREAS.map(a=>`<option>${esc(a)}</option>`).join("");
$("controls").innerHTML=GOVERNANCE_CONTROLS.map(c=>`
  <label class="check" for="ctl-${c.id}"><input id="ctl-${c.id}" type="checkbox" value="${c.id}"> <span>${esc(c.label)}</span></label>`).join("");

function ranked(){ return rankUseCases(cases); }
function visible(){ return filterByVerdict(ranked(), $("verdictFilter").value); }

function render(){
  const all=ranked(), list=visible();
  const total=all.reduce((s,u)=>s+u.annualValue,0);
  const pilots=all.filter(u=>u.verdict==="Pilot candidate"||u.verdict==="Scale candidate").length;
  const avgGov=all.length?Math.round(all.reduce((s,u)=>s+u.governance.percent,0)/all.length):0;
  $("stats").innerHTML=`
    <div class="stat"><b>${all.length}</b><span>Use cases ranked</span></div>
    <div class="stat"><b>${formatCurrency(total)}</b><span>Estimated annual value</span></div>
    <div class="stat"><b>${pilots}</b><span>Pilot / scale candidates</span></div>
    <div class="stat"><b>${avgGov}%</b><span>Average governance readiness</span></div>`;

  $("emptyState").hidden=list.length!==0;
  $("cards").innerHTML=list.map((u)=>{
    const rank=all.findIndex(x=>x.id===u.id)+1;
    return `<article class="use-card">
      <div class="use-top">
        <div class="ring" style="--p:${u.score}" role="img" aria-label="Score ${u.score} out of 100"><div><b>${u.score}</b><small>/ 100</small></div></div>
        <div><p class="muted" style="margin:0">#${rank} · ${esc(u.processArea)}${u.sample?" · Fictional sample":" · Your entry"}</p>
        <h3>${esc(u.name)}</h3>
        <span class="tag">${esc(u.verdict)}</span><span class="tag">Governance ${u.governance.percent}% · ${esc(u.governance.label)}</span></div>
      </div>
      <div class="metrics">
        <div><span>Annual value</span><strong>${formatCurrency(u.annualValue)}</strong></div>
        <div><span>Payback</span><strong>${formatPayback(u.paybackMonths)}</strong></div>
        <div><span>Est. build cost</span><strong>${formatCurrency(u.estimatedBuildCost)}</strong></div>
        <div><span>First-year net</span><strong>${formatCurrency(u.firstYearNet)}</strong></div>
        <div><span>Users × hours saved</span><strong>${u.users} × ${u.hoursSavedPerUserMonth}/mo</strong></div>
        <div><span>Data / risk</span><strong>${u.dataReadiness}/5 · ${u.risk}/5</strong></div>
      </div>
      <label style="margin:0">Governance readiness</label>
      <div class="bar" role="img" aria-label="Governance ${u.governance.percent} percent"><i style="width:${u.governance.percent}%"></i></div>
      <ul class="breakdown">
        <li>Value ${u.breakdown.value}/35 · Data ${u.breakdown.dataReadiness}/20 · Governance ${u.breakdown.governance}/20</li>
        <li>Risk ${u.breakdown.risk}/15 · Effort ${u.breakdown.effort}/10 · Build ${u.buildEffortWeeks} weeks</li>
      </ul>
      <button type="button" class="delete" data-delete="${esc(u.id)}" aria-label="Delete ${esc(u.name)}">Delete</button>
    </article>`;
  }).join("");

  $("tableBody").innerHTML=list.map((u)=>{
    const rank=all.findIndex(x=>x.id===u.id)+1;
    return `<tr><td>${rank}</td><td><strong>${esc(u.name)}</strong><br><span class="muted">${esc(u.processArea)}</span></td>
      <td>${u.score}/100</td><td>${esc(u.verdict)}</td><td>${formatCurrency(u.annualValue)}</td>
      <td>${formatPayback(u.paybackMonths)}</td><td>${u.governance.percent}% (${esc(u.governance.label)})</td>
      <td><button type="button" class="delete" data-delete="${esc(u.id)}" aria-label="Delete ${esc(u.name)} from table">Delete</button></td></tr>`;
  }).join("") || `<tr><td colspan="8">No use cases match this filter.</td></tr>`;

  document.querySelectorAll("[data-delete]").forEach(btn=>{
    btn.addEventListener("click",()=>{
      const target=cases.find(c=>c.id===btn.dataset.delete);
      cases=cases.filter(c=>c.id!==btn.dataset.delete);
      save(); render();
      $("actionStatus").textContent=target?`Deleted “${target.name}”. Reset samples to restore fictional examples.`:"Deleted.";
    });
  });
}

$("verdictFilter").addEventListener("change",render);

$("useCaseForm").addEventListener("submit",(e)=>{
  e.preventDefault();
  const controls=[...document.querySelectorAll("#controls input:checked")].map(i=>i.value);
  const input={
    name:$("name").value.trim(),
    processArea:$("processArea").value,
    users:Number($("users").value),
    hoursSavedPerUserMonth:Number($("hoursSavedPerUserMonth").value),
    hourlyCost:Number($("hourlyCost").value),
    buildEffortWeeks:Number($("buildEffortWeeks").value),
    dataReadiness:Number($("dataReadiness").value),
    risk:Number($("risk").value),
    controls,
  };
  const {valid,errors}=validateUseCase(input);
  ["name","processArea","users","hoursSavedPerUserMonth","hourlyCost","buildEffortWeeks","dataReadiness","risk","controls"].forEach(k=>{
    const el=$("err-"+k); if(el) el.textContent=errors[k]||"";
    const field=$(k); if(field) field.setAttribute("aria-invalid", errors[k]?"true":"false");
  });
  if(!valid){ $("formStatus").textContent="Please fix the highlighted fields."; const first=Object.keys(errors)[0]; const f=$(first); if(f) f.focus(); return; }
  cases=[...cases,{...input,id:`own-${Date.now()}`,sample:false}];
  save(); $("verdictFilter").value="All"; render();
  $("formStatus").textContent=`Added “${input.name}” and re-ranked the portfolio.`;
  e.target.reset();
  // restore sensible defaults after reset
  $("users").value=50;$("hoursSavedPerUserMonth").value=4;$("hourlyCost").value=50;
  $("buildEffortWeeks").value=8;$("dataReadiness").value=3;$("risk").value=3;
});

async function copyText(text,label){
  $("copyFallback").value=text;
  try{ await navigator.clipboard.writeText(text); $("actionStatus").textContent=`${label} copied to clipboard.`; }
  catch{ $("copyFallback").focus(); $("copyFallback").select(); $("actionStatus").textContent=`Clipboard unavailable — ${label.toLowerCase()} is in the preview box below, selected for manual copying.`; }
}
$("copyStory").addEventListener("click",()=>copyText(buildInterviewStory(ranked()),"Interview story"));
$("copySummary").addEventListener("click",()=>copyText(buildSummary(ranked()),"Summary"));
$("exportCsv").addEventListener("click",()=>{
  const list=visible();
  if(!list.length){ $("actionStatus").textContent="Nothing to export for this filter."; return; }
  const blob=new Blob([toCSV(list)],{type:"text/csv;charset=utf-8"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a"); a.href=url; a.download="joule-agent-value-studio.csv";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  $("actionStatus").textContent=`Exported ${list.length} use case(s) as CSV.`;
});
$("resetSamples").addEventListener("click",()=>{
  cases=structuredClone(SAMPLE_USE_CASES); save(); $("verdictFilter").value="All"; render();
  $("actionStatus").textContent="Fictional samples restored. Your own entries were replaced.";
});

save(); render();
