// UI 18 Dec check (T18-1 turn, T18-2 beach header, T15-6 bag lift). node e2e/_ui18_check.mjs <port> <outdir>
import { chromium } from 'playwright';
const port = process.argv[2] ?? '5418';
const out = process.argv[3] ?? '.';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const errors = [];
async function start(w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0`, { timeout: 240000, waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(4000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.click().catch(() => {});
    await page.waitForTimeout(900);
  }
  await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
  await page.waitForTimeout(3000);
  return { ctx, page };
}
if (!process.env.ONLY_BAG && !process.env.ONLY_BEACH) { // T18-1: turn 180 in the tavern at 412
  const { ctx, page } = await start(412, 915);
  await page.screenshot({ path: `${out}/turn-0.png` });
  await page.evaluate(() => { const r = window.__ph3d.rig; r.rotate(Math.PI); r.rotateEnd(); });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${out}/turn-180.png` });
  await ctx.close();
}
if (!process.env.ONLY_BEACH) { // T15-6: bag open at 360x780
  const { ctx, page } = await start(360, 780);
  await page.screenshot({ path: `${out}/bag-360-closed.png` });
  await page.waitForTimeout(3000);
  console.log('bag', await page.evaluate(() => { const b = document.querySelector('.hotbar-bag'); b?.click(); return b ? getComputedStyle(b.parentElement).visibility + ' ' + b.parentElement.hidden : 'none'; }));
  await page.waitForTimeout(2000);
  console.log('inv3d-on', await page.evaluate(() => document.getElementById('ui').classList.contains('inv3d-on')));
  await page.screenshot({ path: `${out}/bag-360.png` });
  await ctx.close();
}
if (!process.env.ONLY_BAG) { // T18-2: beach header at 412
  const { ctx, page } = await start(412, 915);
  await page.evaluate(() => window.__ph3d.places.square().enter());
  await page.waitForFunction(() => window.__ph3d.places.square().inSquare, null, { timeout: 30000 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.__ph3d.places.square().openTownMap());
  await page.waitForTimeout(1200);
  await page.locator('.tw-beach').first().click();
  await page.waitForFunction(() => !!document.querySelector('.shore-bar'), null, { timeout: 60000 });
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `${out}/beach-412.png` });
  await page.locator('.hud3d-col [data-label="Worlds"]').first().click({ timeout: 10000 }).catch((e) => console.log('worlds click', String(e).slice(0, 160)));
  await page.waitForTimeout(1500);
  console.log('after Worlds: beach shown', await page.evaluate(() => !!document.querySelector('.shore-trip:not([hidden])')), 'open panel', await page.evaluate(() => window.__ph3d.places && document.querySelector('.panel:not([hidden])')?.className));
  await page.screenshot({ path: `${out}/beach-worlds.png` });
  await ctx.close();
}
console.log('errors', errors.length, errors.slice(0, 3));
await browser.close();
