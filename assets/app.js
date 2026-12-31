import { PROCESS_AREAS, GOVERNANCE_CONTROLS, SAMPLE_USE_CASES, validateUseCase, rankUseCases, filterByVerdict, formatCurrency, formatNumber, formatPayback, toCSV, buildSummary, buildInterviewStory, edgeCaseExamples } from "./logic.js";

const STATE_KEY = "joulevalue-state-v1";
const THEME_KEY = "joulevalue-theme";
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

let cases = load();
function load() {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) { const parsed = JSON.parse(raw); if (Array.isArray(parsed)) return parsed; }
  } catch { /* storage unavailable, fall through to samples */ }
  return structuredClone(SAMPLE_USE_CASES);
}
function save() { try { localStorage.setItem(STATE_KEY, JSON.stringify(cases)); } catch { /* storage unavailable */ } }

// Theme: assets/theme.js already set data-theme before first paint from the
// saved choice or the system preference. Here we only sync the toggle.
function syncThemeToggle() {
  const theme = document.documentElement.dataset.theme === "light" ? "light" : "dark";
  const btn = $("themeToggle");
  btn.setAttribute("aria-pressed", String(theme === "dark"));
  btn.textContent = theme === "dark" ? "Dark theme" : "Light theme";
}
$("themeToggle").addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem(THEME_KEY, next); } catch { /* storage unavailable */ }
  syncThemeToggle();
});
syncThemeToggle();

// Form options
$("processArea").innerHTML = PROCESS_AREAS.map((a) => `<option>${esc(a)}</option>`).join("");
$("controls").innerHTML = GOVERNANCE_CONTROLS.map((c) => `
  <label class="check" for="ctl-${c.id}"><input id="ctl-${c.id}" type="checkbox" value="${c.id}"> <span>${esc(c.label)}</span></label>`).join("");

// Edge cases, illustrated with the same maths as real entries.
$("edgeCards").innerHTML = edgeCaseExamples().map((e) => `
  <article class="edge-card">
    <h4>${esc(e.title)}</h4>
    <p class="muted">Illustrative input: ${esc(e.input)}.</p>
    <p class="edge-nums">Annual value ${formatCurrency(e.annualValue)} · Payback ${formatPayback(e.paybackMonths)} · First-year net ${formatCurrency(e.firstYearNet)} · Value score ${formatNumber(e.breakdown.value, 1)}/35</p>
    <p>${esc(e.note)}</p>
  </article>`).join("");

function ranked() { return rankUseCases(cases); }
function visible() { return filterByVerdict(ranked(), $("verdictFilter").value); }

/* ---------- 3D value-stations walkthrough ---------- */
const orbit = { angle: 0, zoom: 1, selectedId: null, tourTimer: null };
const TILT = -13;

function stationRadius() {
  const w = $("orbitScene").clientWidth || 640;
  return Math.max(92, Math.min(310, w / 2 - 84));
}
function applyOrbit() {
  $("orbitRing").style.transform = `rotateX(${TILT}deg) rotateY(${orbit.angle}deg)`;
  $("sceneZoom").style.transform = `scale(${orbit.zoom})`;
  $("zoomLabel").textContent = `${Math.round(orbit.zoom * 100)}%`;
}
function selectStation(id, rotateToFront = true) {
  const all = ranked();
  const idx = all.findIndex((u) => u.id === id);
  if (idx < 0) return;
  orbit.selectedId = id;
  if (rotateToFront && all.length > 1) {
    const step = 360 / all.length;
    // Shortest rotation that brings this station to the front.
    let target = -idx * step;
    while (target - orbit.angle > 180) target -= 360;
    while (target - orbit.angle < -180) target += 360;
    orbit.angle = target;
  }
  applyOrbit();
  renderStations();
}
function stepStation(dir) {
  const all = ranked();
  if (!all.length) return;
  const idx = Math.max(0, all.findIndex((u) => u.id === orbit.selectedId));
  selectStation(all[(idx + dir + all.length) % all.length].id);
}
function stopTour() {
  if (orbit.tourTimer) clearInterval(orbit.tourTimer);
  orbit.tourTimer = null;
  $("tourPlay").textContent = "Play tour";
  $("tourPlay").setAttribute("aria-pressed", "false");
}
$("tourNext").addEventListener("click", () => { stopTour(); stepStation(1); });
$("tourPrev").addEventListener("click", () => { stopTour(); stepStation(-1); });
$("tourPlay").addEventListener("click", () => {
  if (orbit.tourTimer) { stopTour(); return; }
  if (ranked().length < 2) return;
  // Guided tour advances station by station. With reduced motion the
  // rotation is instant (CSS kills transitions); nothing auto-plays on load.
  stepStation(1);
  orbit.tourTimer = setInterval(() => stepStation(1), reducedMotion.matches ? 4000 : 2800);
  $("tourPlay").textContent = "Pause tour";
  $("tourPlay").setAttribute("aria-pressed", "true");
});
function setZoom(z) { orbit.zoom = Math.min(1.6, Math.max(0.6, Math.round(z * 100) / 100)); applyOrbit(); }
$("zoomIn").addEventListener("click", () => setZoom(orbit.zoom + 0.15));
$("zoomOut").addEventListener("click", () => setZoom(orbit.zoom - 0.15));
$("orbitReset").addEventListener("click", () => {
  stopTour(); orbit.zoom = 1;
  const all = ranked();
  if (all.length) selectStation(all[0].id); else { orbit.angle = 0; applyOrbit(); }
});

