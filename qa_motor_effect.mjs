import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { chromium } from 'playwright';

const out = 'output/playwright/motor-effect';
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', message => { if (message.type() === 'error') errors.push(`console: ${message.text()}`); });
page.on('pageerror', error => errors.push(`page: ${error.message}`));
await page.addInitScript(() => { window.__manualSimulationTime = true; });

const state = () => page.evaluate(() => JSON.parse(window.render_game_to_text()));
const motor = async () => (await state()).motor_effect;
const advance = milliseconds => page.evaluate(value => window.advanceTime(value), milliseconds);
const closeTo = (actual, expected, description) => assert.ok(
  Math.abs(actual - expected) < 0.00001,
  `${description}: expected ${expected}, received ${actual}`
);
const range = async (id, value) => {
  const control = page.locator(`#motor-${id}`);
  assert.equal(await control.isDisabled(), false, `${id} should be adjustable`);
  await control.evaluate((element, next) => {
    element.value = String(next);
    element.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
};
const settle = async () => {
  await advance(1600);
  const value = await motor();
  closeTo(value.settling, 0, 'Settling completes');
  closeTo(value.force, value.targetForce, 'The force sensor reaches its target');
  return value;
};
const record = async expectedCount => {
  assert.equal(await page.locator('#motor-record').isDisabled(), false, 'A settled reading can be recorded');
  await page.locator('#motor-record').click();
  assert.equal((await motor()).results.length, expectedCount, 'The reading is appended once');
};
const capture = async name => {
  if ((await state()).motor_effect) {
    await page.waitForFunction(() => {
      const renderer = JSON.parse(window.render_game_to_text()).renderer;
      return renderer?.enabled && renderer.canvas_visible && !renderer.scene_compiling;
    });
  }
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
  return state();
};
const canvasControl = async id => {
  const point = await page.evaluate(regionId => {
    const region = window.__lab.getRegions().findLast(item => item.id === regionId);
    if (!region) throw new Error(`Missing canvas control: ${regionId}`);
    const bounds = document.getElementById('lab').getBoundingClientRect();
    const scale = window.__lab.getScale();
    return { x: bounds.left + (region.x + region.w / 2) * scale, y: bounds.top + (region.y + region.h / 2) * scale };
  }, id);
  await page.mouse.click(point.x, point.y);
};
const snapshots = {};
const integrationOnly = process.argv.includes('--integration-only');

async function verifyNavigationIntegration() {
  await page.setViewportSize({ width: 1440, height: 900 });
  await canvasControl('toggle-focus-mode');
  await canvasControl('open-graph-modal');
  assert.equal((await state()).graph_modal.open, false, 'Focus Graph avoids the generic canvas graph modal');
  assert.equal((await motor()).tab, 'results', 'Focus Graph opens the motor Results tab');
  assert.equal(await page.locator('#motor-results').isVisible(), true);
  assert.equal(await page.locator('.motor-panel').isVisible(), true, 'Focus Graph opens the native controls panel');
  await canvasControl('toggle-method-dropdown');
  assert.equal((await state()).method_dropdown, false, 'Focus Method avoids the generic canvas dropdown');
  assert.equal((await motor()).tab, 'method', 'Focus Method opens the motor Method tab');
  assert.equal(await page.locator('#motor-method').isVisible(), true);
  assert.equal((await state()).graph_modal.open, false);
  await capture('04-focus-native-method');
  await page.keyboard.press('Escape');

  // The evaluation is painted to the existing canvas; capture its actual text
  // as it is drawn to distinguish motor content from a generic fallback.
  await page.evaluate(() => {
    window.__motorQADrawnText = [];
    window.__motorQAOriginalFillText = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
      window.__motorQADrawnText.push(String(text));
      return window.__motorQAOriginalFillText.call(this, text, ...args);
    };
  });
  await page.locator('#motor-evaluate').click();
  assert.equal((await state()).evaluation_modal.open, true, 'The native Evaluate button opens the evaluation modal');
  assert.equal(await page.locator('#motor-power').isVisible(), false, 'The native investigation controls hide behind evaluation');
  const evaluationText = await page.evaluate(() => {
    CanvasRenderingContext2D.prototype.fillText = window.__motorQAOriginalFillText;
    return window.__motorQADrawnText.join(' ').replace(/\s+/g, ' ');
  });
  assert.match(evaluationText, /Motor effect/);
  assert.match(evaluationText, /active conductor length/);
  assert.match(evaluationText, /Signed magnetic force on the conductor/);
  assert.match(evaluationText, /return wires must stay outside/);
  await page.screenshot({ path: `${out}/05-motor-evaluation.png`, fullPage: true });
  await canvasControl('close-evaluation-modal');
  assert.equal((await state()).evaluation_modal.open, false, 'The evaluation close control returns to the practical');
  assert.equal(await page.locator('#motor-power').isVisible(), true);

  // Enter assessment through its evaluation action, as a student would.
  await page.locator('#motor-evaluate').click();
  await canvasControl('start-practical-assessment');
  await page.locator('.assessment-app').waitFor({ state: 'visible' });
  const assessment = await page.evaluate(() => ({
    practicalId: window.__lab.state.assessmentSession?.practicalId,
    title: window.__lab.state.assessmentSession?.data.title,
    subject: window.__lab.state.assessmentSession?.data.subject,
    scenario: window.__lab.state.assessmentSession?.data.taskScenario
  }));
  assert.equal(assessment.practicalId, 'motoreffect');
  assert.equal(assessment.title, 'Motor Effect: Force on a Conductor');
  assert.equal(assessment.subject, 'physics');
  assert.match(assessment.scenario, /force in newtons/);
  assert.match(await page.locator('.assessment-practical-title').innerText(), /Motor effect/i);
  assert.equal(await page.locator('.assessment-equipment').filter({ hasText: /Force sensor.*data logger/i }).count(), 1);
  assert.equal(await page.locator('.assessment-equipment').filter({ hasText: /Regulated DC power supply/i }).count(), 1);
  assert.equal(await page.locator('#motor-power').isVisible(), false, 'The motor controls hide during assessment');
  await page.screenshot({ path: `${out}/06-motor-assessment.png`, fullPage: true });
  await page.locator('.assessment-exit').click();
  assert.equal((await state()).assessment_mode.active, false);
  assert.equal(await page.locator('#motor-power').isVisible(), true, 'Back to lab restores the motor controls');
  return { focusGraph: 'native results', focusMethod: 'native method', evaluationText, assessment };
}

try {
  const baseUrl = process.env.LAB_URL || 'http://127.0.0.1:4173';
  await page.goto(`${baseUrl}/?practical=motoreffect&motor-qa=${Date.now()}`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => typeof window.render_game_to_text === 'function' && JSON.parse(window.render_game_to_text()).motor_effect);
  await page.locator('#motor-power').waitFor({ state: 'visible' });
  if (!integrationOnly) {
  const initial = await motor();
  assert.equal(initial.current, 2);
  assert.equal(initial.turns, 4);
  assert.equal(initial.field, 0.25);
  assert.equal(initial.direction, 1);
  assert.equal(initial.powered, false);
  assert.equal(initial.force, 0);
  assert.equal(initial.results.length, 0);
  assert.equal(await page.locator('#motor-record').isDisabled(), true, 'An unpowered reading cannot be recorded');

  // Restarting during movement must not leave a residual force or a queued reading.
  await page.locator('#motor-power').click();
  assert.ok((await motor()).settling > 0, 'Switching on starts the settling animation');
  assert.equal(await page.locator('#motor-record').isDisabled(), true, 'Do not record while the force sensor is settling');
  await advance(500);
  const moving = await motor();
  assert.ok(moving.force > 0 && moving.force < moving.targetForce, 'The force moves progressively toward its target');
  await page.locator('#motor-reset').click();
  const interrupted = await motor();
  assert.equal(interrupted.powered, false);
  assert.equal(interrupted.force, 0);
  assert.equal(interrupted.settling, 0);
  await advance(1800);
  assert.equal((await motor()).force, 0, 'A cancelled movement must stay cancelled');

  // Current series: F = B I N l, where only each 0.05 m lower conductor is in the field.
  await page.locator('#motor-power').click();
  closeTo((await settle()).force, 0.1, '2 A, 4 turns and 0.25 T give 0.100 N');
  await record(1);
  assert.equal(await page.locator('#motor-turns').isDisabled(), true, 'Turns are controlled during a current series');
  assert.equal(await page.locator('#motor-field').isDisabled(), true, 'Field strength is controlled during a current series');
  await range('current', 4);
  assert.equal(await page.locator('#motor-record').isDisabled(), true, 'Changing current requires the sensor to settle');
  closeTo((await settle()).force, 0.2, 'Doubling current doubles force');
  await record(2);
  if (!(await page.locator('#motor-record').isDisabled())) await page.locator('#motor-record').click();
  assert.equal((await motor()).results.length, 2, 'Identical conditions are not duplicated');
  await range('current', 0);
  closeTo((await settle()).force, 0, 'Zero current gives zero force');
  await record(3);
  snapshots.current = await motor();
  await page.locator('#motor-tab-results').click();
  assert.equal(await page.locator('#motor-graph circle').count(), 3, 'The graph plots the three current readings');
  assert.equal(await page.locator('.motor-table tbody tr').count(), 3, 'The table shows the current series');
  await capture('00-current-series');
  await page.locator('#motor-tab-method').click();

  // Changing the investigated variable starts a separate fair-test series.
  const currentSeries = (await motor()).series;
  await page.locator('#motor-variable').selectOption('turns');
  assert.ok((await motor()).series > currentSeries);
  assert.equal((await motor()).results.length, 3, 'Earlier series are retained');
  await range('current', 2);
  await range('field', 0.25);
  await range('turns', 2);
  closeTo((await settle()).force, 0.05, 'Two active lengths give 0.050 N');
  await record(4);
  assert.equal(await page.locator('#motor-current').isDisabled(), true);
  assert.equal(await page.locator('#motor-field').isDisabled(), true);
  await range('turns', 4);
  closeTo((await settle()).force, 0.1, 'Doubling the number of active lengths doubles force');
  await record(5);
  await range('turns', 1);
  closeTo((await settle()).force, 0.025, 'The single-turn minimum uses one active 0.05 m length');
  snapshots.turns = await motor();
  assert.equal(snapshots.turns.scene.visibleTurns, 1, 'The 3D winding count follows the control');
  closeTo(snapshots.turns.scene.activeLengthMetres, 0.05, 'The 3D scene uses one active lower length per turn');

  await page.locator('#motor-variable').selectOption('field');
  await range('current', 2);
  await range('turns', 4);
  await range('field', 0.1);
  closeTo((await settle()).force, 0.04, '0.10 T gives 0.040 N');
  await record(6);
  await range('field', 0.2);
  closeTo((await settle()).force, 0.08, 'Doubling field strength doubles force');
  await record(7);
  await range('field', 0);
  closeTo((await settle()).force, 0, 'Zero magnetic field gives zero force');
  await record(8);
  snapshots.field = await motor();

  await page.locator('#motor-new-series').click();
  assert.equal((await motor()).results.length, 8, 'A fresh series preserves earlier data');
  await range('current', 2);
  await range('turns', 4);
  await range('field', 0.25);
  closeTo((await settle()).force, 0.1, 'The positive direction is restored before reversing');
  await page.locator('#motor-reverse').click();
  closeTo((await settle()).force, -0.1, 'Reversing current reverses the force');
  assert.equal((await motor()).direction, -1);
  await record(9);
  snapshots.reverse = await motor();
  assert.equal(snapshots.reverse.scene.forceArrowDirection, 'down', 'The force arrow reverses with the measured force');
  closeTo(snapshots.reverse.scene.displayedForceNewtons, -0.1, 'The apparatus display agrees with the force sensor');
  await page.locator('#motor-tab-results').click();
  await page.locator('.motor-table').waitFor({ state: 'visible' });
  await page.locator('#motor-graph').waitFor({ state: 'visible' });
  snapshots.desktop = await capture('01-desktop-results');

  const downloadEvent = page.waitForEvent('download');
  await page.locator('#motor-export').click();
  const download = await downloadEvent;
  await download.saveAs(`${out}/motor-effect.csv`);
  const csv = await fs.readFile(`${out}/motor-effect.csv`, 'utf8');
  const csvRows = csv.trim().split(/\r?\n/);
  for (const heading of ['current', 'turns', 'field', 'force']) assert.match(csvRows[0], new RegExp(heading, 'i'));
  assert.equal(csvRows.length - 1, (await motor()).results.length, 'The CSV includes every retained reading');

  await page.setViewportSize({ width: 1024, height: 720 });
  await page.locator('#motor-power').waitFor({ state: 'visible' });
  await page.locator('.motor-panel').evaluate(element => { element.scrollTop = 0; });
  snapshots.narrow = await capture('02-narrow-results');
  const narrowLayout = await page.evaluate(() => {
    const ids = ['motor-power', 'motor-record', 'motor-reset', 'motor-current', 'motor-turns', 'motor-field'];
    return {
      width: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      boxes: ids.map(id => {
        const element = document.getElementById(id);
        const r = element.getBoundingClientRect();
        return { id, left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
      })
    };
  });
  assert.ok(narrowLayout.scrollWidth <= narrowLayout.width + 1, 'Narrow layout has no horizontal page overflow');
  for (const box of narrowLayout.boxes) {
    assert.ok(box.width > 0 && box.height > 0, `${box.id} remains visible on a narrower screen`);
    assert.ok(box.left >= -1 && box.right <= narrowLayout.width + 1, `${box.id} fits inside a narrower screen`);
  }

  await canvasControl('toggle-focus-mode');
  assert.equal((await state()).focus_mode, true, 'The investigation supports focus mode');
  assert.equal(await page.locator('#motor-power').isVisible(), true, 'Power stays available in focus mode');
  snapshots.focus = await capture('03-focus');
  await page.keyboard.press('Escape');
  assert.equal((await state()).focus_mode, false, 'Escape returns to the full investigation');
  await page.locator('#course-select').selectOption('aaq');
  assert.equal(await page.locator('#motor-power').isVisible(), false, 'The motor controls hide in the other course');
  await page.locator('#course-select').selectOption('gcse');
  await page.locator('#motor-power').waitFor({ state: 'visible' });
  assert.equal((await motor()).results.length, 9, 'Changing courses preserves the motor investigation data');
  await page.locator('#motor-clear').click();
  assert.equal((await motor()).results.length, 8, 'Clearing one series preserves the other series');
  assert.equal(await page.locator('#motor-current').isDisabled(), false, 'Clearing the current series unlocks its controls');
  if (!(await motor()).powered) {
    await page.locator('#motor-power').click();
    await settle();
  }

  await page.locator('#motor-power').click();
  closeTo((await settle()).force, 0, 'Switching off removes the magnetic force');
  assert.equal((await motor()).powered, false);
  assert.equal(await page.locator('#motor-record').isDisabled(), true);
  await page.locator('#motor-reset').click();
  const reset = await motor();
  for (const key of ['current', 'turns', 'field', 'direction', 'powered', 'force', 'targetForce', 'settling', 'variable']) {
    assert.equal(reset[key], initial[key], `Reset restores ${key}`);
  }
  assert.equal(reset.results.length, 0, 'Reset clears every series');
  assert.equal(errors.length, 0, errors.join('\n'));
  await fs.writeFile(`${out}/summary.json`, JSON.stringify({ passed: true, errors, snapshots, narrowLayout, csvRows: csvRows.length - 1 }, null, 2));
  console.log(JSON.stringify({ passed: true, checks: ['settling and cancellation', 'F=B I N l', 'zero current and field', 'single active length', 'fair-test locks', 'deduplication', 'retained series', 'current reversal', 'graph and table', 'CSV', 'narrow layout', 'focus mode', 'course switching', 'power off and reset'], recordedReadings: csvRows.length - 1, errors }, null, 2));
  }
  const navigation = await verifyNavigationIntegration();
  assert.equal(errors.length, 0, errors.join('\n'));
  await fs.writeFile(`${out}/integration-summary.json`, JSON.stringify({ passed: true, errors, navigation }, null, 2));
  console.log(JSON.stringify({ passed: true, checks: ['native focus Graph and Method', 'motor evaluation content and close', 'motor assessment entry and exit'], errors }, null, 2));
} catch (error) {
  await capture('failure').catch(() => {});
  await fs.writeFile(`${out}/failure.json`, JSON.stringify({ message: error.message, errors, state: await state().catch(() => null) }, null, 2));
  throw error;
} finally {
  await browser.close();
}
