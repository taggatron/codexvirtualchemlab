import { ACTIVE_SPAN_M, MOTOR_VARIABLES, createMotorState, currentMotorResults, settleMotor, setMotorVariable, newMotorSeries, recordMotor, motorCSV } from './motor-effect-model.js?v=20261022-1';

export function createMotorExperience({ state, practicals, getViewport, draw, evaluate }) {
  const root = document.createElement('section');
  root.id = 'motor-experience';
  root.hidden = true;
  root.setAttribute('aria-label', 'Motor effect investigation');
  root.innerHTML = `
    <aside class="motor-panel" aria-label="Investigation controls">
      <div class="motor-eyebrow">MOTOR EFFECT · FORCE SENSOR</div>
      <h2>Investigate one variable</h2>
      <label class="motor-select-label" for="motor-variable">Change in this series</label>
      <select id="motor-variable"><option value="current">Current, I (A)</option><option value="turns">Active length — coil turns</option><option value="field">Magnetic field, B (T)</option></select>
      <div class="motor-sliders">${Object.entries(MOTOR_VARIABLES).map(([key, v]) => `
        <div class="motor-slider-row"><label for="motor-${key}"><span>${v.name} <small>${v.symbol}</small></span><output id="motor-${key}-value" for="motor-${key}"></output></label>
        <input id="motor-${key}" type="range" min="${v.min}" max="${v.max}" step="${v.step}" aria-describedby="motor-fair-test"></div>`).join('')}
      </div>
      <div class="motor-length" id="motor-length"></div>
      <p class="motor-note" id="motor-fair-test"></p>
      <button id="motor-new-series" class="motor-secondary">New series / unlock controls</button>
      <div class="motor-tabs" role="tablist" aria-label="Practical information">
        <button id="motor-tab-method" role="tab" aria-controls="motor-method">Method</button>
        <button id="motor-tab-results" role="tab" aria-controls="motor-results">Results <span id="motor-result-count">0</span></button>
      </div>
      <section id="motor-method" role="tabpanel" aria-labelledby="motor-tab-method">
        <ol class="motor-steps"><li>Choose a variable. Set the other two controls before your first reading.</li><li>Switch on. Wait for the tared force reading to settle, then record it.</li><li>Change only your chosen variable. Collect at least five settings.</li><li>Compare your graph. Does doubling your variable double the force?</li></ol>
        <div class="motor-explanation"><strong>Which length counts?</strong><p>Each turn adds a 5 cm lower wire in the field: L = N × 0.050 m. The upper return wires are outside the field.</p><p>The wire is perpendicular to the field. The calibrated sensor shows force on the conductor: positive is upwards.</p></div>
        <button id="motor-evaluate" class="motor-secondary">Evaluate this investigation ↗</button>
        <p class="motor-note">Ideal uniform-field simulation; motion exaggerated. The sensor is re-zeroed for each coil. Quantitative F = BIL: Higher Tier.</p>
        <a class="motor-source" href="https://www.ocr.org.uk/Images/234596-specification-accredited-gcse-gateway-science-suite-combined-science-a-j250.pdf" target="_blank" rel="noopener noreferrer">OCR Combined Science A · PM3.3i ↗</a>
      </section>
      <section id="motor-results" role="tabpanel" aria-labelledby="motor-tab-results" hidden>
        <div class="motor-results-heading"><strong id="motor-series-title"></strong><button id="motor-clear" class="motor-text-button">Clear series</button></div>
        <p id="motor-controls-summary" class="motor-note"></p>
        <div id="motor-graph" role="img"></div>
        <p id="motor-graph-hint" class="motor-note"></p>
        <div class="motor-table-wrap"><table class="motor-table"><thead><tr><th>I / A</th><th>N</th><th>L / m</th><th>B / T</th><th>F / N</th></tr></thead><tbody></tbody></table></div>
        <label class="motor-select-label" for="motor-saved-series">View recorded series</label><select id="motor-saved-series"></select>
        <button id="motor-export" class="motor-secondary">Download all results (CSV)</button>
        <p class="motor-note">Ideal readings follow F = BIL exactly. Repeating a setting gives the same result; real measurements have uncertainty.</p>
      </section>
    </aside>
    <div class="motor-console">
      <div class="motor-readout"><span>FORCE ON CONDUCTOR</span><strong id="motor-force">0.000 <small>N</small></strong><span id="motor-status" role="status" aria-live="polite"></span></div>
      <div class="motor-actions"><button id="motor-power" class="motor-primary">Switch on</button><button id="motor-record" class="motor-primary">Record reading</button><button id="motor-reverse" class="motor-secondary">Reverse current</button><button id="motor-reset" class="motor-secondary">Reset</button><button id="motor-settings" class="motor-secondary">Controls</button></div>
      <p class="motor-console-note" id="motor-message">Choose a variable, then switch on the low-voltage supply.</p>
    </div>`;
  document.querySelector('main').append(root);
  const el = id => root.querySelector(`#motor-${id}`);
  const panel = root.querySelector('.motor-panel'), consolePanel = root.querySelector('.motor-console');
  let tab = 'method', viewedSeries = null, settingsOpen = false, lastGraph = '', lastOptions = '', wasActive = false, wasSettling = false;
  function message(text) { el('message').textContent = text; }
  function changed() { state.running = state.motor.settling > 0; draw(); }
  for (const key of Object.keys(MOTOR_VARIABLES)) el(key).addEventListener('input', event => {
    if (setMotorVariable(state.motor, key, event.target.value)) {
      message(`Setting ${MOTOR_VARIABLES[key].name.toLowerCase()}. ${state.motor.powered ? 'Wait for the force to settle.' : 'Switch on to measure force.'}`);
      changed();
    }
  });
  el('variable').addEventListener('change', event => {
    newMotorSeries(state.motor, event.target.value); viewedSeries = null;
    message('New investigation. Set the control variables, then collect your first reading.'); changed();
  });
  el('new-series').addEventListener('click', () => {
    newMotorSeries(state.motor); viewedSeries = null;
    message('Controls unlocked. Earlier series remain available in Results.'); changed();
  });
  el('power').addEventListener('click', () => {
    state.motor.powered = !state.motor.powered; settleMotor(state.motor);
    message(state.motor.powered ? state.motor.settling ? 'Supply on. The force sensor is settling.' : 'Supply on. Zero force is a valid reading at zero current or zero field.' : 'Supply off. The force returns to zero.'); changed();
  });
  el('reverse').addEventListener('click', () => {
    if (currentMotorResults(state.motor).length) newMotorSeries(state.motor);
    state.motor.direction *= -1; viewedSeries = null; settleMotor(state.motor);
    message('Current reversed: the magnetic force reverses direction.'); changed();
  });
  el('record').addEventListener('click', () => {
    if (!recordMotor(state.motor)) return;
    viewedSeries = null;
    message(`${state.motor.force.toFixed(3)} N recorded. Change ${MOTOR_VARIABLES[state.motor.variable].name.toLowerCase()} for the next reading.`);
    changed();
  });
  el('reset').addEventListener('click', () => {
    state.motor = createMotorState(); tab = 'method'; viewedSeries = null;
    message('Reset complete. Choose a variable, then switch on.'); changed();
  });
  for (const key of ['method', 'results']) el(`tab-${key}`).addEventListener('click', () => { tab = key; sync(); });
  el('saved-series').addEventListener('change', event => { viewedSeries = Number(event.target.value); sync(); });
  el('clear').addEventListener('click', () => {
    const series = viewedSeries ?? state.motor.series;
    state.motor.results = state.motor.results.filter(row => row.series !== series);
    viewedSeries = null; message('Selected series cleared.'); changed();
  });
  el('export').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([motorCSV(state.motor)], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = 'motor-effect-results.csv'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  el('evaluate').addEventListener('click', evaluate);
  el('settings').addEventListener('click', () => { settingsOpen = !settingsOpen; sync(); });

  function renderGraph() {
    const m = state.motor, series = viewedSeries ?? m.series, rows = m.results.filter(row => row.series === series), variable = rows[0]?.variable || m.variable;
    const key = JSON.stringify([series, variable, rows, m.current, m.turns, m.field, m.direction]);
    if (key === lastGraph) return;
    lastGraph = key;
    const spec = MOTOR_VARIABLES[variable], condition = rows[0] || m;
    el('series-title').textContent = `Series ${series + 1} · ${spec.name}`;
    el('controls-summary').textContent = `Fixed: ${Object.entries(MOTOR_VARIABLES).filter(([k]) => k !== variable).map(([k, v]) => `${v.symbol} = ${condition[k].toFixed(v.decimals)} ${v.unit}`).join(', ')}. ${condition.direction > 0 ? 'Upward' : 'Downward'} force.`;
    const xValue = row => variable === 'turns' ? row.length : row[variable];
    const xMax = variable === 'turns' ? .5 : spec.max;
    const xTitle = variable === 'turns' ? 'Active length L (m)' : `${spec.name} ${spec.symbol} (${spec.unit})`;
    const extent = Math.max(.05, ...rows.map(row => Math.abs(row.force))) * 1.2;
    const negative = condition.direction < 0, yMin = negative ? -extent : 0, yMax = negative ? 0 : extent;
    const px = x => 49 + x / xMax * 225, py = y => 174 - (y - yMin) / (yMax - yMin) * 145;
    const ticks = Array.from({ length: 5 }, (_, i) => {
      const y = yMin + i / 4 * extent;
      return `<line x1="49" y1="${py(y)}" x2="274" y2="${py(y)}" stroke="#dde6e9"/><text x="42" y="${py(y) + 4}" text-anchor="end">${y.toFixed(3)}</text>`;
    }).join('');
    const xTicks = Array.from({ length: 6 }, (_, i) => `<text x="${px(xMax * i / 5)}" y="191" text-anchor="middle">${(xMax * i / 5).toFixed(variable === 'current' ? 0 : 2)}</text>`).join('');
    const sorted = [...rows].sort((a, b) => xValue(a) - xValue(b));
    el('graph').innerHTML = `<svg viewBox="0 0 292 224" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><text x="49" y="14" font-weight="700">Force on conductor (N)</text>${ticks}<path d="M49 29V174H274" fill="none" stroke="#718890"/>${xTicks}<text x="160" y="216" text-anchor="middle">${xTitle}</text>${sorted.length > 1 ? `<polyline points="${sorted.map(row => `${px(xValue(row))},${py(row.force)}`).join(' ')}" fill="none" stroke="#4361b3" stroke-width="2"/>` : ''}${rows.map(row => `<circle cx="${px(xValue(row))}" cy="${py(row.force)}" r="4" fill="#087f75"/>`).join('')}</svg>`;
    el('graph').setAttribute('aria-label', `${xTitle} against force in newtons; ${rows.length} recorded readings. Values are in the table below.`);
    el('graph-hint').textContent = rows.length < 2 ? 'Record two or more settings to start comparing the trend.' : rows.length < 5 ? `${rows.length} settings recorded. Aim for at least five.` : 'Compare the gradient and test direct proportionality using your readings.';
    root.querySelector('.motor-table tbody').innerHTML = rows.map(r => `<tr><td>${r.current.toFixed(1)}</td><td>${r.turns}</td><td>${r.length.toFixed(2)}</td><td>${r.field.toFixed(2)}</td><td>${r.force.toFixed(3)}</td></tr>`).join('');
  }
  function sync() {
    const v = getViewport(), active = state.course !== 'aaq' && practicals[state.selected]?.id === 'motoreffect' && !state.assessmentMode;
    if (wasActive && !active) { state.motor.powered = false; state.motor.force = state.motor.targetForce = state.motor.settling = 0; }
    wasActive = active;
    root.hidden = !active || v.portrait || !!state.evaluationModal || !!state.graphModal || !!state.reactantSafety;
    if (root.hidden) return;
    const m = state.motor, right = Math.max(260, Math.min(330, v.width * .23)), left = state.focusMode ? 0 : 270;
    if (wasSettling && !m.settling && /settling|settle|returns to zero/.test(el('message').textContent)) {
      message(m.powered ? 'Reading stable. Record it, then change your chosen variable.' : 'Supply off. The force sensor has returned to zero.');
    }
    wasSettling = m.settling > 0;
    root.style.width = `${v.width}px`; root.style.height = `${v.height}px`; root.style.transform = `scale(${v.scale})`;
    panel.style.cssText = `right:0;top:${state.focusMode ? 56 : 64}px;width:${right}px;height:${v.height - (state.focusMode ? 184 : 64)}px`;
    panel.hidden = state.focusMode && !settingsOpen;
    consolePanel.style.cssText = `left:${left}px;right:${state.focusMode ? 0 : right}px;bottom:0;height:128px`;
    el('settings').hidden = !state.focusMode;
    const locked = currentMotorResults(m).length > 0;
    el('variable').value = m.variable;
    for (const [key, spec] of Object.entries(MOTOR_VARIABLES)) {
      el(key).value = m[key]; el(key).disabled = locked && key !== m.variable;
      el(`${key}-value`).textContent = `${m[key].toFixed(spec.decimals)} ${key === 'turns' && m[key] === 1 ? 'turn' : spec.unit}`;
      el(key).closest('.motor-slider-row').classList.toggle('motor-control-locked', el(key).disabled);
    }
    el('length').textContent = `Active length: ${m.turns} × 0.050 m = ${(m.turns * ACTIVE_SPAN_M).toFixed(2)} m`;
    el('fair-test').textContent = locked ? 'Control variables are locked for a fair test. Start a new series to change them.' : 'First reading locks the other two variables for a fair test.';
    el('power').textContent = m.powered ? 'Switch off' : 'Switch on';
    el('power').setAttribute('aria-pressed', String(m.powered));
    const duplicate = currentMotorResults(m).some(r => r.current === m.current && r.turns === m.turns && r.field === m.field && r.direction === m.direction);
    el('record').disabled = !m.powered || m.settling > 0 || duplicate;
    el('record').textContent = duplicate ? 'Recorded ✓' : 'Record reading';
    el('force').innerHTML = `${Math.abs(m.force) < .0005 ? '0.000' : m.force.toFixed(3)} <small>N</small>`;
    const status = m.settling ? 'Settling…' : !m.powered ? 'Supply off · zeroed' : Math.abs(m.force) < .0005 ? 'Stable · no force' : `Stable · ${m.force > 0 ? '↑ upwards' : '↓ downwards'}`;
    if (el('status').textContent !== status) el('status').textContent = status;
    el('result-count').textContent = m.results.length;
    for (const key of ['method', 'results']) { el(key).hidden = tab !== key; el(`tab-${key}`).setAttribute('aria-selected', String(tab === key)); }
    const series = [...new Set([...m.results.map(row => row.series), m.series])], optionKey = JSON.stringify([series, m.variable]);
    if (optionKey !== lastOptions) {
      el('saved-series').innerHTML = series.map(s => `<option value="${s}">Series ${s + 1} · ${MOTOR_VARIABLES[m.results.find(row => row.series === s)?.variable || m.variable].name}${s === m.series ? ' (current)' : ''}</option>`).join('');
      lastOptions = optionKey;
    }
    el('saved-series').value = viewedSeries ?? m.series;
    el('export').disabled = !m.results.length;
    el('clear').disabled = !m.results.some(row => row.series === (viewedSeries ?? m.series));
    if (tab === 'results') renderGraph();
  }
  return {
    sync,
    showTab: next => { tab = next; settingsOpen = true; sync(); panel.scrollTop = Math.max(0, el(`tab-${next}`).parentElement.offsetTop - 12); },
    getState: () => ({ tab, viewed_series: viewedSeries ?? state.motor.series, controls_locked: currentMotorResults(state.motor).length > 0 })
  };
}
