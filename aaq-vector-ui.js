import { VECTOR_BATCHES, calculateVectorResult } from './aaq-vector-model.js?v=20261031-1';

const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const options = (items, value) => items.map(([id, label]) => `<option value="${id}" ${id === value ? 'selected' : ''}>${escape(label)}</option>`).join('');
const disclosure = '<div class="vector-disclosure">CONCEPTUAL MODEL · FICTIONAL QUALITY EVIDENCE</div>';
const decisions = [['continue', 'Continue the teaching model'], ['hold', 'Hold and investigate']];
export const vectorDesignValid = state => state.vectorCargo === 'dna' && state.vectorCapsid === 'aav5';
export const vectorDecisionValid = state => state.vectorDecision === (state.parameter === 0 ? 'continue' : 'hold');
export const selectedVectorRecord = state => state.results[state.vectorSelected] || state.results.at(-1) || null;

function sources(practical) {
  return `<details class="aaq-detail vector-sources"><summary>Scientific sources and model scope</summary><p>AMT-130 uses adeno-associated virus serotype 5 (AAV5), a different virus from adenovirus. This activity illustrates genetic engineering and gene expression. It is not a manufacturing recipe or an OCR prescribed practical.</p>${(practical.sources || []).map(s => `<a href="${s.url}" target="_blank" rel="noreferrer">${escape(s.title)} ↗</a>`).join('')}<p>${escape(practical.simLimit)}</p></details>`;
}

function evidence(row) {
  return `<div class="vector-checks">${row.checks.map(check => `<article class="vector-check ${check.status === 'pass' ? 'is-pass' : 'is-hold'}"><div><span aria-hidden="true">${check.status === 'pass' ? '✓' : '!'}</span><h3>${escape(check.label)}</h3></div><p>${escape(check.observation)}</p><small>${escape(check.reason)}</small></article>`).join('')}</div>`;
}

function design(state) {
  const locked = state.stage > 0 || state.running;
  if (locked) return '<div class="vector-assembled"><span>ASSEMBLED DESIGN</span><strong>AAV5 capsid + DNA encoding microRNA</strong><small>Packaging functions stay separate from the therapeutic payload.</small></div>';
  return `<fieldset class="vector-design"><legend>Choose the vector components</legend>
    <label for="vector-cargo">1. What goes inside the capsid?</label>
    <select id="vector-cargo"><option value="">Choose the payload…</option>${options([['dna', 'DNA encoding an artificial microRNA'], ['mirna', 'Free microRNA molecules'], ['editing', 'A DNA-editing enzyme to repair HTT']], state.vectorCargo)}</select>
    <label for="vector-capsid">2. Which delivery capsid?</label>
    <select id="vector-capsid"><option value="">Choose the vector…</option>${options([['aav5', 'Adeno-associated virus 5 (AAV5)'], ['adenovirus', 'Adenovirus']], state.vectorCapsid)}</select>
    <button id="vector-check-design" class="aaq-button" ${!state.vectorCargo || !state.vectorCapsid ? 'disabled' : ''}>CHECK MY DESIGN</button>
    ${state.vectorDesignFeedback ? `<p class="aaq-feedback ${state.vectorDesignChecked ? 'correct' : 'retry'}" role="status">${escape(state.vectorDesignFeedback)}</p>` : '<p>Choose both components, check your design, then start the animation below the bench.</p>'}
  </fieldset>`;
}

