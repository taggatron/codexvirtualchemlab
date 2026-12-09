import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from './qa_playwright_shim.mjs';

const baseUrl = process.env.LAB_URL || 'http://127.0.0.1:4189';
const out = 'output/nuclear-radiation-qa';
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});

const routes = [
  { path: '/radioactivity', focusExpected: false, screenshot: 'suburl-radioactivity.png' },
  { path: '/radioactivity/', focusExpected: false },
  { path: '/radioactivity.html', focusExpected: false },
  { path: '/nuclear-radiation', focusExpected: false },
  { path: '/nuclear-radiation/', focusExpected: false },
  { path: '/nuclear', focusExpected: false },
  { path: '/?practical=radioactivity', focusExpected: false },
  { path: '/#radioactivity', focusExpected: false },
  { path: '/radioactivity?focus=1', focusExpected: true }
];

for (const route of routes) {
  const url = `${baseUrl}${route.path}`;
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', msg => { if (msg.type() === 'error') errors.push(`console: ${msg.text()}`); });
  page.on('pageerror', err => errors.push(`page: ${err.message}`));

  try {
    const response = await page.goto(url, { waitUntil: 'networkidle' });
    assert.ok(response && response.status() === 200, `${url}: expected HTTP 200, got ${response?.status()}`);
    await page.waitForFunction(() => {
      if (typeof window.render_game_to_text !== 'function') return false;
      const snap = JSON.parse(window.render_game_to_text());
      return snap.renderer?.enabled && snap.renderer.canvas_visible && !snap.renderer.scene_compiling;
    }, { timeout: 25000 });

    const snap = await page.evaluate(() => JSON.parse(window.render_game_to_text()));
    const title = await page.title();

    assert.equal(snap.id, 'nuclear', `${url}: practical id should be nuclear`);
    assert.equal(snap.subject, 'physics', `${url}: subject should be physics`);
    assert.match(snap.practical || '', /nuclear radiation/i, `${url}: practical title should be Nuclear radiation`);
    assert.equal(snap.focus_mode, route.focusExpected, `${url}: focus_mode mismatch`);
    assert.ok(snap.renderer.enabled && !snap.renderer.legacy_2d_apparatus, `${url}: WebGL rig did not render`);
    assert.match(title, /Nuclear Radiation/i, `${url}: page title should mention Nuclear Radiation`);
    assert.equal(errors.length, 0, `${url}: errors: ${errors.join('; ')}`);

    if (route.screenshot) {
      await page.waitForTimeout(150);
      await page.screenshot({ path: `${out}/${route.screenshot}`, fullPage: true });
    }
    console.log(`✓ Verified ${route.path} -> ${snap.practical} (title="${title}", focus=${snap.focus_mode})`);
  } finally {
    await page.close();
  }
}

await browser.close();
console.log('All radioactivity sub-URLs verified successfully!');
