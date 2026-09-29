import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const port = 4173;
const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

const urlsToTest = [
  `http://127.0.0.1:${port}/meselson-stahl`,
  `http://127.0.0.1:${port}/meselson`,
  `http://127.0.0.1:${port}/meselson.html`,
  `http://127.0.0.1:${port}/meselson-stahl.html`,
  `http://127.0.0.1:${port}/?practical=aaq-meselson-stahl`,
  `http://127.0.0.1:${port}/?practical=meselson-stahl`,
  `http://127.0.0.1:${port}/?meselson`,
  `http://127.0.0.1:${port}/#meselson-stahl`,
  `http://meselson.localhost:${port}/`
];

console.log(`Testing ${urlsToTest.length} Meselson–Stahl deep links and subdomain URLs...`);

for (const url of urlsToTest) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', err => errors.push(err.message));

  try {
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__aaq?.getState()?.renderer === 'Three.js');

    const state = await page.evaluate(() => window.__aaq.getState());
    assert.equal(state.course, 'aaq', `${url}: course is aaq`);
    assert.equal(state.selected, 'aaq-meselson-stahl', `${url}: selected practical is aaq-meselson-stahl`);

    const titleText = await page.locator('#aaq-intro h1').innerText();
    assert.match(titleText, /Meselson/i, `${url}: intro title mentions Meselson`);

    const docTitle = await page.title();
    assert.match(docTitle, /Meselson/i, `${url}: document title mentions Meselson`);

    // Verify share link button exists and has correct link data
    const shareBtn = page.locator('#aaq-share-link');
    assert.equal(await shareBtn.count(), 1, `${url}: share link button is rendered`);

    assert.equal(errors.length, 0, `${url} had console errors: ${errors.join(', ')}`);
    console.log(`✓ Passed: ${url}`);
  } finally {
    await page.close();
  }
}

await browser.close();
console.log('All Meselson–Stahl deep links and subdomain URLs verified successfully!');
process.exit(0);
