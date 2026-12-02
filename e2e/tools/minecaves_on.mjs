// MINE CAVES slice 3 (coder, 2 Dec): the live mine (no debug toggle) opens in cave floors; prints the run kind and console errors.
// Usage: node e2e/tools/minecaves_on.mjs <port> <outdir>   (dev server: npx vite --port <port> in client/)
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5209';
const out = process.argv[3] ?? 'test-results/mc3';
const url = `http://localhost:${port}/three.html?notitle&e2e`;

const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.goto(url);
await page.waitForTimeout(2500);
const click = async (sel) => {
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
  await page.waitForTimeout(700);
};
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
await click('button:has-text("Next: your room")');
await click('button:has-text("Open my tavern")');
await page.waitForTimeout(3500);
await page.evaluate(() => { window.__ph3d.api.state.player.level = 3; void window.__ph3d.mine.askEnter(); });
await page.waitForTimeout(800);
console.log('ask text:', await page.evaluate(() => document.querySelector('.confirm-detail, .ui-panel p')?.textContent ?? ''));
await click('.confirm-yes');
await page.waitForTimeout(3000);
const info = await page.evaluate(() => {
  const r = window.__ph3d.api.state.run;
  return { place: r?.place, cave: r?.dig?.cave, cols: r?.map.cols, rows: r?.map.rows, calls: window.__ph3d.mine.calls() };
});
console.log('run', JSON.stringify(info));
await page.screenshot({ path: `${out}/cave-on.png` });
console.log('console errors:', errors.length, errors.slice(0, 5).join(' | '));
await browser.close();
