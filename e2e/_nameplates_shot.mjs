// ST3-3 dev check: the castle square with its seller plates (Near / All / Off). Usage: node e2e/_nameplates_shot.mjs <outDir>
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const out = process.argv[2] ?? '.';
const exe = '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
const args = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'];
let browser;
try {
  browser = await chromium.launch({ args });
} catch {
  browser = await chromium.launch({ executablePath: exe, args });
}
for (const [w, h] of [[412, 915], [360, 780]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://127.0.0.1:5199/three.html?e2e&square=1', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ph3d?.places, null, { timeout: 60000 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.__ph3d.places.square()?.enter());
  await page.waitForTimeout(4500);
  await page.screenshot({ path: `${out}/square-near-${w}.png` });
  console.log(w, 'errors', errors.length, errors.slice(0, 3));
  await page.close();
}
await browser.close();
