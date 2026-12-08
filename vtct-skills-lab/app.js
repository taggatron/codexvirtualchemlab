import { TABS, QUALIFICATIONS, PRACTICALS, DISCLAIMER, practicalsFor, getPractical, getQualification } from './catalog.js';
import { calculate, summarise } from './models.js';
import { createStage } from './scene.js';

const STORE_KEY = 'vtct-practical-lab:v1';
const $ = selector => document.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = value => Number.isFinite(value) ? Number(value.toFixed(3)).toLocaleString('en-GB', { maximumFractionDigits: 3 }) : '—';
const STATUS_LABEL = { ok: 'Good practice', caution: 'Take care', unsafe: 'Unsafe setting' };

// ── Persistence: progress is stored separately for each qualification.
function loadStore() { try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch { return {}; } }
let store = loadStore();
let saveTimer = 0;
function save() { clearTimeout(saveTimer); saveTimer = setTimeout(() => { try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch { /* storage unavailable */ } }, 150); }
function qualStore(qualId) { return (store[qualId] ||= { practicals: {}, lastPractical: null }); }
function record(practicalId) {
  const p = getPractical(practicalId), qs = qualStore(p.qual);
  return (qs.practicals[practicalId] ||= { rows: [], notes: '', answered: null, step: 0, value: p.parameter.value, trial: 0 });
}
function isComplete(practicalId) {
  const rec = qualStore(getPractical(practicalId).qual).practicals[practicalId];
  if (!rec) return false;
  return evidence(practicalId).every(item => item.done);
}
function evidence(practicalId) {
  const p = getPractical(practicalId), rec = record(practicalId);
  return [
    { label: 'Work through the four method stages', done: (rec.visited?.length || 0) >= 4 },
    { label: 'Record at least 3 readings at 2 or more settings', done: rec.rows.length >= 3 && new Set(rec.rows.map(r => r.parameter)).size >= 2 },
    { label: 'Answer the practice question correctly', done: rec.answered === p.question.answer },
  ];
}

// ── Application state
const state = { tab: 'hairdressing', qual: 'hair-l2', practical: null };
let stage = null;

function selectPractical(id, { pushHash = true } = {}) {
  const p = getPractical(id); if (!p) return;
  const q = getQualification(p.qual);
  menuOpen = false;
  state.tab = q.tab; state.qual = q.id; state.practical = id;
  qualStore(q.id).lastPractical = id;
  (store.lastQual ||= {})[q.tab] = q.id; store.lastActiveQual = q.id;
  const rec = record(id);
  rec.visited ||= [];
  if (!rec.visited.includes(rec.step)) rec.visited.push(rec.step);
  if (pushHash && location.hash !== `#${id}`) history.replaceState(null, '', `#${id}`);
  renderAll();
  loadStage();
  save();
}
function selectQualification(qualId) {
  const q = getQualification(qualId), qs = qualStore(qualId);
  const target = qs.lastPractical && getPractical(qs.lastPractical)?.qual === qualId ? qs.lastPractical : practicalsFor(qualId)[0].id;
  state.tab = q.tab; selectPractical(target);
}
function selectTab(tabId) {
  const candidates = QUALIFICATIONS.filter(q => q.tab === tabId);
  const remembered = candidates.find(q => q.id === state.qual) || candidates.find(q => q.id === store.lastQual?.[tabId]) || candidates[0];
  selectQualification(remembered.id);
}

function current() { const p = getPractical(state.practical), rec = record(state.practical); return { p, rec, result: calculate(p.scene, rec.value) }; }
function loadStage() {
  const { p } = current();
  if (!stage) return;
  stage.load(p.scene);
  pushStage(true);
}
function pushStage(snap = false) {
  if (!stage) return;
  const { rec, result } = current();
  stage.set({ x: rec.value, r: result, step: rec.step });
  if (snap) stage.snap();
}

