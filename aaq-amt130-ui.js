import { AMT_SCENARIOS } from './aaq-amt130-model.js?v=20261027-1';

const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const number = value => Number.isFinite(value) ? value.toFixed(2) : '—';
const colours = { A: '#526fc4', B: '#b26b53' };
export const AMT_INTERPRETATIONS = [
  ['no-clear-difference', 'No clear difference demonstrated'],
  ['a-higher', 'Group A has a higher mean change'],
  ['b-higher', 'Group B has a higher mean change'],
  ['attrition-limits', 'Missing data limit the comparison']
];
export function selectedAMTRecord(state) {
  return state.results[state.amtSelected] || state.results.at(-1) || null;
}
const synthetic = '<div class="amt-synthetic"><span aria-hidden="true">◈</span> INVENTED CLASSROOM DATA · NOT TRIAL RESULTS</div>';
const sources = practical => `<details class="aaq-detail amt-sources"><summary>Clinical-trial sources and scope</summary><p>${escape(practical.historicalDesign)}</p>${practical.sources.map(source => `<a href="${source.url}" target="_blank" rel="noreferrer">${escape(source.title)} ↗</a>`).join('')}<p>The model covers the original U.S. blinded core. Later open-label and external-control comparisons answer different questions.</p></details>`;

export function renderAMTMethod(practical, state) {
  const locked = state.stage > 0 || state.running;
  return `<div class="aaq-panel-heading"><h2>Design a fair comparison</h2><span>${Math.min(state.stage, 4)} / 4</span></div>
    <p class="aaq-panel-intro">A clinical-research investigation. Follow the stages in order, then judge the coded data before revealing treatment labels.</p>

    <div class="aaq-condition amt-condition"><label for="amt-scenario">Teaching dataset</label><select id="amt-scenario" ${locked ? 'disabled' : ''}>${AMT_SCENARIOS.map(s => `<option value="${s.value}" ${s.value === state.parameter ? 'selected' : ''}>${escape(s.label)}</option>`).join('')}</select><p>Changes a fictional dataset, never a clinical dose. Each new trial generates a separate fictional cohort.</p></div>
    <fieldset class="amt-safeguards"><legend>Before allocation</legend>
      <label><input type="checkbox" id="amt-consent" ${state.amtConsent ? 'checked' : ''} ${locked ? 'disabled' : ''}><span>Participants understand random allocation, possible sham surgery, risks and the right to withdraw.</span></label>
      <label><input type="checkbox" id="amt-review" ${state.amtReview ? 'checked' : ''} ${locked ? 'disabled' : ''}><span>Independent ethical review and safety monitoring are in place.</span></label>
      <small>Classroom acknowledgements illustrate safeguards; they are not patient consent.</small>
    </fieldset>
    <ol class="aaq-method-list amt-method-list">${practical.steps.map((step, i) => `<li><div class="aaq-step${state.stage === i ? ' is-active' : ''}${state.stage > i ? ' is-done' : ''}" ${state.stage === i ? 'aria-current="step"' : ''}><span class="aaq-step-number">${state.stage > i ? '✓' : i + 1}</span><span><strong>${escape(step.title)}</strong><small>${escape(step.detail)}</small></span></div></li>`).join('')}</ol>
    <div class="amt-design"><strong>What is being compared?</strong><p>26 fictional records: 16 treated and 10 sham. Treatment pools 6 low-dose and 10 high-dose participants for this teaching comparison; doses cannot be compared here.</p><p>Participants and outcome assessors remain blinded. The procedure team needs to know the assigned procedure.</p></div>
    ${sources(practical)}`;
}

