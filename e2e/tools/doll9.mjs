// Doll r3: the REAL game tavern at phone size (360x780, dpr 3): the player at the bar, then guests at the table.
// ONE browser. node e2e/tools/doll9.mjs <outdir> <tag> [extra query]
import { chromium } from 'playwright';
const [out, tag, extra = ''] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, deviceScaleFactor: 3 });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:5391/three.html?notitle&e2e&${extra}`);
await page.waitForTimeout(2500);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
  await page.waitForTimeout(700);
}
await page.waitForTimeout(5000);
await page.screenshot({ path: `${out}/${tag}-start.png` });
// Speed guests: open the tavern sign if any, then wait.
await page.evaluate(() => { const g = window.__ph3d; try { g.api.setTavernOpen(true); } catch {} });
await page.waitForTimeout(Number(process.env.WAIT ?? 45000));
await page.screenshot({ path: `${out}/${tag}-guests.png` });
console.log('errors', errors.length, errors.slice(0, 3));
await browser.close();
