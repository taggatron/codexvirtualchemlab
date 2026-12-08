import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { chromium } from 'playwright';
import { calculateAMT130Result } from './aaq-amt130-model.js';

// node --loader ./qa_playwright_loader.mjs qa_amt130.mjs
const out = 'output/playwright/amt130';
await fs.mkdir(out, { recursive: true });
const report = { checks: [], screenshots: [], animations: [], errors: [] };
const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, acceptDownloads: true });
page.on('pageerror', error => report.errors.push(`page: ${error.message}`));
page.on('console', message => { if (message.type() === 'error') report.errors.push(`console: ${message.text()}`); });
await page.addInitScript(() => { window.__manualSimulationTime = true; });

const state = () => page.evaluate(() => window.__aaq.getState());
const advance = milliseconds => page.evaluate(value => window.advanceTime(value), milliseconds);
const primary = () => page.locator('#aaq-primary').click();
const panel = name => page.locator(`[data-panel="${name}"]`).click();
const selectedResult = async () => { const s = await state(); return s.results[s.amtSelected ?? s.results.length - 1]; };
const near = (actual, expected, text) => assert.ok(Math.abs(actual - expected) < .0011, `${text}: expected ${expected}, got ${actual}`);
async function capture(name) {
  await page.waitForTimeout(120);
  const path = `${out}/${name}.png`;
  await page.screenshot({ path, fullPage: true }); report.screenshots.push(path);
}
async function motion(label) {
  const s = await state();
  assert.ok(s.animation && typeof s.animation === 'object', 'Rendered animation state is available');
  report.animations.push({ label, stage: s.stage, progress: s.progress, ...s.animation });
  return s.animation;
}
async function consentAndChoose(scenario) {
  await panel('method');
  await page.locator('#amt-scenario').selectOption(String(scenario));
  await page.locator('#amt-consent').check();
  await page.locator('#amt-review').check();
  assert.equal((await state()).parameter, scenario);
  assert.equal(await page.locator('#aaq-primary').isEnabled(), true);
}
async function runUntilProcedure(scenario) {
  await consentAndChoose(scenario);
  await primary();
  assert.equal((await state()).running, true);
  await advance(3200);
  assert.equal((await state()).stage, 1);
  assert.equal((await state()).running, false);
  assert.equal(await page.locator('#amt-scenario').isDisabled(), true, 'A dataset cannot be changed after allocation');
  await primary();
  await advance(6600);
  assert.equal((await state()).stage, 1);
  assert.equal((await state()).running, true, 'The delivery scene includes an intermediate animated state');
}
async function completeFromProcedure(expectedSaved, captureSteps = false) {
  await advance(5700);
  assert.equal((await state()).stage, 2);
  await primary();
  await advance(3500);
  assert.equal((await state()).running, true);
  const followup = await motion('blinded-follow-up-midpoint');
  near(followup.followupMonth, 6, 'The follow-up animation reaches month six halfway through the blinded period');
  assert.equal(followup.shamInfusion, false);
  assert.equal(followup.shamBrainPenetration, false);
  if (captureSteps) await capture('03-blinded-follow-up');
  await advance(3700);
  const measured = await state();
  assert.equal(measured.stage, 3);
  assert.equal(measured.running, false);
  assert.ok(measured.result);
  assert.equal(measured.result.randomizedCount, 26);
  assert.deepEqual(measured.result.timepoints, [0, 3, 6, 12]);
  await primary();
  const saved = await state();
  assert.equal(saved.stage, 4);
  assert.equal(saved.completed, true);
  assert.equal(saved.results.length, expectedSaved, 'One dataset is added per completed trial');
  assert.equal(await page.locator('#aaq-panel').evaluate(element => element.scrollTop), 0, 'Recording opens the top of Results so the invented-data label is visible');
  assert.equal(await page.locator('#amt-unblind').isDisabled(), true, 'Interpret the coded evidence before revealing allocation');
  await page.evaluate(() => document.querySelector('#aaq-primary').click());
  assert.equal((await state()).results.length, expectedSaved, 'An extra completed-action click cannot duplicate a dataset');
  return saved;
}
function parseCSV(text) {
  const rows = []; let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') { if (quoted && text[i + 1] === '"') { field += '"'; i++; } else quoted = !quoted; }
    else if (c === ',' && !quoted) { row.push(field); field = ''; }
    else if (c === '\n' && !quoted) { row.push(field.replace(/\r$/, '')); rows.push(row); row = []; field = ''; }
    else field += c;
  }
  if (field || row.length) { row.push(field.replace(/\r$/, '')); rows.push(row); }
  return rows.filter(r => r.some(Boolean));
}
async function download(name) {
  const waiting = page.waitForEvent('download');
  await page.locator('#aaq-export').click();
  const file = await waiting, path = `${out}/${name}.csv`;
  await file.saveAs(path);
  const text = await fs.readFile(path, 'utf8');
  assert.match(text, /FICTIONAL TEACHING DATA|SYNTHETIC/i, 'The export clearly identifies invented data');
  const rows = parseCSV(text), headerIndex = rows.findIndex(row => row.includes('Participant'));
  assert.ok(headerIndex >= 0, 'CSV exposes participant-level observations');
  return { text, header: rows[headerIndex], rows: rows.slice(headerIndex + 1).filter(row => row.length === rows[headerIndex].length) };
}
function checkResult(result, scenario) {
  const expected = calculateAMT130Result(scenario, result.trialIndex);
  assert.equal(result.synthetic, true);
  assert.equal(result.scenario, scenario);
  assert.equal(result.participants.length, 26);
  assert.equal(new Set(result.participants.map(p => p.id)).size, 26);
  assert.deepEqual(result.groups, expected.groups);
  assert.deepEqual(result.difference, expected.difference);
  assert.equal(result.groups.reduce((sum, g) => sum + g.randomized, 0), 26);
  assert.equal(result.groups.reduce((sum, g) => sum + g.safetyDenominator, 0), 26);
  for (const group of result.groups) {
    assert.equal(group.observed + group.missing, group.randomized);
    assert.ok(group.ciLow <= group.meanChange && group.meanChange <= group.ciHigh, 'Mean change falls within its sample interval');
    const members = result.participants.filter(p => p.armCode === group.code && p.change12 !== null);
    near(group.meanChange, members.reduce((sum, p) => sum + p.change12, 0) / members.length, 'Means use observed paired changes');
  }
  assert.equal(result.missingCount, scenario === 2 ? 8 : 0);
  assert.equal(result.participants.filter(p => p.outcomes.find(o => o.month === 12).score === null).length, result.missingCount);
  for (const p of result.participants.filter(p => p.missing12)) assert.equal(p.change12, null, 'Missing follow-up is not zero change');
}