// Drag to orbit (a short drag still lets hotspot clicks through).
(() => {
  const scene = $("orbitScene");
  let startX = null, startAngle = 0, moved = false;
  scene.addEventListener("pointerdown", (e) => { startX = e.clientX; startAngle = orbit.angle; moved = false; });
  scene.addEventListener("pointermove", (e) => {
    if (startX === null) return;
    const dx = e.clientX - startX;
    if (Math.abs(dx) > 6) moved = true;
    if (moved) { orbit.angle = startAngle + dx * 0.45; applyOrbit(); }
  });
  const end = (e) => {
    if (moved) { // swallow the click that ends a drag
      const swallow = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
      scene.addEventListener("click", swallow, { capture: true, once: true });
    }
    startX = null; moved = false;
  };
  scene.addEventListener("pointerup", end);
  scene.addEventListener("pointercancel", end);
  scene.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); orbit.angle += 15; applyOrbit(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); orbit.angle -= 15; applyOrbit(); }
    else if (e.key === "+" || e.key === "=") { e.preventDefault(); setZoom(orbit.zoom + 0.15); }
    else if (e.key === "-" || e.key === "_") { e.preventDefault(); setZoom(orbit.zoom - 0.15); }
    else if (e.key === "Home") { e.preventDefault(); $("orbitReset").click(); }
  });
  window.addEventListener("resize", () => renderStations(false));
})();

function renderStations(rebuildDetail = true) {
  const all = ranked();
  const ring = $("orbitRing");
  $("sceneEmpty").hidden = all.length !== 0;
  const controlsOff = all.length === 0;
  ["tourPrev", "tourNext", "tourPlay", "zoomIn", "zoomOut", "orbitReset"].forEach((id) => { $(id).disabled = controlsOff; });
  if (!all.some((u) => u.id === orbit.selectedId)) orbit.selectedId = all.length ? all[0].id : null;
  const radius = stationRadius();
  ring.innerHTML = all.map((u, i) => {
    const a = all.length > 1 ? (360 / all.length) * i : 0;
    return `<button type="button" class="hotspot" data-station="${esc(u.id)}" data-angle="${a}"
      aria-current="${u.id === orbit.selectedId}" aria-label="Station ${i + 1}: ${esc(u.name)}, score ${u.score} out of 100, ${esc(u.verdict)}">
      <b>${u.score}/100</b><span>#${i + 1} ${esc(u.name)}</span></button>`;
  }).join("");
  ring.querySelectorAll(".hotspot").forEach((el) => {
    el.style.transform = `rotateY(${el.dataset.angle}deg) translateZ(${radius}px)`;
    el.addEventListener("click", () => { stopTour(); selectStation(el.dataset.station); });
  });
  $("stationList").innerHTML = all.map((u, i) => `
    <li><button type="button" data-station-list="${esc(u.id)}" aria-current="${u.id === orbit.selectedId}">
      <span>#${i + 1} ${esc(u.name)} · ${esc(u.processArea)}${u.sample ? " · Fictional sample" : " · Your entry"}</span>
      <span class="st-score">${u.score}/100</span></button></li>`).join("");
  $("stationList").querySelectorAll("[data-station-list]").forEach((el) => {
    el.addEventListener("click", () => { stopTour(); selectStation(el.dataset.stationList); });
  });
  if (rebuildDetail) {
    const sel = all.find((u) => u.id === orbit.selectedId);
    const idx = sel ? all.indexOf(sel) : -1;
    $("stationDetail").innerHTML = sel ? `
      <p class="muted">Station ${idx + 1} of ${all.length} · ${esc(sel.processArea)}${sel.sample ? " · Fictional sample" : " · Your entry"}</p>
      <h3>${esc(sel.name)}</h3>
      <p><strong>${sel.score}/100, ${esc(sel.verdict)}.</strong> Annual value ${formatCurrency(sel.annualValue)}, payback ${formatPayback(sel.paybackMonths)}, first-year net ${formatCurrency(sel.firstYearNet)}.</p>
      <p>Governance ${sel.governance.percent}% (${esc(sel.governance.label)}), data readiness ${sel.dataReadiness}/5, risk ${sel.risk}/5, build ${sel.buildEffortWeeks} weeks.</p>`
      : `<h3>No station selected</h3><p>Add a use case or reset the fictional samples to refill the orbit.</p>`;
  }
  applyOrbit();
}