function trajectory(row) {
  const values = row.groups.flatMap(g => g.timeline.map(t => t.mean)).filter(Number.isFinite);
  const low = Math.max(0, Math.floor((Math.min(...values) - 4) / 5) * 5), high = Math.min(100, Math.ceil((Math.max(...values) + 4) / 5) * 5);
  const px = month => 43 + month / 12 * 225, py = score => 164 - (score - low) / (high - low || 1) * 129;
  return `<figure class="amt-chart"><svg viewBox="0 0 288 222" role="img" aria-label="Invented function scores over twelve months for coded groups A and B. Higher scores represent better function. Full values and sample sizes are in the follow-up table.">
    <text x="43" y="17" font-weight="700">Teaching function score / 100</text>
    ${Array.from({ length: 5 }, (_, i) => { const y = low + (high - low) * i / 4; return `<line x1="43" x2="268" y1="${py(y)}" y2="${py(y)}" stroke="#e4e9ec"/><text x="36" y="${py(y) + 4}" text-anchor="end">${y.toFixed(0)}</text>`; }).join('')}
    <path d="M43 35V164H268" stroke="#91a6ae" fill="none"/>
    ${[0, 3, 6, 12].map(month => `<text x="${px(month)}" y="182" text-anchor="middle">${month}</text>`).join('')}
    ${row.groups.map(g => `<polyline points="${g.timeline.filter(t => Number.isFinite(t.mean)).map(t => `${px(t.month)},${py(t.mean)}`).join(' ')}" stroke="${colours[g.code]}" stroke-width="2.5" fill="none"/>${g.timeline.filter(t => Number.isFinite(t.mean)).map(t => `<circle cx="${px(t.month)}" cy="${py(t.mean)}" r="3.5" fill="${colours[g.code]}"><title>Group ${g.code}, month ${t.month}: ${number(t.mean)}, n=${t.n}</title></circle>`).join('')}`).join('')}
    <text x="155" y="202" text-anchor="middle">Follow-up / months</text><text x="43" y="217" font-size="8">Higher = better · invented scale · truncated y-axis</text>
    </svg><figcaption><span style="color:${colours.A}">● Group A</span><span style="color:${colours.B}">● Group B</span></figcaption></figure>`;
}
function changes(row) {
  const values = row.participants.map(p => p.change12).filter(Number.isFinite);
  const low = Math.floor(Math.min(-1, ...values, ...row.groups.map(g => g.ciLow)) / 2) * 2 - 1;
  const high = Math.ceil(Math.max(1, ...values, ...row.groups.map(g => g.ciHigh)) / 2) * 2 + 1;
  const py = y => 156 - (y - low) / (high - low) * 127;
  return `<figure class="amt-chart"><svg viewBox="0 0 288 203" role="img" aria-label="Individual observed changes at twelve months; large diamonds show group means and bars show approximate 95 percent confidence intervals. Missing outcomes are excluded, never zero.">
    <text x="43" y="15" font-weight="700">Change from each person’s baseline</text>
    ${Array.from({ length: 5 }, (_, i) => { const y = low + i * (high - low) / 4; return `<line x1="43" x2="271" y1="${py(y)}" y2="${py(y)}" stroke="#e4e9ec"/><text x="35" y="${py(y) + 4}" text-anchor="end">${y.toFixed(1)}</text>`; }).join('')}
    <line x1="43" x2="271" y1="${py(0)}" y2="${py(0)}" stroke="#7e9299" stroke-dasharray="3 3"/>
    ${row.groups.map((g, index) => { const x = 100 + index * 116; return `${row.participants.filter(p => p.armCode === g.code && p.change12 !== null).map((p, i) => `<circle cx="${x + (i % 5 - 2) * 5}" cy="${py(p.change12)}" r="2.6" fill="${colours[g.code]}" opacity=".5"><title>${p.id}: ${number(p.change12)} points</title></circle>`).join('')}<path d="M${x} ${py(g.ciLow)}V${py(g.ciHigh)}M${x - 6} ${py(g.ciLow)}H${x + 6}M${x - 6} ${py(g.ciHigh)}H${x + 6}" stroke="${colours[g.code]}" stroke-width="2"/><path d="M${x - 5} ${py(g.meanChange)}l5 -5 5 5 -5 5Z" fill="${colours[g.code]}" stroke="white"/><text x="${x}" y="177" text-anchor="middle">Group ${g.code} · n=${g.observed}</text>`; }).join('')}
    <text x="43" y="197" font-size="8">Dots: participants · diamond: mean · bar: 95% CI</text>
    </svg></figure>`;
}
export function renderAMTResults(practical, state) {
  const row = selectedAMTRecord(state);
  if (!row) return `<div class="aaq-panel-heading"><h2>Clinical-trial notebook</h2><span>0 saved</span></div>${synthetic}<div class="aaq-empty"><span>◈</span><strong>Follow the trial first</strong><p>Complete consent, allocation, the procedure comparison and blinded follow-up. Record the dataset to inspect the evidence.</p></div>${sources(practical)}`;
  const currentIndex = state.results.indexOf(row), missing = row.groups.reduce((n, g) => n + g.missing, 0);
  const interpretation = AMT_INTERPRETATIONS.find(([value]) => value === row.analysisChoice)?.[1];
  return `<div class="aaq-panel-heading"><h2>Clinical-trial notebook</h2><span>${state.results.length} saved</span></div>${synthetic}
    <label class="amt-label" for="amt-record">Inspect a recorded dataset</label><select id="amt-record">${state.results.map((r, i) => `<option value="${i}" ${i === currentIndex ? 'selected' : ''}>Trial ${r.trial} · ${escape(r.scenarioLabel)}</option>`).join('')}</select>
    <div class="amt-blind-status">${row.unblinded ? 'ALLOCATION REVEALED' : 'CODED ANALYSIS · LABELS CONCEALED'}</div>
    <div class="amt-group-cards">${row.groups.map(g => `<div style="--group-colour:${colours[g.code]}"><strong>Group ${g.code}</strong>${row.unblinded ? `<b>${escape(row.allocationKey[g.code])}</b>` : '<b>Identity concealed</b>'}<span>${g.randomized} allocated</span><span>${g.observed} observed at month 12</span><span>${g.missing} missing</span></div>`).join('')}</div>
    <h3 class="amt-section-title">1 · Safety and tolerability</h3>
    <p class="amt-copy">The real early-phase trial prioritised safety. These invented counts show participants with at least one adverse event; occurrence does not establish causation.</p>
    <div class="amt-safety-counts">${row.groups.map(g => `<span><strong>${g.safetyEvents}/${g.safetyDenominator}</strong> Group ${g.code}</span>`).join('')}</div>
    <h3 class="amt-section-title">2 · Exploratory function outcome</h3>
    <p class="amt-copy">An invented 0–100 score, not cUHDRS or a validated clinical scale. Compare within-person changes as well as group averages.</p>
    ${trajectory(row)}${changes(row)}
    ${missing ? `<div class="amt-missing"><strong>${missing} of 26 month-12 outcomes are missing.</strong><p>These plots use observed cases. Loss of participants with worse outcomes can make a group mean look better. This is not a full intention-to-treat outcome analysis.</p></div>` : '<p class="amt-copy">All 26 fictional participants have month-12 observations. A small sample still leaves uncertainty.</p>'}
    <div class="amt-difference"><span>Mean change · A minus B</span><strong>${number(row.difference.estimate)} <small>points</small></strong><p>Approx. 95% CI: ${number(row.difference.ciLow)} to ${number(row.difference.ciHigh)}</p></div>
    <p class="amt-copy">A confidence interval describes sampling uncertainty under the model assumptions. It does not remove bias, resolve missing data or establish safety.</p>
    <details class="aaq-detail"><summary>Group means, changes and sample sizes</summary><div class="aaq-table-scroll"><table><caption>Invented group means · observed participants at each visit</caption><thead><tr><th>Group</th><th>Month</th><th>n</th><th>Mean / 100</th></tr></thead><tbody>${row.groups.flatMap(g => g.timeline.map(t => `<tr><td>${g.code}</td><td>${t.month}</td><td>${t.n}</td><td>${number(t.mean)}</td></tr>`)).join('')}</tbody></table><table><caption>Month-12 within-person changes · approximate 95% CI</caption><thead><tr><th>Group</th><th>Mean change</th><th>95% CI</th></tr></thead><tbody>${row.groups.map(g => `<tr><td>${g.code}</td><td>${number(g.meanChange)}</td><td>${number(g.ciLow)} to ${number(g.ciHigh)}</td></tr>`).join('')}</tbody></table></div></details>
    <div class="amt-unblind"><h3>3 · Judge before revealing labels</h3>${row.unblinded ? `<p>Your initial judgement: <strong>${escape(interpretation)}</strong>.</p><p>${escape(row.explanation)}</p><p>This classroom result says nothing about whether AMT-130 works in real patients.</p>` : `<label class="amt-label" for="amt-conclusion">What does this dataset suggest?</label><select id="amt-conclusion"><option value="">Choose an interpretation…</option>${AMT_INTERPRETATIONS.map(([value, label]) => `<option value="${value}" ${row.analysisChoice === value ? 'selected' : ''}>${label}</option>`).join('')}</select><button id="amt-unblind" class="aaq-button aaq-primary" ${!row.analysisChoice ? 'disabled' : ''}>LOCK JUDGEMENT & REVEAL LABELS</button><p>Coding illustrates blinding. Known unequal group sizes can reveal identity here, so this is not a genuinely blinded learner analysis. The procedure diagram does not label the data codes.</p>`}</div>
    <button id="aaq-export" class="aaq-button aaq-export">↓ DOWNLOAD ${row.unblinded ? 'REVEALED' : 'CODED'} DATA (.CSV)</button>
    <details class="aaq-detail"><summary>Analysis assumptions and limitations</summary><p>Complete-case change scores are compared between independent groups. Confidence intervals are approximate Student-t intervals; this is a simplified teaching analysis, not the clinical trial’s prespecified statistical plan.</p><p>Random allocation reduces systematic confounding but does not guarantee balanced small groups. Sham procedures address some expectation effects, not every surgical or treatment risk. Later crossover and external-control comparisons cannot be read as a continuing randomised sham comparison.</p><p>${escape(practical.simLimit)}</p></details>${sources(practical)}`;
}

export function renderAMTExtension(practical) {
  return `<div class="amt-design"><strong>Separate three kinds of evidence</strong><ul><li><b>Safety:</b> adverse events, their severity, timing and relatedness.</li><li><b>Biomarkers:</b> biological measures of target engagement or injury; they do not automatically prove clinical benefit.</li><li><b>Clinical function:</b> how participants function over time, assessed with appropriate validated outcomes in a real trial.</li></ul></div>
    <details class="aaq-detail" open><summary>Explain the gene-silencing mechanism</summary><p>AAV5 carries genetic instructions encoding a microRNA. Inside transduced cells, the expressed microRNA acts through RNA-silencing machinery on HTT messenger RNA, reducing production of both mutant and normal huntingtin. It does not repair the inherited DNA mutation.</p></details>
    <details class="aaq-detail"><summary>Sham control: scientific value and ethical cost</summary><p>Sham surgery can reduce expectation and assessment bias, but it exposes participants to risks without administering the experimental therapy. Consent must make this clear. Independent review, monitoring and withdrawal rights remain essential; withdrawal cannot remove gene therapy already administered.</p></details>${sources(practical)}`;
}