try {
  await page.goto(`${process.env.LAB_URL || 'http://127.0.0.1:4173'}/?course=aaq&practical=aaq-amt130&qa-amt130=${Date.now()}`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__aaq?.getState().selected === 'aaq-amt130' && window.__aaq.getState().renderer === 'Three.js');
  await page.locator('#amt-consent').waitFor({ state: 'visible' });
  assert.equal((await state()).stage, 0);
  assert.equal(await page.locator('#aaq-primary').isDisabled(), true);
  await page.evaluate(() => document.querySelector('#aaq-primary').click());
  assert.equal((await state()).stage, 0, 'No allocation before consent and review');
  await page.locator('#amt-consent').check();
  assert.equal(await page.locator('#aaq-primary').isDisabled(), true, 'Consent alone is not sufficient');
  assert.equal(await page.locator('#aaq-panel button[data-step]').count(), 0, 'Method descriptions cannot skip allocation or follow-up');
  await capture('01-prepared-clinical-lab');
  report.checks.push('Consent and independent review gate allocation; method cards cannot skip stages.');

  await runUntilProcedure(1);
  const procedure = await motion('first-active-procedure-before-reset');
  assert.equal(procedure.activeInfusion, true, 'Active delivery is animated during the procedure');
  assert.equal(procedure.shamInfusion, false, 'The sham comparison never receives a brain infusion');
  assert.equal(procedure.shamBrainPenetration, false, 'The sham procedure stays superficial');
  assert.equal(procedure.catheterVisible, true);
  assert.ok(procedure.caudateDeliveryProgress > 0 || procedure.putamenDeliveryProgress > 0);
  await capture('02-active-and-sham-procedures');
  await page.locator('#aaq-reset').click();
  let current = await state();
  assert.equal(current.stage, 0); assert.equal(current.running, false); assert.equal(current.result, null); assert.equal(current.results.length, 0);
  assert.equal(await page.locator('#amt-consent').isChecked(), false);
  assert.equal(await page.locator('#amt-review').isChecked(), false);
  const resetMotion = await motion('reset-during-procedure');
  assert.equal(resetMotion.activeInfusion, false);
  assert.equal(resetMotion.shamInfusion, false);
  near(resetMotion.caudateDeliveryProgress, 0, 'Reset clears caudate delivery');
  near(resetMotion.putamenDeliveryProgress, 0, 'Reset clears putamen delivery');
  await advance(15000);
  assert.equal((await state()).stage, 0, 'A cancelled procedure cannot complete later');
  report.checks.push('Reset cancels an active procedure, clears evidence and restores consent gates.');

  await runUntilProcedure(1);
  await motion('active-procedure');
  await completeFromProcedure(1, true);
  checkResult((await selectedResult()), 1);
  assert.match(await page.locator('#aaq-panel').innerText(), /FICTIONAL|invented|synthetic/i, 'Results clearly identify teaching data');
  const firstSaved = structuredClone((await state()).results[0]);
  await capture('04-coded-results');
  const blinded = await download('01-coded-participants');
  assert.equal(blinded.rows.length, 26, 'Exactly one CSV row per participant');
  assert.equal(blinded.header.includes('Allocation'), false, 'Blinded export omits allocation');
  assert.equal(blinded.header.includes('Historical cohort label'), false, 'Blinded export omits dose labels');
  await page.locator('#amt-conclusion').selectOption('a-higher');
  assert.equal(await page.locator('#amt-unblind').isEnabled(), true);
  await page.locator('#amt-conclusion').selectOption('');
  assert.equal(await page.locator('#amt-unblind').isDisabled(), true, 'Clearing the interpretation restores the reveal gate');
  assert.equal(!!(await selectedResult()).analysisChoice, false, 'Cleared interpretations are not retained in the saved record');
  await page.locator('#amt-conclusion').selectOption('a-higher');
  await page.locator('#amt-unblind').click();
  assert.equal((await selectedResult()).unblinded, true);
  const unblinded = await download('02-unblinded-participants');
  assert.equal(unblinded.rows.length, 26);
  const allocationIndex = unblinded.header.indexOf('Allocation');
  assert.ok(allocationIndex >= 0);
  assert.equal(unblinded.rows.filter(row => row[allocationIndex] === 'AMT-130').length, 16);
  assert.equal(unblinded.rows.filter(row => row[allocationIndex] === 'Sham').length, 10);
  await capture('05-unblinded-results');
  report.checks.push('Coded results retain all 26 participants; interpretation precedes unblinding and exports respect allocation visibility.');

  await page.locator('#aaq-repeat').click();
  current = await state();
  assert.equal(current.stage, 0); assert.equal(current.results.length, 1);
  assert.equal(await page.locator('#amt-consent').isChecked(), false);
  await runUntilProcedure(2);
  await completeFromProcedure(2);
  const attrition = await selectedResult(); checkResult(attrition, 2);
  await page.locator('#amt-conclusion').selectOption('attrition-limits');
  const missingCSV = await download('03-attrition-coded');
  const month12 = missingCSV.header.indexOf('Month 12 score'), change12 = missingCSV.header.indexOf('Change baseline to month 12');
  assert.ok(month12 >= 0 && change12 >= 0);
  assert.equal(missingCSV.rows.filter(row => row[month12] === '').length, 8);
  assert.equal(missingCSV.rows.filter(row => row[change12] === '').length, 8);
  await capture('06-attrition-and-uncertainty');
  const beforeInspect = (await state()).results;
  await page.locator('#amt-record').selectOption('0');
  assert.equal((await selectedResult()).scenario, 1);
  near(Number.parseFloat(await page.locator('#aaq-reading').innerText()), (await selectedResult()).value, 'Footer reading follows the selected archived dataset');
  assert.equal((await selectedResult()).unblinded, true, 'Saved interpretation and reveal state are retained per dataset');
  assert.deepEqual((await selectedResult()).participants, firstSaved.participants);
  assert.deepEqual((await state()).results, beforeInspect, 'Inspecting a saved trial does not rewrite results');
  const oldCSV = await download('04-archived-unblinded');
  assert.equal(oldCSV.rows.length, 26, 'Export contains only the selected saved dataset');
  assert.ok(oldCSV.header.includes('Allocation'));
  await page.locator('#amt-record').selectOption('1');
  assert.equal(!!(await selectedResult()).unblinded, false, 'Unblinding one dataset does not reveal another');
  near(Number.parseFloat(await page.locator('#aaq-reading').innerText()), (await selectedResult()).value, 'Footer returns to the newly selected dataset');
  report.checks.push('Attrition retains eight null observations, uses observed paired changes and preserves the full safety denominator; archived trials/export remain independent.');

  await page.locator('#aaq-repeat').click();
  await runUntilProcedure(0); await completeFromProcedure(3);
  checkResult(await selectedResult(), 0);
  assert.equal((await selectedResult()).difference.includesZero, true, 'Similar-trajectory scenario has an interval compatible with zero');
  await page.locator('#amt-conclusion').selectOption('no-clear-difference');
  const notebook = (await state()).results;
  await page.locator('#course-select').selectOption('gcse');
  assert.equal(await page.locator('#aaq').isVisible(), false);
  await page.locator('#course-select').selectOption('aaq');
  assert.equal((await state()).selected, 'aaq-amt130');
  assert.deepEqual((await state()).results, notebook);
  await panel('evaluate');
  await page.locator('[data-answer="1"]').click();
  assert.equal(await page.locator('.aaq-feedback.retry').isVisible(), true);
  await page.locator('[data-answer="0"]').click();
  assert.equal(await page.locator('.aaq-feedback.correct').isVisible(), true);
  const conclusion = 'Sham comparison reduces expectation bias but carries risk. Missing follow-up can bias complete-case means.';
  await page.locator('#aaq-notes').fill(conclusion);
  await panel('results');

  for (const viewport of [{ width: 1024, height: 768 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(viewport);
    await page.waitForTimeout(180);
    const dimensions = await page.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth, arena: document.querySelector('.aaq-arena').getBoundingClientRect().width }));
    assert.ok(dimensions.scrollWidth <= dimensions.width + 1, 'Responsive layout has no horizontal page overflow');
    assert.ok(dimensions.arena > 0, 'The animated brain view retains space');
    assert.equal(await page.locator('#course-select').isVisible(), true);
    await capture(`responsive-${viewport.width}x${viewport.height}`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('#aaq-focus').click();
  assert.equal((await state()).focus, true);
  await capture('07-focus-brain');
  await page.keyboard.press('Escape');
  assert.equal((await state()).focus, false);
  await panel('evaluate');
  assert.equal(await page.locator('#aaq-notes').inputValue(), conclusion);
  report.checks.push('All three scenarios, learning checks, notes, course switching, responsive layouts and focus/Escape retain the expected state.');
  assert.equal(report.errors.length, 0, report.errors.join('\n'));
  report.passed = true;
  console.log(JSON.stringify({ passed: true, checks: report.checks, errors: report.errors }, null, 2));
} catch (error) {
  report.passed = false; report.failure = error.stack;
  await capture('failure').catch(() => {});
  report.state = await state().catch(() => null);
  console.error(error); process.exitCode = 1;
} finally {
  await fs.writeFile(`${out}/report.json`, JSON.stringify(report, null, 2));
  await browser.close();
}
