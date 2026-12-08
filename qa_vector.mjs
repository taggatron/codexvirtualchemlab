import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { chromium } from 'playwright';

// Run with: node --loader ./qa_playwright_loader.mjs qa_vector.mjs
const out = process.env.QA_OUTPUT || 'output/playwright/vector';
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
const selectedResult = async () => { const s = await state(); return s.results[s.vectorSelected ?? s.results.length - 1]; };
async function capture(name) {
  await page.waitForTimeout(120);
  const path = `${out}/${name}.png`;
  await page.screenshot({ path, fullPage: true }); report.screenshots.push(path);
}
async function motion(label) {
  const s = await state();
  assert.ok(s.animation && typeof s.animation === 'object', 'Animation diagnostics are available');
  assert.equal(s.animation.cargoDNA, true, 'The represented cargo is DNA, not free microRNA');
  assert.equal(s.animation.capsidType, 'AAV5');
  assert.equal(s.animation.adenovirus, false);
  assert.equal(s.animation.payloadContainsViralCodingGenes, false);
  assert.equal(s.animation.clinicalAdministration, false, 'The manufacturing lesson never administers a teaching batch');
  assert.equal(s.animation.editsPatientDNA, false, 'RNA silencing is not represented as repair of HTT DNA');
  assert.equal(s.animation.includesBothNormalAndMutantHTT, true);
  if (s.stage === 4) assert.equal(s.animation.referenceMechanismOnly, s.parameter > 0, 'Held batches remain held while a separate reference mechanism is shown');
  report.animations.push({ label, stage: s.stage, progress: s.progress, ...s.animation });
  return s.animation;
}
async function chooseDesign(batch) {
  await panel('method');
  await page.locator('#vector-batch').selectOption(String(batch));
  await page.locator('#vector-cargo').selectOption('dna');
  await page.locator('#vector-capsid').selectOption('aav5');
  await page.locator('#vector-check-design').click();
  assert.equal((await state()).vectorDesignChecked, true);
  assert.equal(await page.locator('#aaq-primary').isEnabled(), true);
}
async function checkFocusGate(stage, control) {
  await page.locator('#aaq-focus').click();
  assert.equal((await state()).focus, true);
  assert.equal(await page.locator('#aaq-primary').isEnabled(), true, 'Focus provides a route back to required Method controls');
  assert.match(await page.locator('#aaq-primary').innerText(), /OPEN METHOD TO CONTINUE/i);
  await primary();
  assert.equal((await state()).focus, false);
  assert.equal((await state()).stage, stage, 'Opening a required Method gate does not advance the experiment');
  assert.equal((await state()).running, false);
  assert.equal((await state()).panel, 'method');
  assert.equal(await page.locator('#aaq-primary').isEnabled(), true, 'A pending requirement keeps a usable route to its controls');
  assert.equal(await page.locator(control).isVisible(), true);
  assert.equal(await page.evaluate(() => document.activeElement?.id), control.slice(1), 'Required control receives keyboard focus');
}
async function checkMethodRoute(stage, fromPanel, control, label) {
  await panel(fromPanel);
  assert.equal(await page.locator('#aaq-primary').isEnabled(), true);
  assert.match(await page.locator('#aaq-primary').innerText(), label);
  await primary();
  const s = await state();
  assert.equal(s.stage, stage, 'Routing to a prerequisite does not advance the experiment');
  assert.equal(s.running, false);
  assert.equal(s.panel, 'method');
  assert.equal(await page.locator(control).isVisible(), true);
  assert.equal(await page.evaluate(() => document.activeElement?.id), control.slice(1), 'The required Method control receives keyboard focus');
}
async function animatedStep(stage, duration, screenshot) {
  assert.equal((await state()).stage, stage);
  await primary();
  assert.equal((await state()).running, true);
  await advance(duration / 2);
  assert.equal((await state()).stage, stage);
  assert.equal((await state()).running, true);
  await motion(`stage-${stage}-midpoint`);
  if (screenshot) await capture(screenshot);
  await advance(duration / 2 + 100);
  assert.equal((await state()).stage, stage + 1);
  assert.equal((await state()).running, false);
}
async function runBatch(batch, expectedSaved, screenshots = false) {
  await chooseDesign(batch);
  await animatedStep(0, 6000, screenshots && '02-dna-cassette');
  for (const selector of ['#vector-batch', '#vector-cargo', '#vector-capsid']) {
    const control = page.locator(selector);
    assert.ok(await control.count() === 0 || await control.isDisabled(), `${selector} cannot be edited after assembly begins`);
  }
  await animatedStep(1, 8000, screenshots && '03-producer-cell-packaging');
  await animatedStep(2, 7000, screenshots && '04-purification');
  await animatedStep(3, 6000, screenshots && '05-quality-checks');
  assert.equal((await state()).animation.activeView, 3, 'Finished quality checks remain visible for interpretation');
  assert.equal((await state()).animation.qualityChecksRevealed, 4);
  if (screenshots || batch === 2) await capture(screenshots ? '05b-complete-quality-evidence' : '09b-impurity-quality-evidence');
  assert.equal(await page.locator('#aaq-primary').isEnabled(), true, 'Pending quality interpretation offers a route to the evidence');
  await checkMethodRoute(4, 'results', '#vector-decision', /REVIEW QUALITY EVIDENCE/i);
  if (batch === 0) await checkFocusGate(4, '#vector-decision');
  await page.evaluate(() => document.querySelector('#aaq-primary').click());
  assert.equal((await state()).running, false, 'Programmatic clicks cannot bypass the quality decision');
  await page.locator('#vector-decision').selectOption(batch === 0 ? 'hold' : 'continue');
  await page.locator('#vector-check-decision').click();
  assert.equal((await state()).vectorDecisionChecked, false, 'The wrong quality decision does not unlock the next stage');
  assert.equal(await page.locator('#aaq-primary').isEnabled(), true);
  await primary();
  assert.equal((await state()).running, false, 'An incorrect quality judgement still cannot start the mechanism');
  await page.locator('#vector-decision').selectOption(batch === 0 ? 'continue' : 'hold');
  await page.locator('#vector-check-decision').click();
  assert.equal((await state()).vectorDecisionChecked, true);
  assert.equal(await page.locator('#aaq-primary').isEnabled(), true);
  await page.locator('#vector-decision').selectOption('');
  assert.equal((await state()).vectorDecisionChecked, false, 'Clearing a checked decision restores the gate');
  assert.equal(await page.locator('#aaq-primary').isEnabled(), true);
  await primary();
  assert.equal((await state()).running, false, 'A cleared decision cannot advance the experiment');
  await page.locator('#vector-decision').selectOption(batch === 0 ? 'continue' : 'hold');
  await page.locator('#vector-check-decision').click();
  if (batch > 0) assert.match(await page.locator('#aaq-panel').innerText(), /hold|held|reference/i);
  await animatedStep(4, 8000, screenshots ? '06-neuronal-mechanism' : batch === 2 ? '10-held-batch-reference-mechanism' : null);
  assert.ok((await state()).result, 'Completed animation has a result ready for recording');
  await primary();
  const s = await state();
  assert.equal(s.stage, 6);
  assert.equal(s.completed, true);
  assert.equal(s.results.length, expectedSaved);
  assert.equal(s.panel, 'results');
  assert.equal(await page.locator('#aaq-panel').evaluate(element => element.scrollTop), 0);
  await page.evaluate(() => document.querySelector('#aaq-primary').click());
  assert.equal((await state()).results.length, expectedSaved, 'Repeated record clicks do not duplicate evidence');
  const row = await selectedResult();
  assert.equal(row.fictional, true);
  assert.equal(row.batchId, batch);
  assert.equal(row.disposition, batch === 0 ? 'release' : 'hold');
  assert.equal(row.checks.length, 4);
  assert.equal(row.checks.filter(check => check.status === 'pass').length, batch === 0 ? 4 : 3);
  assert.match(await page.locator('#aaq-panel').innerText(), /fictional|invented|teaching/i);
  return s;
}
async function download(name) {
  const waiting = page.waitForEvent('download');
  await page.locator('#aaq-export').click();
  const file = await waiting, path = `${out}/${name}.csv`;
  await file.saveAs(path);
  const text = await fs.readFile(path, 'utf8');
  assert.match(text, /fictional|invented|teaching/i);
  assert.match(text, /AAV5|microRNA|DNA/i);
  const lines = text.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  assert.equal(lines.length, 1 + (await state()).results.length * 4, 'The export includes four evidence rows for every recorded batch');
  assert.match(lines[0], /Learner judgement/);
  return text;
}

