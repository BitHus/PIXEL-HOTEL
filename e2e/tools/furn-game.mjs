// Artist: the tavern in the real 3D game at phone size (furniture round check). Usage: node e2e/tools/furn-game.mjs <out.png> [port]
import { chromium } from 'playwright';
const out = process.argv[2];
const port = process.argv[3] ?? '5391';
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${port}/three.html?notitle&e2e`);
await page.waitForTimeout(3000);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
  await page.waitForTimeout(800);
}
await page.waitForTimeout(6000);
await page.screenshot({ path: out });
console.log('errors', errors.length, errors.slice(0, 4).join(' | '));
await browser.close();
