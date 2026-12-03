// STATION TIMER look (3D): a fresh tavern at phone size, a brew in the barrel and a batch on the stove, shot while they work and once
// both are ready (Date.now pushed forward in the page). Usage: node e2e/tools/stationtimer-shot.mjs <port> <outdir>
// (dev server: cd client && npx vite --port <port> --strictPort)
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5393';
const out = process.argv[3] ?? 'test-results/stationtimer';
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript(() => {
  const real = Date.now.bind(Date);
  window.__off = 0;
  Date.now = () => real() + window.__off;
});
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${port}/three.html?notitle&e2e`);
await page.waitForTimeout(3000);
const click = async (sel) => {
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
  await page.waitForTimeout(700);
};
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
await click('button:has-text("Next: your room")');
await click('button:has-text("Open my tavern")');
await page.waitForTimeout(5000);
const info = await page.evaluate(async () => {
  const a = window.__ph3d.api;
  const items = a.snapshot().items;
  const barrel = items.find((i) => i.typeId === 'brewing_barrel');
  const stove = items.find((i) => i.typeId === 'stove');
  await a.grantGuide(0, { turnip: 20, potato: 20 });
  const b = barrel ? await a.startBrew(barrel.uid, 'root_ale') : false;
  // The brew runs 4.5 min before the stove starts (root ale 8 min, roasted turnip 1 min): both rings part full in the working shot.
  window.__off = 270_000;
  const c = stove ? await a.startCook(stove.uid, 'roasted_turnip', 2) : false;
  const mid = barrel && stove ? { x: (barrel.x + stove.x) / 64, z: (barrel.y + stove.y) / 64 } : null;
  if (mid) window.__ph3d.rig.jumpTo(mid);
  return { barrel: barrel?.uid, stove: stove?.uid, b, c, mid };
});
console.log(JSON.stringify(info));
// Puts the page clock `beforeMs` before the stove batch is ready (negative = after), from the batch's own readyAt (swiftshader is slow).
const shot = async (name, beforeMs) => {
  await page.evaluate(async (ms) => {
    const t = await window.__ph3d.api.getTavern();
    const cook = t.cooks[0];
    if (cook) window.__off += cook.readyAt - ms - Date.now();
  }, beforeMs);
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `${out}/${name}.png` });
};
await shot('a-working', 22_000);
await shot('b-ready', -60 * 60_000);
console.log('errors', JSON.stringify(errors));
await browser.close();