export function renderVectorMethod(practical, state) {
  const locked = state.stage > 0 || state.running;
  const active = practical.steps[Math.min(state.stage, practical.steps.length - 1)];
  const quality = state.stage >= 4 ? calculateVectorResult(state.parameter, state.trialIndex) : null;
  return `<div class="aaq-panel-heading"><h2>Creating AMT-130</h2><span>${Math.min(state.stage, practical.steps.length)} / ${practical.steps.length}</span></div>
    <p class="aaq-panel-intro">Build the delivery system, follow packaging, then judge evidence about a fictional batch.</p>
    ${disclosure}
    <div class="vector-condition"><label for="vector-batch">Teaching batch</label><select id="vector-batch" ${locked ? 'disabled' : ''}>${VECTOR_BATCHES.map(b => `<option value="${b.id}" ${state.parameter === b.id ? 'selected' : ''}>${escape(b.label)}</option>`).join('')}</select></div>
    ${design(state)}
    <div class="vector-active-stage"><span>${state.completed ? 'WORKFLOW COMPLETE' : `STAGE ${state.stage + 1} · ${state.running ? 'ANIMATING' : 'READY'}`}</span><h3>${escape(active.title)}</h3><p>${escape(active.detail)}</p></div>
    ${quality ? `${evidence(quality)}<fieldset class="vector-decision"><legend>Interpret the quality evidence</legend><label for="vector-decision">What should happen to this teaching batch?</label><select id="vector-decision" ${state.stage > 4 || state.running ? 'disabled' : ''}><option value="">Choose your judgement…</option>${options(decisions, state.vectorDecision)}</select><button id="vector-check-decision" class="aaq-button" ${!state.vectorDecision || state.stage > 4 || state.running ? 'disabled' : ''}>CHECK MY JUDGEMENT</button>${state.vectorDecisionFeedback ? `<p role="status" class="aaq-feedback ${state.vectorDecisionChecked ? 'correct' : 'retry'}">${escape(state.vectorDecisionFeedback)}</p>` : '<p>Use all four observations. A correct judgement unlocks the reference nerve-cell animation.</p>'}<small>Passing these fictional checks does not authorise clinical use.</small></fieldset>` : ''}
    <details class="aaq-detail vector-workflow" ${state.stage === 0 ? '' : 'open'}><summary>The complete workflow</summary><p>Use the action button below the bench to perform each stage. These cards describe the sequence.</p><ol class="aaq-method-list">${practical.steps.map((step, i) => `<li><div class="aaq-step${state.stage === i ? ' is-active' : ''}${state.stage > i ? ' is-done' : ''}" ${state.stage === i ? 'aria-current="step"' : ''}><span class="aaq-step-number">${state.stage > i ? '✓' : i + 1}</span><span><strong>${escape(step.title)}</strong><small>${escape(step.detail)}</small></span></div></li>`).join('')}</ol></details>
    <details class="aaq-detail"><summary>What do the DNA regions represent?</summary><p>The control region enables expression of the microRNA instructions. ITRs are inverted terminal repeats: flanking AAV DNA elements retained for vector-genome production and packaging. The blocks represent functions, not actual DNA sequences. Capsids and other production functions are supplied separately in producer cells.</p></details>
    ${sources(practical)}`;
}

export function renderVectorResults(practical, state) {
  const row = selectedVectorRecord(state);
  if (!row) return `<div class="aaq-panel-heading"><h2>Vector notebook</h2><span>0 saved</span></div>${disclosure}<div class="aaq-empty"><span>⬡</span><strong>Build and inspect your vector</strong><p>Complete the workflow and record your evidence to compare teaching batches.</p></div>${sources(practical)}`;
  return `<div class="aaq-panel-heading"><h2>Vector notebook</h2><span>${state.results.length} saved</span></div>${disclosure}
    <label class="vector-label" for="vector-record">Inspect a recorded batch</label><select id="vector-record">${state.results.map((r, i) => `<option value="${i}" ${r === row ? 'selected' : ''}>Batch ${r.trial} · ${escape(r.batchLabel)}</option>`).join('')}</select>
    <div class="vector-outcome ${row.disposition === 'hold' ? 'is-hold' : ''}"><span>CLASSROOM JUDGEMENT</span><strong>${row.disposition === 'hold' ? 'Hold and investigate' : 'Continue the teaching model'}</strong><p>${escape(row.explanation)}</p></div>
    ${evidence(row)}
    <div class="vector-assembled"><span>YOUR VERIFIED DESIGN</span><strong>AAV5 + DNA encoding microRNA</strong><small>Expression → microRNA → RNA-silencing machinery → reduced HTT protein production.</small></div>
    <p class="vector-copy">The reference animation explains the intended mechanism. It does not show that this batch treats Huntington’s disease. Both normal and mutant huntingtin can be lowered; the inherited DNA mutation is not repaired.</p>
    <button id="aaq-export" class="aaq-button aaq-export">↓ DOWNLOAD ALL BATCH EVIDENCE (.CSV)</button>
    <button data-practical="aaq-amt130" class="aaq-button vector-companion">EXPLORE THE CLINICAL TRIAL →</button>
    ${sources(practical)}`;
}

export function renderVectorExtension(practical) {
  return `<details class="aaq-detail" open><summary>From DNA to reduced protein production</summary><p>The capsid delivers DNA instructions. Transcription and cellular processing generate the artificial microRNA, which guides RNA-silencing machinery to HTT messenger RNA. Less huntingtin protein is produced; the CAG expansion in the patient’s DNA is not corrected.</p></details><details class="aaq-detail"><summary>Why separate payload and packaging functions?</summary><p>The therapeutic vector genome lacks the viral genes required to make new AAV particles by itself. Producer cells provide manufacturing functions separately. The cartoon does not show the detailed production system.</p></details><details class="aaq-detail"><summary>Quality evidence and clinical evidence</summary><p>Identity, purity, packaged DNA and biological activity address different questions. Four illustrative observations cannot establish safety, efficacy or authorise real batch release. A separate clinical trial is needed to evaluate treatment in people.</p></details><button data-practical="aaq-amt130" class="aaq-button vector-companion">OPEN AMT-130 CLINICAL TRIAL →</button>${sources(practical)}`;
}
