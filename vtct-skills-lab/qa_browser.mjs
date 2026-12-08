// Browser smoke test: loads every practical, checks for console errors, exercises the
// controls, and writes a screenshot per practical.
// Usage: node qa_browser.mjs [baseUrl] [outDir]
import { mkdirSync } from 'node:fs';
import { chromium } from '../qa_playwright_shim.mjs';

const base = process.argv[2] || 'http://localhost:4180';
const out = process.argv[3] || './qa-output';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1480, height: 940 } });
const errors = [];
page.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('GL Driver Message')) errors.push(`${m.type()}: ${m.text()}`); });
page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
await page.goto(base, { waitUntil: 'networkidle' });
await page.waitForSelector('.cat-item');
const ids = await page.evaluate(() => [...document.querySelectorAll('.cat-item')].map(b => b.dataset.practical));
let failures = 0;
const check = (cond, msg) => { if (!cond) { failures++; console.log('FAIL', msg); } };
const results = [];

async function visit(id) {
  await page.evaluate(i => window.__lab.select(i), id);
  await page.waitForTimeout(250);
  await page.evaluate(() => window.__lab.setStep(2));
  await page.waitForTimeout(900);
  const info = await page.evaluate(() => ({ title: document.querySelector('h1').textContent, reading: document.querySelector('.reading-value span').textContent, status: document.querySelector('.status-pill b').textContent }));
  results.push({ id, ...info });
  await page.screenshot({ path: `${out}/${id}.png` });
}

const ids2 = async () => page.evaluate(() => [...document.querySelectorAll('.cat-item')].map(b => b.dataset.practical));
check((await page.$$('.quals, .qual-card')).length === 0, 'active qualification container removed');

// Hairdressing tab
await page.click('#tab-hairdressing');
check(!(await page.$('#menu-hairdressing')), 'hairdressing has no dropdown');
for (const id of await ids2()) await visit(id);

// Beauty tab: the button opens a dropdown with the two levels
await page.click('#tab-beauty');
check(await page.isVisible('#menu-beauty'), 'beauty dropdown opens on click');
check((await page.$$eval('#menu-beauty .menu-item', i => i.length)) === 2, 'dropdown lists two levels');
check((await page.getAttribute('#tab-beauty', 'aria-expanded')) === 'true', 'aria-expanded true when open');
await page.keyboard.press('Escape');
check(!(await page.isVisible('#menu-beauty')), 'Escape closes dropdown');
await page.click('#tab-beauty');
await page.click('body', { position: { x: 5, y: 500 } });
check(!(await page.isVisible('#menu-beauty')), 'outside click closes dropdown');
for (const q of ['beauty-l2', 'beauty-l3']) {
  await page.click('#tab-beauty');
  await page.click(`[data-qual="${q}"]`);
  check(!(await page.isVisible('#menu-beauty')), `dropdown closes after choosing ${q}`);
  const list = await ids2();
  check(list.length === 6 && list.every(i => i.startsWith('beauty-')), `${q} list`);
  check((await page.textContent('#tab-beauty')).includes(q === 'beauty-l2' ? 'Level 2' : 'Level 3'), `${q} level badge on button`);
  for (const id of list) await visit(id);
}

// One-screen layout: no page scroll on common desktop sizes.
for (const [w, h] of [[1920, 1080], [1480, 940], [1366, 768], [1280, 720]]) {
  await page.setViewportSize({ width: w, height: h });
  await page.waitForTimeout(300);
  const m = await page.evaluate(() => ({ sh: document.documentElement.scrollHeight, ih: innerHeight, bh: document.body.scrollHeight, stage: document.querySelector('.stage-wrap').getBoundingClientRect().height, wsScroll: document.querySelector('.workspace').scrollHeight - document.querySelector('.workspace').clientHeight }));
  check(m.sh <= m.ih && m.bh <= m.ih, `${w}x${h} fits one screen (scrollHeight ${m.sh} vs ${m.ih})`);
  check(m.wsScroll <= 1, `${w}x${h} workspace needs no scroll (${m.wsScroll})`);
  check(m.stage >= 220, `${w}x${h} stage height ${m.stage}`);
  console.log(`${w}x${h}: stage ${Math.round(m.stage)}px`);
  if (w === 1480) await page.screenshot({ path: `${out}/fit-1480.png` });
  if (w === 1280) await page.screenshot({ path: `${out}/fit-1280.png` });
}
await page.setViewportSize({ width: 1480, height: 940 });
check(results.length === 19, `visited 19 practicals, got ${results.length}`);

// Interaction test on one practical: record readings, answer question, complete.
await page.evaluate(() => window.__lab.select('hair-cut'));
for (const v of ['30', '60', '90']) {
  await page.fill('#param', v);
  await page.dispatchEvent('#param', 'input');
  await page.click('#record');
}
for (let i = 0; i < 4; i++) await page.click(`[data-step="${i}"]`);
const rows = await page.$$eval('#results tbody tr', r => r.length);
check(rows >= 3, `recorded rows >= 3 got ${rows}`);
await page.click('[data-option="1"]');
check(await page.$eval('.option.is-correct', () => true).catch(() => false), 'correct answer highlighted');
const done = await page.$$eval('.evidence li.done', l => l.length);
check(done === 3, `evidence complete, got ${done}`);
check(await page.$eval('.cat-item.is-selected .cat-done', () => true).catch(() => false), 'completion tick shown');
const [download] = await Promise.all([page.waitForEvent('download'), page.click('#csv')]);
check(download.suggestedFilename() === 'hair-cut-readings.csv', 'csv filename');

// Persistence and separation between qualifications.
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('.cat-item');
await page.evaluate(() => window.__lab.select('hair-cut'));
check((await page.$$eval('#results tbody tr', r => r.length)) >= 3, 'readings persisted after reload');
await page.click('#tab-beauty');
check((await page.$$eval('.cat-done', d => d.length)) === 0, 'beauty progress separate from hairdressing');

// Mobile layout check.
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/mobile.png`, fullPage: false });

console.log(JSON.stringify(results.map(r => `${r.id}: ${r.reading} (${r.status})`), null, 1));
console.log('Console problems:', errors.length ? errors : 'none');
console.log(failures ? `${failures} FAILURES` : 'ALL CHECKS PASSED');
await browser.close();
process.exit(failures || errors.length ? 1 : 0);