// ── Rendering
let menuOpen = false;
function renderTabs() {
  $('#tabs').innerHTML = TABS.map(t => {
    const quals = QUALIFICATIONS.filter(q => q.tab === t.id), hasMenu = quals.length > 1, selected = t.id === state.tab;
    const activeQ = getQualification(state.qual);
    const badge = hasMenu && selected ? `<span class="lvl">Level ${activeQ.level}</span>` : '';
    const button = `<button role="tab" type="button" id="tab-${t.id}" data-tab="${t.id}" aria-selected="${selected}" tabindex="${selected ? 0 : -1}"${hasMenu ? ` aria-haspopup="menu" aria-expanded="${menuOpen}" aria-controls="menu-${t.id}"` : ''}><span aria-hidden="true">${t.icon}</span>${esc(t.label)}${badge}${hasMenu ? '<span class="caret" aria-hidden="true">▾</span>' : ''}</button>`;
    if (!hasMenu) return `<div class="tab-wrap">${button}</div>`;
    const items = quals.map(q => {
      const list = practicalsFor(q.id), done = list.filter(p => isComplete(p.id)).length, active = q.id === state.qual;
      return `<button type="button" role="menuitemradio" class="menu-item${active ? ' is-active' : ''}" data-qual="${q.id}" aria-checked="${active}" style="--accent:${q.accent}">
        <span class="menu-icon" aria-hidden="true">${q.icon}</span>
        <span class="menu-copy"><span class="menu-eyebrow">${esc(q.code)} · LEVEL ${q.level}</span><strong>${esc(q.title)}</strong>
        <small>${list.length} practicals · ${esc(q.passMark)} · <b>${done}/${list.length} complete</b></small></span>
        ${active ? '<span class="menu-check" aria-label="Active">✓</span>' : ''}</button>`;
    }).join('');
    return `<div class="tab-wrap has-menu">${button}<div class="menu" id="menu-${t.id}" role="menu" aria-label="${esc(t.label)} qualifications"${menuOpen ? '' : ' hidden'}>${items}</div></div>`;
  }).join('');
}
function setMenu(open, { focus = false } = {}) {
  const hadFocus = $('#tabs').contains(document.activeElement) && !document.activeElement.closest('.menu');
  menuOpen = open; renderTabs();
  if (hadFocus && !focus) $(`#tab-${state.tab}`)?.focus();
  if (open && focus) $('.menu-item.is-active, .menu-item')?.focus();
  if (!open && focus) $('#tab-beauty')?.focus();
}
function renderCatalogue() {
  const q = getQualification(state.qual), list = practicalsFor(q.id), done = list.filter(p => isComplete(p.id)).length;
  $('#catalogue').innerHTML = `<div class="cat-head"><span>PRACTICALS</span><b>${done}/${list.length}</b></div>` +
    `<div class="cat-list">` + list.map(p => `<button type="button" class="cat-item${p.id === state.practical ? ' is-selected' : ''}" data-practical="${p.id}" aria-current="${p.id === state.practical}" style="--pc:${p.color}">
      <span class="cat-icon" aria-hidden="true">${p.icon}</span>
      <span class="cat-copy"><strong>${esc(p.title)}</strong><small>${esc(p.area)}</small></span>
      ${isComplete(p.id) ? '<span class="cat-done" title="Complete" aria-label="Complete">✓</span>' : ''}
    </button>`).join('') + `</div><p class="cat-foot">${esc(DISCLAIMER)}</p>`;
}
function renderIntro() {
  const { p } = current(), q = getQualification(p.qual);
  $('#workspace').style.setProperty('--pc', p.color);
  $('#intro').innerHTML = `<div class="eyebrow"><span>${esc(q.title.toUpperCase())} · ${esc(p.area.toUpperCase())}</span><span>${esc(p.topic)}</span></div>
    <h1>${esc(p.title)}</h1>
    <p class="objective">${esc(p.objective)}</p>
    <details class="principle"><summary>Key idea</summary><p>${esc(p.principle)}</p></details>`;
}
function renderSteps() {
  const { p, rec } = current();
  $('#steps').innerHTML = p.steps.map((s, i) => `<li><button type="button" class="step${i === rec.step ? ' is-current' : ''}${rec.visited?.includes(i) ? ' is-visited' : ''}" data-step="${i}" aria-current="${i === rec.step ? 'step' : 'false'}">
    <span class="step-num">${i + 1}</span><span class="step-copy"><strong>${esc(s.title)}</strong><small>${esc(s.detail)}</small></span></button></li>`).join('');
  $('#stage-step').textContent = `Stage ${rec.step + 1} of ${p.steps.length}: ${p.steps[rec.step].title}`;
}
function readingHTML() {
  const { p, rec, result } = current();
  return `<div class="reading status-${result.status}" aria-live="polite">
    <div class="reading-label">${esc(result.label)}</div>
    <div class="reading-value"><span>${fmt(result.value)}</span><small>${esc(result.unit)}</small></div>
    <div class="status-pill status-${result.status}"><i aria-hidden="true"></i><span><b>${STATUS_LABEL[result.status]}</b> · ${esc(result.statusText)}</span></div>
    ${result.details.length ? `<dl class="details">${result.details.map(d => `<div><dt>${esc(d.label)}</dt><dd>${esc(typeof d.value === 'number' ? fmt(d.value) : d.value)}${d.unit ? ` <small>${esc(d.unit)}</small>` : ''}</dd></div>`).join('')}</dl>` : ''}
    <p class="explanation">${esc(result.explanation)}</p>
  </div>`;
}
function resultsHTML() {
  const { p, rec } = current();
  if (!rec.rows.length) return `<p class="muted">No readings yet. Set a value, preview the method stages, then press <b>Record reading</b>. Repeat at different settings to compare.</p>`;
  const summary = summarise(rec.rows);
  return `<div class="table-wrap"><table><caption class="sr-only">Recorded readings</caption><thead><tr><th>#</th><th>${esc(p.parameter.label)} (${esc(p.parameter.unit)})</th><th>${esc(rec.rows[0].label)} (${esc(rec.rows[0].unit)})</th><th>Safety</th></tr></thead><tbody>` +
    rec.rows.map(r => `<tr><td>${r.trial}</td><td>${fmt(r.parameter)}</td><td>${fmt(r.value)}</td><td><span class="dot status-${r.status}" title="${STATUS_LABEL[r.status]}"></span>${STATUS_LABEL[r.status]}</td></tr>`).join('') +
    `</tbody></table></div>` +
    `<table class="summary"><caption>Mean by setting</caption><thead><tr><th>Setting</th><th>n</th><th>Mean</th><th>Range</th></tr></thead><tbody>${summary.map(s => `<tr><td>${fmt(s.parameter)}</td><td>${s.count}</td><td>${fmt(s.mean)}</td><td>${fmt(s.range)}</td></tr>`).join('')}</tbody></table>`;
}
function evidenceHTML() {
  return `<ul class="evidence">${evidence(state.practical).map(e => `<li class="${e.done ? 'done' : ''}"><span aria-hidden="true">${e.done ? '✓' : '○'}</span>${esc(e.label)}</li>`).join('')}</ul>`;
}
function questionHTML() {
  const { p, rec } = current(), q = p.question, answered = rec.answered !== null && rec.answered !== undefined;
  return `<p class="q-prompt">${esc(q.prompt)}</p>` + q.options.map((o, i) => {
    const cls = answered ? (i === q.answer ? ' is-correct' : i === rec.answered ? ' is-wrong' : '') : '';
    return `<button type="button" class="option${cls}" data-option="${i}" ${answered ? 'aria-disabled="true"' : ''}><span>${String.fromCharCode(65 + i)}</span>${esc(o)}</button>`;
  }).join('') + (answered ? `<p class="q-feedback ${rec.answered === q.answer ? 'good' : 'bad'}"><b>${rec.answered === q.answer ? 'Correct.' : 'Not quite.'}</b> ${esc(q.explanation)} ${rec.answered !== q.answer ? '<button type="button" class="link" data-retry>Try again</button>' : ''}</p>` : '');
}
function renderInspector() {
  const { p, rec } = current();
  const par = p.parameter;
  $('#inspector').innerHTML = `
    <section class="panel">
      <h3>Variable</h3>
      <label class="slider" for="param"><span>${esc(par.label)}</span><output id="param-out">${fmt(rec.value)} ${esc(par.unit)}</output></label>
      <input id="param" type="range" min="${par.min}" max="${par.max}" step="${par.step}" value="${rec.value}" aria-describedby="param-help" />
      <div class="range-ends"><span>${fmt(par.min)}</span><span>${fmt(par.max)} ${esc(par.unit)}</span></div>
      <p id="param-help" class="help"><b>Investigate:</b> ${esc(p.variable)}<br><b>Keep constant:</b> ${esc(p.controls)}</p>
    </section>
    <section class="panel" id="reading-panel">${readingHTML()}
      <div class="row"><button type="button" class="primary" id="record">Record reading</button></div>
    </section>
    <section class="panel">
      <h3>Results notebook <small>${rec.rows.length} reading${rec.rows.length === 1 ? '' : 's'}</small></h3>
      <div id="results">${resultsHTML()}</div>
      <div class="row"><button type="button" class="secondary" id="csv" ${rec.rows.length ? '' : 'disabled'}>Export CSV</button><button type="button" class="ghost" id="clear" ${rec.rows.length ? '' : 'disabled'}>Clear readings</button></div>
    </section>
    <section class="panel"><h3>Evidence checklist</h3><div id="evidence">${evidenceHTML()}</div></section>
    <section class="panel"><h3>Practice question</h3><div id="question">${questionHTML()}</div></section>
    <section class="panel"><h3>Notes</h3><label class="sr-only" for="notes">Notes for ${esc(p.title)}</label><textarea id="notes" rows="4" placeholder="Record observations, client-care points and evaluation…">${esc(rec.notes)}</textarea></section>
    <section class="panel safety"><h3>Safety &amp; model limits</h3><p><b>Safe practice:</b> ${esc(p.caution)}</p><p><b>Equipment:</b> ${esc(p.equipment.join(', '))}.</p><p><b>Model limit:</b> ${esc(p.simLimit)}</p></section>`;
}
function renderAll() { renderTabs(); renderCatalogue(); renderIntro(); renderSteps(); renderInspector(); }
function refreshLive() {
  $('#reading-panel .reading')?.replaceWith(Object.assign(document.createElement('div'), { innerHTML: readingHTML() }).firstElementChild);
  pushStage();
}
function refreshProgress() { renderTabs(); renderCatalogue(); $('#evidence').innerHTML = evidenceHTML(); renderSteps(); }

