import assert from 'node:assert/strict';
import fs from 'node:fs';
import { AAQ_PRACTICALS } from './aaq-catalog.js';
import { calculateAAQResult } from './aaq-models.js';
import { meselsonTransferTimeline } from './aaq-meselson-scene.js';

// node --experimental-loader ./qa_playwright_loader.mjs qa_meselson.mjs
// node qa_meselson.mjs --models-only
const id = 'aaq-meselson-stahl';
const practical = AAQ_PRACTICALS.find(item => item.id === id);
const out = 'output/playwright/meselson';
fs.mkdirSync(out, { recursive: true });
const report = { checks: [], generations: [], animationStates: [], screenshots: [], errors: [] };
let browser, page;
const close = (actual, expected, label) => assert.ok(Math.abs(actual - expected) < 1e-9, `${label}: expected ${expected}, got ${actual}`);

function assertBands(actual, expected, label) {
  assert.ok(Array.isArray(actual), `${label} gives a band array`);
  assert.equal(actual.length, expected.length, `${label} gives the correct number of distinct bands`);
  const sorted = [...actual].sort((a, b) => a.density - b.density);
  expected.forEach(([density, fraction], index) => {
    close(sorted[index].density, density, `${label} band ${index + 1} position`);
    close(sorted[index].fraction, fraction, `${label} band ${index + 1} proportion`);
    assert.equal(typeof sorted[index].type, 'string', `${label} identifies each band`);
  });
  close(actual.reduce((sum, band) => sum + band.fraction, 0), 1, `${label} conserves DNA fractions`);
}

function checkModels() {
  assert.ok(practical, 'Meselson–Stahl is available in the AAQ catalogue');
  assert.equal(practical.group, 'genetics');
  assert.equal(practical.steps.length, 4);
  assert.equal(practical.parameter.min, 0);
  assert.equal(practical.parameter.max, 4);
  assert.equal(practical.parameter.step, 1);
  const expected = [[1, 0, 0], [0, 1, 0], [0, .5, .5], [0, .25, .75], [0, .125, .875]];
  expected.forEach(([heavy, hybrid, light], generation) => {
    const result = calculateAAQResult(practical, generation);
    close(result.heavyFraction, heavy, `Generation ${generation} heavy fraction`);
    close(result.hybridFraction, hybrid, `Generation ${generation} hybrid fraction`);
    close(result.lightFraction, light, `Generation ${generation} light fraction`);
    close(result.value, hybrid * 100, `Generation ${generation} hybrid percentage reading`);
    close(result.heavyFraction + result.hybridFraction + result.lightFraction, 1, `Generation ${generation} fractions sum to one`);
    const semi = [[0, light], [.5, hybrid], [1, heavy]].filter(([, fraction]) => fraction > 0);
    const conserved = 2 ** -generation;
    const conservative = [[0, 1 - conserved], [1, conserved]].filter(([, fraction]) => fraction > 0);
    assertBands(result.predictions.semiconservative, semi, `Generation ${generation} semiconservative`);
    assertBands(result.predictions.conservative, conservative, `Generation ${generation} conservative`);
    assertBands(result.predictions.dispersive, [[conserved, 1]], `Generation ${generation} dispersive`);
    report.generations.push({ generation, heavy, hybrid, light, predictions: result.predictions });
  });
  report.checks.push('Generations 0–4 conserve DNA fractions and give correct band positions and proportions for all three replication models.');
}

