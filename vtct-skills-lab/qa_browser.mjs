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

async function visit(id, qualTab) {
  await page.evaluate(i => window.__lab.select(i), id);
  await page.waitForTimeout(250);
  await page.evaluate(() => window.__lab.setStep(2));
  await page.waitForTimeout(900);
  const info = await page.evaluate(() => ({ title: document.querySelector('h1').textContent, reading: document.querySelector('.reading-value span').textContent, status: document.querySelector('.status-pill b').textContent }));
  results.push({ id, ...info });
  await page.screenshot({ path: `${out}/${id}.png` });
}

for (const tab of ['hairdressing', 'beauty']) {
  await page.click(`#tab-${tab}`);
  await page.waitForSelector('.cat-item');
  const tabIds = await page.evaluate(() => [...document.querySelectorAll('.cat-item')].map(b => b.dataset.practical));
  check(tabIds.length > 0, `${tab} has practicals`);
  if (tab === 'beauty') {
    const cards = await page.$$eval('.qual-card', c => c.length);
    check(cards === 2, `beauty tab shows 2 qualification cards, got ${cards}`);
    await page.click('[data-qual="beauty-l3"]');
    const l3 = await page.evaluate(() => [...document.querySelectorAll('.cat-item')].map(b => b.dataset.practical));
    check(l3.every(i => i.startsWith('beauty-')) && l3.length === 6, 'L3 list');
    await page.click('[data-qual="beauty-l2"]');
  } else {
    check((await page.$$eval('.qual-card', c => c.length)) === 1, 'hair tab shows 1 card');
  }
  for (const id of await page.evaluate(() => [...document.querySelectorAll('.cat-item')].map(b => b.dataset.practical))) await visit(id, tab);
  if (tab === 'beauty') { await page.click('[data-qual="beauty-l3"]'); for (const id of await page.evaluate(() => [...document.querySelectorAll('.cat-item')].map(b => b.dataset.practical))) await visit(id, tab); }
}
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