try {
  await page.goto(`${process.env.LAB_URL || 'http://127.0.0.1:4173'}/?course=aaq&practical=aaq-amt130-vector&qa-vector=${Date.now()}`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__aaq?.getState().selected === 'aaq-amt130-vector' && window.__aaq.getState().renderer === 'Three.js');
  await page.locator('#vector-cargo').waitFor({ state: 'visible' });
  assert.equal((await state()).stage, 0);
  assert.equal(await page.locator('#aaq-primary').isEnabled(), true);
  await checkMethodRoute(0, 'equipment', '#vector-cargo', /CHOOSE VECTOR COMPONENTS/i);
  await page.evaluate(() => document.querySelector('#aaq-primary').click());
  assert.equal((await state()).running, false);
  await checkFocusGate(0, '#vector-cargo');
  assert.equal(await page.locator('#aaq-panel button[data-step]').count(), 0, 'Method cards do not bypass assembly or QC gates');
  await capture('01-ready-to-build');
  await page.locator('#vector-cargo').selectOption('dna');
  await checkMethodRoute(0, 'results', '#vector-capsid', /CHOOSE VECTOR COMPONENTS/i);
  await page.locator('#vector-capsid').selectOption('aav5');
  await checkMethodRoute(0, 'equipment', '#vector-check-design', /CHECK DESIGN TO ASSEMBLE/i);
  await page.locator('#vector-cargo').selectOption('mirna');
  await page.locator('#vector-capsid').selectOption('adenovirus');
  await page.locator('#vector-check-design').click();
  assert.equal((await state()).vectorDesignChecked, false);
  assert.equal(await page.locator('#aaq-primary').isEnabled(), true);
  await primary();
  assert.equal((await state()).running, false, 'Incorrect components remain blocked from starting assembly');
  assert.match(await page.locator('#aaq-panel').innerText(), /DNA|adeno-associated|AAV5/);
  await chooseDesign(0);
  await page.locator('#vector-cargo').selectOption('editing');
  assert.equal((await state()).vectorDesignChecked, false, 'Changing a checked design invalidates its approval');
  assert.equal(await page.locator('#aaq-primary').isEnabled(), true);
  await primary();
  assert.equal((await state()).running, false, 'Changing a checked design requires it to be checked again');
  report.checks.push('Primary actions route from Equipment/Results to the required Method control with keyboard focus. Incorrect or unchecked choices cannot advance; correct AAV5 + DNA unlocks assembly.');

  await chooseDesign(0);
  await animatedStep(0, 6000);
  await primary(); await advance(4000);
  assert.equal((await state()).running, true);
  await motion('packaging-before-reset');
  await page.locator('#aaq-reset').click();
  const reset = await state();
  assert.equal(reset.stage, 0); assert.equal(reset.running, false); assert.equal(reset.result, null); assert.equal(reset.results.length, 0);
  assert.equal(reset.vectorDesignChecked, false); assert.equal(reset.vectorDecisionChecked, false);
  await advance(15000);
  assert.equal((await state()).stage, 0, 'Reset cancels the pending animation');
  const resetAnimation = await motion('reset-packaging');
  assert.equal(resetAnimation.packaged, false);
  assert.equal(resetAnimation.packagingProgress, 0);
  report.checks.push('Reset during packaging clears data, choices and animation progress without delayed completion.');

  await runBatch(0, 1, true);
  await capture('07-complete-evidence-results');
  const first = structuredClone((await state()).results[0]);
  await download('01-complete-evidence');
  await page.locator('#aaq-repeat').click();
  assert.equal((await state()).vectorDesignChecked, false);
  assert.equal((await state()).vectorDecisionChecked, false);
  assert.equal((await state()).results.length, 1);
  await runBatch(1, 2);
  await capture('08-identity-mismatch-results');
  await page.locator('#aaq-repeat').click();
  await runBatch(2, 3);
  await capture('09-impurity-results');
  const all = (await state()).results;
  await page.locator('#vector-record').selectOption('0');
  assert.deepEqual(await selectedResult(), first, 'Archived evidence remains unchanged');
  assert.match(await page.locator('#aaq-reading').innerText(), /4/);
  await download('02-archived-evidence');
  await page.locator('#vector-record').selectOption('2');
  assert.equal((await selectedResult()).batchId, 2);
  assert.deepEqual((await state()).results, all, 'Changing archived selection does not rewrite evidence');
  report.checks.push('All three teaching batches complete through five animated stages; quality judgements gate progression, records are distinct, and CSV downloads retain fictional evidence.');

  await page.locator('#course-select').selectOption('gcse');
  assert.equal(await page.locator('#aaq').isVisible(), false);
  await page.locator('#course-select').selectOption('aaq');
  assert.equal((await state()).selected, 'aaq-amt130-vector');
  assert.deepEqual((await state()).results, all);
  await panel('evaluate');
  const answer = (await state()).practical.question.answer;
  await page.locator(`[data-answer="${(answer + 1) % (await state()).practical.question.options.length}"]`).click();
  assert.equal(await page.locator('.aaq-feedback.retry').isVisible(), true);
  await page.locator(`[data-answer="${answer}"]`).click();
  assert.equal(await page.locator('.aaq-feedback.correct').isVisible(), true);
  const note = 'The AAV5 capsid carries DNA encoding microRNA. Quality evidence does not establish clinical benefit, and both normal and mutant HTT may be lowered.';
  await page.locator('#aaq-notes').fill(note);
  await panel('results');
  for (const viewport of [{ width: 1024, height: 768 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(viewport); await page.waitForTimeout(180);
    const bounds = await page.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth, arena: document.querySelector('.aaq-arena').getBoundingClientRect().width }));
    assert.ok(bounds.scrollWidth <= bounds.width + 1, 'Responsive layout has no page overflow');
    assert.ok(bounds.arena > 0);
    assert.equal(await page.locator('#course-select').isVisible(), true);
    await capture(`responsive-${viewport.width}x${viewport.height}`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('#aaq-focus').click();
  assert.equal((await state()).focus, true);
  await capture('11-focus-vector');
  await page.keyboard.press('Escape'); assert.equal((await state()).focus, false);
  await panel('evaluate'); assert.equal(await page.locator('#aaq-notes').inputValue(), note);
  report.checks.push('Saved evidence and notes survive course switching; quiz feedback, tablet/short-landscape layouts and Focus/Escape work.');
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