function checkTransferTimeline() {
  const initial = meselsonTransferTimeline(0), loading = meselsonTransferTimeline(.07);
  close(initial.lidOpen, 1, 'Rotor is open for loading');
  close(initial.sampleLoad, 0, 'Sample starts outside the rotor');
  close(initial.balanceLoad, 0, 'Balance starts outside the rotor');
  assert.ok(loading.sampleLoad > 0 && loading.sampleLoad < 1, 'Sample loading has an intermediate position');
  close(loading.balanceLoad, 0, 'The matching balance waits for its loading turn');
  const spinning = meselsonTransferTimeline(.45);
  assert.equal(spinning.spinning, true, 'The rotor turns during the spin interval');
  close(spinning.lidOpen, 0, 'The lid is fully closed before spinning');
  close(spinning.sampleLoad, 1, 'Sample is seated before spinning');
  close(spinning.balanceLoad, 1, 'Balance is seated before spinning');
  const unloading = meselsonTransferTimeline(.72), pouring = meselsonTransferTimeline(.87), finished = meselsonTransferTimeline(1);
  assert.equal(unloading.spinning, false, 'Rotor stops before unloading');
  close(unloading.lidOpen, 1, 'Lid opens before unloading');
  assert.ok(unloading.unload > 0 && unloading.unload < 1, 'Unloading has an intermediate position');
  assert.ok(pouring.pour > 0 && pouring.pour < 1, 'Pouring has an intermediate state');
  close(pouring.capOff, 1, 'Sample cap is removed while pouring');
  close(pouring.receiverOpen, 1, 'Receiver cap is removed while pouring');
  close(pouring.reveal, 0, 'The enlarged band diagram is withheld until the transfer finishes');
  close(finished.capOff, 0, 'Sample is recapped at the end');
  close(finished.receiverOpen, 0, 'Receiver is recapped at the end');
  close(finished.returning, 1, 'Sample completes its return movement');
  close(finished.reveal, 1, 'The finished transfer reveals the band diagram');
  close(meselsonTransferTimeline(.60).spinAngle, finished.spinAngle, 'Stopped rotor keeps its final angle instead of jumping back');
  close(finished.spinAngle, 24 * Math.PI, 'Rotor completes its controlled rotations');
  let previousAngle = -1;
  for (let index = 0; index <= 200; index++) {
    const frame = meselsonTransferTimeline(index / 200);
    assert.ok(Number.isFinite(frame.spinAngle) && frame.spinAngle >= previousAngle, 'Rotor movement stays finite and continuous in direction');
    previousAngle = frame.spinAngle;
    if (frame.spinning) {
      close(frame.lidOpen, 0, 'No exposed spinning rotor');
      close(frame.sampleLoad, 1, 'No spin before sample loading');
      close(frame.balanceLoad, 1, 'No spin before balance loading');
      close(frame.capOff, 0, 'No spin with the sample uncapped');
      close(frame.receiverOpen, 0, 'Receiver remains closed during the spin');
    }
    if (frame.pour > 0 && frame.pour < 1) {
      assert.equal(frame.spinning, false, 'No pouring while the rotor turns');
      close(frame.capOff, 1, 'Every pouring frame has an open sample');
      close(frame.receiverOpen, 1, 'Every pouring frame has an open receiver');
    }
  }
  report.checks.push('Transfer timing enforces balanced loading, a closed-lid spin, a stopped rotor before unloading, uncapped pouring and a final schematic reveal.');
}

