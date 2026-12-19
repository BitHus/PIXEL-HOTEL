// TESTER 19 DEC LIVE M3 probe: the park from the Travel list (places.go('lakeside')). node e2e/_m3park19.mjs port W H outdir
import { chromium } from 'playwright';
const [port = '5291', Ws = '412', Hs = '915', OUT = '.'] = process.argv.slice(2);
const W = +Ws, H = +Hs;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
await page.goto(`http://localhost:${port}/three.html?e2e&stage=0&square=0`);
await page.waitForTimeout(4000);
if (await page.getByLabel('Display name').count()) {
  await page.getByLabel('Display name').fill('Tess');
  await page.getByText('Open my tavern').click();
}
await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 60000 });
await page.waitForTimeout(5000);
await page.evaluate(() => document.querySelector('[aria-label="Worlds: travel"]').click());
await page.waitForTimeout(1200);
console.log(await page.evaluate(() => [...document.querySelectorAll('.tm-pin')].map((b) => b.className + '|' + b.disabled).join(' ; ')));
await page.screenshot({ path: `${OUT}/travel-${W}.png` });
await page.evaluate(() => (document.querySelector('.tm-pin.pin-lakeside') ?? document.querySelector('.tm-pin.pin-park'))?.click());
await page.waitForTimeout(5000);
console.log(await page.evaluate(() => JSON.stringify({ kind: window.__ph3d.view.room.kind, me: window.__ph3d.me?.pos })));
await page.screenshot({ path: `${OUT}/park-${W}.png` });
await b.close();
