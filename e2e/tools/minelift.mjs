// MINE LIFT slice 4 (coder, 2 Dec): the mine entry shows "Deepest: N" and the lift buttons once depth 4 / 7 was reached; starts at 7.
// Usage: node e2e/tools/minelift.mjs <port> <outdir>   (dev server: npx vite --port <port> in client/)
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5209';
const out = process.argv[3] ?? 'test-results/lift';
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
// First: a fresh player sees only "Deepest: 1" (no lift buttons).
await page.evaluate(() => { window.__ph3d.api.state.player.level = 3; void window.__ph3d.mine.askEnter(); });
await page.waitForTimeout(800);
console.log('fresh:', JSON.stringify(await page.evaluate(() => ({ deepest: document.querySelector('.mine-lift-deepest')?.textContent, buttons: document.querySelectorAll('.mine-lift-btn').length }))));
await page.keyboard.press('Escape');
await page.waitForTimeout(500);
// Then a player who reached depth 8: buttons 1 / 4 / 7; pick 7.
await page.evaluate(() => { window.__ph3d.api.state.player.mineDeepest = 8; void window.__ph3d.mine.askEnter(); });
await page.waitForTimeout(800);
console.log('veteran:', JSON.stringify(await page.evaluate(() => ({ deepest: document.querySelector('.mine-lift-deepest')?.textContent, buttons: [...document.querySelectorAll('.mine-lift-btn')].map((b) => b.textContent) }))));
await page.screenshot({ path: `${out}/lift-ask.png` });
await click('.mine-lift-btn[data-depth="7"]');
await click('.confirm-yes');
await page.waitForTimeout(3000);
const info = await page.evaluate(() => ({ floor: window.__ph3d.api.state.run?.floor, cave: window.__ph3d.api.state.run?.dig?.cave, hud: document.querySelector('.mine3d-depth')?.textContent }));
console.log('run', JSON.stringify(info));
await page.screenshot({ path: `${out}/lift-depth7.png` });
console.log('console errors:', errors.length, errors.slice(0, 5).join(' | '));
await browser.close();