// ── CSV
function csvEscape(v) { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }
function practicalCSV(id) {
  const p = getPractical(id), rec = record(id), q = getQualification(p.qual);
  const lines = [`# Synthetic teaching data from the VTCT Skills Practical Lab — not real client or learner data`, `# Qualification: ${q.title} (${q.code})`, `# Practical: ${p.title}`, ['trial', `${p.parameter.label} (${p.parameter.unit})`, 'reading', 'unit', 'safety status'].map(csvEscape).join(',')];
  for (const r of rec.rows) lines.push([r.trial, r.parameter, r.value, `${r.label} (${r.unit})`, STATUS_LABEL[r.status]].map(csvEscape).join(','));
  return lines.join('\n');
}
function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function qualCSV(qualId) {
  const q = getQualification(qualId), lines = [`# Synthetic teaching data from the VTCT Skills Practical Lab — not real client or learner data`, `# Qualification: ${q.title} (${q.code})`, 'practical,trial,setting,setting unit,reading,reading unit,safety status'];
  for (const p of practicalsFor(qualId)) for (const r of record(p.id).rows) lines.push([p.title, r.trial, r.parameter, p.parameter.unit, r.value, `${r.label} (${r.unit})`, STATUS_LABEL[r.status]].map(csvEscape).join(','));
  return lines.join('\n');
}