const state = () => page.evaluate(() => window.__aaq.getState());
const screenshot = async name => {
  const path = `${out}/${name}.png`;
  await page.screenshot({ path, fullPage: true });
  report.screenshots.push(path);
};
async function setGeneration(value) {
  const parameter = page.locator('#aaq-parameter');
  assert.equal(await parameter.isEnabled(), true, 'Generation can be chosen before the trial');
  await parameter.evaluate((element, next) => {
    element.value = String(next);
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
  assert.equal((await state()).parameter, value);
}

const xyz = value => Array.isArray(value) ? value : [value?.x, value?.y, value?.z];
function distance(a, b) { const aa = xyz(a), bb = xyz(b); return Math.hypot(...aa.map((value, index) => value - bb[index])); }
async function animationSnapshot(label) {
  const current = await state(), animation = current.animation;
  assert.ok(animation, 'The instrument exposes its rendered animation state');
  assert.equal(typeof animation.phase, 'string');
  for (const name of ['samplePosition', 'balancePosition']) assert.ok(xyz(animation[name]).every(Number.isFinite), `${name} has finite world coordinates`);
  report.animationStates.push({ label, stage: current.stage, progress: current.progress, ...animation });
  return animation;
}

async function inspectTransferAnimation() {
  const initial = await animationSnapshot('before-loading');
  await page.evaluate(() => window.advanceTime(1000));
  const loading = await animationSnapshot('loading-1s');
  assert.ok(distance(loading.samplePosition, initial.samplePosition) > .01, 'The sample vial visibly moves towards the rotor');
  assert.equal(loading.spinning, false);
  assert.ok(loading.lidOpen > .95, 'The lid is open during loading');
  assert.equal(loading.streamVisible, false);
  await screenshot('animation-loading-vials');

  await page.evaluate(() => window.advanceTime(6000));
  const spinning = await animationSnapshot('spinning-7s');
  assert.equal(spinning.spinning, true);
  assert.ok(spinning.lidOpen < .01, 'The rendered lid is shut while spinning');
  assert.ok(Number(spinning.sampleCapOpen) < .01 && Number(spinning.receiverCapOpen) < .01);
  assert.ok(distance(spinning.samplePosition, spinning.balancePosition) > .1, 'The two loads occupy distinct rotor positions');
  assert.equal(spinning.streamVisible, false);
  await screenshot('animation-closed-centrifuge');

  await page.evaluate(() => window.advanceTime(4500));
  const unloading = await animationSnapshot('unloading-11.5s');
  assert.equal(unloading.spinning, false);
  assert.ok(unloading.lidOpen > .99, 'The stopped instrument opens before withdrawing the sample');
  assert.ok(distance(unloading.samplePosition, spinning.samplePosition) > .1, 'The sample leaves the rotor');
  assert.equal(unloading.streamVisible, false);
  await screenshot('animation-withdraw-sample');

  await page.evaluate(() => window.advanceTime(2500));
  const pouring = await animationSnapshot('pouring-14s');
  assert.equal(pouring.spinning, false);
  assert.equal(pouring.streamVisible, true, 'A continuous stream connects the sample to the enlarged receiver');
  assert.ok(Number(pouring.sampleCapOpen) > .99 && Number(pouring.receiverCapOpen) > .99, 'Both openings are uncapped while pouring');
  assert.ok(Math.abs(pouring.sampleTilt) > .2, 'The source vial tilts to pour');
  assert.ok(xyz(pouring.streamStart).every(Number.isFinite) && xyz(pouring.streamEnd).every(Number.isFinite), 'Stream endpoints have finite world coordinates');
  assert.ok(xyz(pouring.streamStart)[1] > xyz(pouring.streamEnd)[1], 'The stream falls from source to receiver');
  assert.ok(pouring.receiverFill > initial.receiverFill, 'The receiver fills as the sample pours');
  await screenshot('animation-pour-into-enlarged-result');
  report.checks.push('Rendered vials load, spin under a closed lid, withdraw after stopping and pour through open mouths into the enlarged result vessel.');
}

async function runTrial(generation) {
  await page.locator('[data-panel="method"]').click();
  await setGeneration(generation);
  const before = await state();
  for (let stage = 0; stage < 4; stage++) {
    assert.equal((await state()).stage, stage, `Generation ${generation} stage ${stage + 1} is ready`);
    assert.equal(await page.locator('#aaq-primary').isEnabled(), true);
    await page.locator('#aaq-primary').click();
    if (generation === 2 && stage === 1) {
      await page.evaluate(() => window.advanceTime(900));
      assert.equal((await state()).running, true, 'DNA replication has an intermediate animated state');
      await screenshot('animation-template-copying');
    }
    if (generation === 2 && stage === 2) {
      await inspectTransferAnimation();
    }
    await page.evaluate(() => window.advanceTime(20000));
    assert.equal((await state()).running, false);
    if (stage === 2) {
      const final = await animationSnapshot(`generation-${generation}-transfer-complete`);
      assert.equal(final.spinning, false);
      assert.equal(final.streamVisible, false, 'No stream remains after transfer');
      assert.ok(Number(final.sampleCapOpen) < .01 && Number(final.receiverCapOpen) < .01, 'The source and display vessel are resealed');
      await screenshot(`animation-generation-${generation}-transfer-complete`);
    }
  }
  const finished = await state();
  assert.equal(finished.completed, true);
  assert.equal(finished.results.length, before.results.length + 1, 'Each trial records exactly one result');
  const expected = calculateAAQResult(practical, generation);
  for (const key of ['value', 'heavyFraction', 'hybridFraction', 'lightFraction']) close(finished.result[key], expected[key], `Recorded ${key}`);
  return finished;
}

// CSV values may contain commas in quoted descriptive fields.
function parseCSV(text) {
  const rows = []; let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const character = text[i];
    if (character === '"') {
      if (quoted && text[i + 1] === '"') { field += '"'; i++; }
      else quoted = !quoted;
    } else if (character === ',' && !quoted) { row.push(field); field = ''; }
    else if (character === '\n' && !quoted) { row.push(field.replace(/\r$/, '')); rows.push(row); row = []; field = ''; }
    else field += character;
  }
  if (field || row.length) { row.push(field.replace(/\r$/, '')); rows.push(row); }
  return rows.filter(values => values.some(Boolean));
}

async function checkBrowser() {
  const { chromium } = await import('playwright');
  browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, acceptDownloads: true });
  page.on('console', message => { if (message.type() === 'error') report.errors.push(`console: ${message.text()}`); });
  page.on('pageerror', error => report.errors.push(`page: ${error.message}`));
  await page.goto(`http://127.0.0.1:4173/?course=aaq&practical=${id}&qa=${Date.now()}`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__aaq?.getState().renderer === 'Three.js');
  await page.evaluate(() => { window.__manualSimulationTime = true; });
  assert.equal(await page.locator('#course-select').inputValue(), 'aaq');
  assert.equal((await state()).selected, id, 'Deep link opens the requested DNA practical');
  assert.equal(await page.locator(`.aaq-practical[data-practical="${id}"]`).getAttribute('aria-current'), 'true');
  await screenshot('01-prepared-bench');
  await runTrial(1);
  await screenshot('02-generation-one');
  await page.locator('#aaq-repeat').click();
  assert.equal((await state()).results.length, 1, 'New trial preserves existing observations');
  await runTrial(2);
  await page.locator('[data-panel="results"]').click();
  assert.equal(await page.locator('.aaq-dna-prediction').count(), 3, 'Results compare all three replication hypotheses');
  assert.match(await page.locator('#aaq-panel').innerText(), /generation\s+2/i);
  const headers = await page.locator('#aaq-panel table th').allTextContents();
  for (const fraction of ['heavy', 'hybrid', 'light']) assert.ok(headers.some(header => header.toLowerCase().includes(fraction)), `Results table includes ${fraction} DNA`);
  await screenshot('03-generation-two-results');

  const latest = await state();
  await page.locator('[data-dna-generation="1"]').click();
  assert.match(await page.locator('#aaq-panel').innerText(), /generation\s+1/i, 'Saved generation can be inspected');
  assert.equal(await page.locator('.aaq-dna-prediction').count(), 3);
  assert.deepEqual((await state()).results, latest.results, 'Inspecting a saved generation does not alter the notebook');
  assert.deepEqual((await state()).result, latest.result, 'Inspecting a saved generation preserves the latest measured sample');
  await page.locator('[data-dna-generation="2"]').click();
  report.checks.push('Two complete trials give the expected one- and two-band outcomes; saved generations can be inspected without overwriting measurements.');

  const downloadEvent = page.waitForEvent('download');
  await page.locator('#aaq-export').click();
  const download = await downloadEvent, csvPath = `${out}/${download.suggestedFilename()}`;
  await download.saveAs(csvPath);
  const csv = fs.readFileSync(csvPath, 'utf8'), rows = parseCSV(csv);
  const headerIndex = rows.findIndex(row => row.includes('Heavy DNA (%)'));
  assert.ok(headerIndex >= 0, 'CSV exports explicit heavy-DNA percentage');
  const csvHeaders = rows[headerIndex], columns = ['Heavy DNA (%)', 'Hybrid DNA (%)', 'Light DNA (%)'].map(label => csvHeaders.indexOf(label));
  assert.ok(columns.every(column => column >= 0), 'CSV includes all three DNA fractions');
  const values = rows.slice(headerIndex + 1).filter(row => row.length === csvHeaders.length);
  assert.equal(values.length, 2);
  [[0, 100, 0], [0, 50, 50]].forEach((expected, index) => expected.forEach((value, fraction) => close(Number(values[index][columns[fraction]]), value, `CSV trial ${index + 1} fraction ${fraction + 1}`)));
  assert.match(csv, /simulat|synthetic|teaching/i, 'Export identifies the origin of its data');
  report.checks.push('CSV preserves heavy, hybrid and light DNA percentages for both trials and identifies the teaching data.');

  await page.locator('[data-panel="evaluate"]').click();
  await page.locator(`[data-answer="${(practical.question.answer + 1) % practical.question.options.length}"]`).click();
  assert.equal(await page.locator('.aaq-feedback.retry').isVisible(), true);
  await page.locator(`[data-answer="${practical.question.answer}"]`).click();
  assert.equal(await page.locator('.aaq-feedback.correct').isVisible(), true);
  const conclusion = 'Generation 1 excludes conservative replication; generation 2 distinguishes semiconservative from dispersive replication.';
  await page.locator('#aaq-notes').fill(conclusion);
  await page.locator('#course-select').selectOption('gcse');
  await page.locator('#course-select').selectOption('aaq');
  assert.equal((await state()).selected, id);
  assert.deepEqual((await state()).results, latest.results, 'Course switches preserve the recorded DNA samples');
  await page.locator('[data-panel="evaluate"]').click();
  assert.equal(await page.locator('#aaq-notes').inputValue(), conclusion);
  report.checks.push('Learning-check feedback, conclusion notes and results survive course switching.');

  await page.locator('[data-panel="results"]').click();
  for (const viewport of [{ width: 1024, height: 768 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(viewport);
    await page.waitForTimeout(180);
    const dimensions = await page.evaluate(() => ({ document: document.documentElement.scrollWidth, viewport: innerWidth, arena: document.querySelector('.aaq-arena').getBoundingClientRect().width }));
    assert.ok(dimensions.document <= dimensions.viewport + 1, `No page overflow at ${viewport.width}×${viewport.height}`);
    assert.ok(dimensions.arena > 0, 'The lab scene remains visible');
    assert.equal(await page.locator('#course-select').isVisible(), true, 'Course navigation stays available');
    await screenshot(`responsive-${viewport.width}x${viewport.height}`);
  }
  report.checks.push('Results render at tablet and narrow landscape sizes without horizontal page overflow.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('#aaq-repeat').click();
  assert.equal((await state()).stage, 0);
  assert.equal((await state()).completed, false);
  const repeatAnimation = await animationSnapshot('new-trial');
  assert.equal(repeatAnimation.streamVisible, false, 'New trial clears the pouring stream');
  assert.equal(repeatAnimation.spinning, false, 'New trial stops the rotor');
  assert.ok(Number(repeatAnimation.sampleCapOpen) < .01 && Number(repeatAnimation.receiverCapOpen) < .01, 'New trial restores both caps');
  assert.equal((await state()).results.length, 2);
  await page.locator('[data-panel="method"]').click();
  await runTrial(4);
  await screenshot('04-generation-four-results');
  assert.match(await page.locator('#aaq-reading').innerText(), /12\.5/, 'Generation 4 retains its fractional percentage');
  await page.locator('#aaq-focus').click();
  await screenshot('05-focus-mode');
  await page.keyboard.press('Escape');
  assert.equal((await state()).focus, false, 'Escape exits focus mode');
  report.checks.push('Replication and sealed-centrifuge intermediate states render; generation 4 and focus mode preserve fractional readings.');
  await page.locator('[data-panel="method"]').click();
  await page.locator('[data-step="2"]').click();
  await page.locator('#aaq-primary').click();
  await page.evaluate(() => window.advanceTime(14000));
  assert.equal((await animationSnapshot('active-pour-before-reset')).streamVisible, true, 'Reset is exercised during an active pour');
  await page.locator('#aaq-reset').click();
  assert.equal((await state()).results.length, 0);
  assert.equal((await state()).stage, 0);
  assert.equal((await state()).result, null);
  assert.equal((await state()).completed, false);
  const resetAnimation = await animationSnapshot('reset');
  assert.equal(resetAnimation.streamVisible, false, 'Reset clears the active pouring stream');
  assert.equal(resetAnimation.spinning, false, 'Reset stops the rotor');
  assert.ok(Number(resetAnimation.sampleCapOpen) < .01 && Number(resetAnimation.receiverCapOpen) < .01, 'Reset restores both caps');
  report.checks.push('New trial preserves recorded evidence; reset returns this practical to an empty prepared state.');
  assert.equal(report.errors.length, 0, report.errors.join('\n'));
}

try {
  checkModels();
  checkTransferTimeline();
  if (!process.argv.includes('--models-only')) await checkBrowser();
  report.passed = true;
  console.log(JSON.stringify({ passed: true, checks: report.checks, errors: report.errors }, null, 2));
} catch (error) {
  report.passed = false;
  report.failure = error.stack;
  if (page) await screenshot('failure').catch(() => {});
  console.error(error);
  process.exitCode = 1;
} finally {
  fs.writeFileSync(`${out}/report${process.argv.includes('--models-only') ? '-models' : ''}.json`, JSON.stringify(report, null, 2));
  if (browser) await browser.close();
}