/* ---------- Portfolio rendering ---------- */
function ringSvg(score) {
  const c = 2 * Math.PI * 32;
  const filled = (Math.min(100, Math.max(0, score)) / 100) * c;
  return `<svg viewBox="0 0 76 76" width="76" height="76" aria-hidden="true">
    <circle class="ring-track" cx="38" cy="38" r="32" fill="none" stroke-width="8"></circle>
    <circle class="ring-value" cx="38" cy="38" r="32" fill="none" stroke-width="8" stroke-linecap="round"
      stroke-dasharray="${filled.toFixed(1)} ${c.toFixed(1)}"></circle></svg>`;
}
function barSvg(percent) {
  const w = Math.min(100, Math.max(0, percent));
  return `<svg class="bar" viewBox="0 0 100 10" preserveAspectRatio="none" role="img" aria-label="Governance ${percent} percent">
    <rect class="bar-track" x="0" y="0" width="100" height="10" rx="5"></rect>
    <rect class="bar-value" x="0" y="0" width="${w}" height="10" rx="5"></rect></svg>`;
}

function render() {
  const all = ranked(), list = visible();
  const total = all.reduce((s, u) => s + u.annualValue, 0);
  const pilots = all.filter((u) => u.verdict === "Pilot candidate" || u.verdict === "Scale candidate").length;
  const avgGov = all.length ? Math.round(all.reduce((s, u) => s + u.governance.percent, 0) / all.length) : 0;
  $("stats").innerHTML = `
    <div class="stat"><b>${all.length}</b><span>Use cases ranked</span></div>
    <div class="stat"><b>${formatCurrency(total)}</b><span>Estimated annual value</span></div>
    <div class="stat"><b>${pilots}</b><span>Pilot / scale candidates</span></div>
    <div class="stat"><b>${avgGov}%</b><span>Average governance readiness</span></div>`;

  renderStations();

  $("emptyState").hidden = list.length !== 0;
  $("cards").innerHTML = list.map((u) => {
    const rank = all.findIndex((x) => x.id === u.id) + 1;
    return `<article class="use-card">
      <div class="use-top">
        <div class="ring" role="img" aria-label="Score ${u.score} out of 100">${ringSvg(u.score)}<div><b>${u.score}</b><small>/ 100</small></div></div>
        <div><p class="muted">#${rank} · ${esc(u.processArea)}${u.sample ? " · Fictional sample" : " · Your entry"}</p>
        <h3>${esc(u.name)}</h3>
        <span class="tag">${esc(u.verdict)}</span><span class="tag">Governance ${u.governance.percent}% · ${esc(u.governance.label)}</span></div>
      </div>
      <div class="metrics">
        <div><span>Annual value</span><strong>${formatCurrency(u.annualValue)}</strong></div>
        <div><span>Payback</span><strong>${formatPayback(u.paybackMonths)}</strong></div>
        <div><span>Est. build cost</span><strong>${formatCurrency(u.estimatedBuildCost)}</strong></div>
        <div><span>First-year net</span><strong>${formatCurrency(u.firstYearNet)}</strong></div>
        <div><span>Users × hours saved</span><strong>${formatNumber(u.users)} × ${u.hoursSavedPerUserMonth}/mo</strong></div>
        <div><span>Data / risk</span><strong>${u.dataReadiness}/5 · ${u.risk}/5</strong></div>
      </div>
      <p class="muted">Governance readiness</p>
      ${barSvg(u.governance.percent)}
      <ul class="breakdown">
        <li>Value ${u.breakdown.value}/35 · Data ${u.breakdown.dataReadiness}/20 · Governance ${u.breakdown.governance}/20</li>
        <li>Risk ${u.breakdown.risk}/15 · Effort ${u.breakdown.effort}/10 · Build ${u.buildEffortWeeks} weeks</li>
      </ul>
      <button type="button" class="delete" data-delete="${esc(u.id)}" aria-label="Delete ${esc(u.name)}">Delete</button>
    </article>`;
  }).join("");

  $("tableBody").innerHTML = list.map((u) => {
    const rank = all.findIndex((x) => x.id === u.id) + 1;
    return `<tr><td>${rank}</td><td><strong>${esc(u.name)}</strong><br><span class="muted">${esc(u.processArea)}</span></td>
      <td>${u.score}/100</td><td>${esc(u.verdict)}</td><td>${formatCurrency(u.annualValue)}</td>
      <td>${formatPayback(u.paybackMonths)}</td><td>${u.governance.percent}% (${esc(u.governance.label)})</td>
      <td><button type="button" class="delete" data-delete="${esc(u.id)}" aria-label="Delete ${esc(u.name)} from table">Delete</button></td></tr>`;
  }).join("") || `<tr><td colspan="8">No use cases match this filter.</td></tr>`;

  document.querySelectorAll("[data-delete]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = cases.find((c) => c.id === btn.dataset.delete);
      cases = cases.filter((c) => c.id !== btn.dataset.delete);
      save(); render();
      $("actionStatus").textContent = target ? `Deleted “${target.name}”. Reset samples to restore fictional examples.` : "Deleted.";
    });
  });
}

