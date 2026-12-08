// Captures stage-only screenshots of each practical at stage 3 and builds contact sheets.
import { mkdirSync } from 'node:fs';
import { chromium } from '../qa_playwright_shim.mjs';
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1480, height: 940 } });
page.on('pageerror', e => console.log('pageerror', e.message));
page.on('console', m => { if (m.type() === 'error') console.log('console error', m.text()); });
await page.goto('http://localhost:4180', { waitUntil: 'networkidle' });
const only = process.argv[3] ? process.argv[3].split(',') : null;
const ids = await page.evaluate(() => { const r = []; return ['hair-l2', 'beauty-l2', 'beauty-l3']; });
const all = ['hair-consult', 'hair-shampoo', 'hair-cut', 'hair-style', 'hair-colour', 'hair-lighten', 'hair-perm', 'beauty-facial', 'beauty-wax', 'beauty-tint', 'beauty-nails', 'beauty-makeup', 'beauty-hygiene', 'beauty-massage', 'beauty-galvanic', 'beauty-faradic', 'beauty-vacuum', 'beauty-aroma', 'beauty-stone'];
for (const id of (only || all)) {
  await page.evaluate(i => window.__lab.select(i), id);
  await page.evaluate(() => window.__lab.setStep(2));
  await page.waitForTimeout(1500);
  await page.locator('.stage-wrap').screenshot({ path: `${out}/${id}.png` });
}
await browser.close();