// ── Events
document.addEventListener('click', event => {
  if (menuOpen && !event.target.closest('.tab-wrap.has-menu')) setMenu(false);
  const t = event.target.closest('button'); if (!t) return;
  if (t.dataset.tab) {
    const hasMenu = QUALIFICATIONS.filter(q => q.tab === t.dataset.tab).length > 1;
    if (!hasMenu) return selectTab(t.dataset.tab);
    const wasOpen = menuOpen;
    if (state.tab !== t.dataset.tab) selectTab(t.dataset.tab);
    return setMenu(!wasOpen);
  }
  if (t.dataset.qual) return selectQualification(t.dataset.qual);
  if (t.dataset.practical) return selectPractical(t.dataset.practical);
  if (t.dataset.step !== undefined) {
    const { rec } = current(); rec.step = Number(t.dataset.step); rec.visited ||= []; if (!rec.visited.includes(rec.step)) rec.visited.push(rec.step);
    renderSteps(); $('#evidence').innerHTML = evidenceHTML(); renderTabs(); renderCatalogue(); pushStage(); save(); return;
  }
  if (t.id === 'record') {
    const { p, rec, result } = current();
    rec.step = Math.max(rec.step, 2); rec.visited ||= []; if (!rec.visited.includes(rec.step)) rec.visited.push(rec.step);
    rec.trial = (rec.trial || 0) + 1;
    rec.rows.push({ trial: rec.trial, parameter: rec.value, value: result.value, label: result.label, unit: result.unit, status: result.status });
    save(); renderInspector(); renderSteps(); renderTabs(); renderCatalogue(); pushStage(); $('#record')?.focus(); return;
  }
  if (t.id === 'csv') { const { p } = current(); return download(`${p.id}-readings.csv`, practicalCSV(p.id)); }
  if (t.id === 'clear') { if (!confirm('Clear all readings for this practical?')) return; const { rec } = current(); rec.rows = []; rec.trial = 0; save(); renderInspector(); renderTabs(); renderCatalogue(); return; }
  if (t.id === 'export-all') return download(`${state.qual}-all-readings.csv`, qualCSV(state.qual));
  if (t.id === 'reset-qual') {
    const q = getQualification(state.qual); if (!confirm(`Reset all progress for ${q.title}? Other courses are not affected.`)) return;
    store[q.id] = { practicals: {}, lastPractical: null }; save(); selectPractical(practicalsFor(q.id)[0].id); return;
  }
  if (t.dataset.option !== undefined) {
    const { rec } = current(); if (rec.answered !== null && rec.answered !== undefined) return;
    rec.answered = Number(t.dataset.option); save(); $('#question').innerHTML = questionHTML(); refreshProgress(); return;
  }
  if (t.dataset.retry !== undefined) { const { rec } = current(); rec.answered = null; save(); $('#question').innerHTML = questionHTML(); refreshProgress(); }
});
document.addEventListener('input', event => {
  if (event.target.id === 'param') {
    const { p, rec } = current(); rec.value = Number(event.target.value);
    $('#param-out').textContent = `${fmt(rec.value)} ${p.parameter.unit}`; refreshLive(); save();
  } else if (event.target.id === 'notes') { current().rec.notes = event.target.value; save(); }
});
$('#tabs').addEventListener('keydown', event => {
  const menu = event.target.closest('.menu');
  if (menu) {
    const items = [...menu.querySelectorAll('.menu-item')], i = items.indexOf(document.activeElement);
    if (event.key === 'Escape') { event.preventDefault(); setMenu(false, { focus: true }); }
    else if (event.key === 'ArrowDown') { event.preventDefault(); items[(i + 1) % items.length].focus(); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); items[(i + items.length - 1) % items.length].focus(); }
    else if (event.key === 'Home') { event.preventDefault(); items[0].focus(); }
    else if (event.key === 'End') { event.preventDefault(); items.at(-1).focus(); }
    else if (event.key === 'Tab') setMenu(false);
    return;
  }
  const ids = TABS.map(t => t.id), i = ids.indexOf(state.tab);
  if (event.target.id === `tab-${state.tab}` && event.key === 'ArrowDown' && QUALIFICATIONS.filter(q => q.tab === state.tab).length > 1) { event.preventDefault(); setMenu(true, { focus: true }); return; }
  if (event.key === 'Escape' && menuOpen) { setMenu(false, { focus: true }); return; }
  const next = { ArrowRight: (i + 1) % ids.length, ArrowLeft: (i + ids.length - 1) % ids.length, Home: 0, End: ids.length - 1 }[event.key];
  if (next === undefined) return;
  event.preventDefault(); menuOpen = false; selectTab(ids[next]); $(`#tab-${ids[next]}`)?.focus();
});
document.addEventListener('keydown', event => { if (event.key === 'Escape' && menuOpen) setMenu(false, { focus: $('#tabs').contains(document.activeElement) }); });
window.addEventListener('hashchange', () => { const id = location.hash.slice(1); if (id && id !== state.practical && getPractical(id)) selectPractical(id, { pushHash: false }); });
window.addEventListener('beforeunload', () => { clearTimeout(saveTimer); try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch { /* ignore */ } });

// ── Boot
function resolveInitial() {
  const params = new URLSearchParams(location.search);
  const wanted = location.hash.slice(1) || params.get('practical');
  if (wanted && getPractical(wanted)) return wanted;
  const tab = params.get('tab'); if (tab === 'beauty') return practicalsFor('beauty-l2')[0].id;
  const lastQual = store.lastActiveQual && getQualification(store.lastActiveQual);
  if (lastQual) return qualStore(lastQual.id).lastPractical || practicalsFor(lastQual.id)[0].id;
  return practicalsFor('hair-l2')[0].id;
}
stage = createStage($('#stage'));
if (!stage) $('#stage-fallback').hidden = false;
selectPractical(resolveInitial());

window.__lab = { state, stage, select: selectPractical, selectTab, get current() { return current(); }, setValue(v) { const { rec } = current(); rec.value = Number(v); renderInspector(); pushStage(); }, setStep(i) { const { rec } = current(); rec.step = i; renderSteps(); pushStage(); stage?.snap(); } };