$("verdictFilter").addEventListener("change", render);

$("useCaseForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const controls = [...document.querySelectorAll("#controls input:checked")].map((i) => i.value);
  const input = {
    name: $("name").value.trim(),
    processArea: $("processArea").value,
    users: Number($("users").value),
    hoursSavedPerUserMonth: Number($("hoursSavedPerUserMonth").value),
    hourlyCost: Number($("hourlyCost").value),
    buildEffortWeeks: Number($("buildEffortWeeks").value),
    dataReadiness: Number($("dataReadiness").value),
    risk: Number($("risk").value),
    controls,
  };
  const { valid, errors } = validateUseCase(input);
  ["name", "processArea", "users", "hoursSavedPerUserMonth", "hourlyCost", "buildEffortWeeks", "dataReadiness", "risk", "controls"].forEach((k) => {
    const el = $("err-" + k); if (el) el.textContent = errors[k] || "";
    const field = $(k); if (field) field.setAttribute("aria-invalid", errors[k] ? "true" : "false");
  });
  if (!valid) { $("formStatus").textContent = "Please fix the highlighted fields. The note under each field explains the limit."; const first = Object.keys(errors)[0]; const f = $(first); if (f) f.focus(); return; }
  const entry = { ...input, id: `own-${Date.now()}`, sample: false };
  cases = [...cases, entry];
  save(); $("verdictFilter").value = "All"; render();
  selectStation(entry.id);
  $("formStatus").textContent = `Added “${input.name}” and re-ranked the portfolio. It is now a station in the walkthrough above.`;
  e.target.reset();
  $("users").value = 50; $("hoursSavedPerUserMonth").value = 4; $("hourlyCost").value = 50;
  $("buildEffortWeeks").value = 8; $("dataReadiness").value = 3; $("risk").value = 3;
});

async function copyText(text, label) {
  $("copyFallback").value = text;
  try { await navigator.clipboard.writeText(text); $("actionStatus").textContent = `${label} copied to clipboard.`; }
  catch { $("copyFallback").focus(); $("copyFallback").select(); $("actionStatus").textContent = `Clipboard unavailable, ${label.toLowerCase()} is in the preview box below, selected for manual copying.`; }
}
$("copyStory").addEventListener("click", () => copyText(buildInterviewStory(ranked()), "Interview story"));
$("copySummary").addEventListener("click", () => copyText(buildSummary(ranked()), "Summary"));
$("exportCsv").addEventListener("click", () => {
  const list = visible();
  if (!list.length) { $("actionStatus").textContent = "Nothing to export for this filter."; return; }
  const blob = new Blob([toCSV(list)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = "joule-agent-value-studio.csv";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  $("actionStatus").textContent = `Exported ${list.length} use case(s) as CSV.`;
});
$("resetSamples").addEventListener("click", () => {
  stopTour();
  cases = structuredClone(SAMPLE_USE_CASES); save(); $("verdictFilter").value = "All"; render();
  $("actionStatus").textContent = "Fictional samples restored. Your own entries were replaced.";
});

save(); render();
