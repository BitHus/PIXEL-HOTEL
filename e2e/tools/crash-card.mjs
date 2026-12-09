// AD4 NO SILENT CRASH: after the game started, a real error shows ONE calm Reload card; a blocked-sound rejection does not; the problem
// report holds the errors. node e2e/tools/crash-card.mjs <port> <outdir>   (dev server: npx vite --port <port> --strictPort in client/).
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5389';
const out = process.argv[3] ?? 'docs/art-sheets/crash-card';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
await page.goto(`http://localhost:${port}/three.html?notitle&e2e`);
await page.waitForTimeout(4000);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.click().catch(() => {});
  await page.waitForTimeout(900);
}
await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
await page.waitForTimeout(2500);
const cards = () => page.evaluate(() => document.querySelectorAll('#crash-card').length);
const r = {};
// 1. a blocked-sound style rejection: noted, no card
await page.evaluate(() => { const e = new Error('play() failed'); e.name = 'NotAllowedError'; void Promise.reject(e); });
await page.waitForTimeout(400);
r.afterBenign = await cards();
// 2. a real error from a timer (like a panel handler): one card
await page.evaluate(() => setTimeout(() => { throw new TypeError("Cannot read properties of undefined (reading 'x')"); }, 0));
await page.waitForTimeout(400);
r.afterError = await cards();
// 3. a second real error: still one card
await page.evaluate(() => { void Promise.reject(new Error('second')); });
await page.waitForTimeout(400);
r.afterSecond = await cards();
await page.screenshot({ path: `${out}/card-412.png` });
// 4. Keep playing closes it; the frame loop still runs
await page.locator('#crash-card button:has-text("Keep playing")').click();
const f0 = await page.evaluate(() => new Promise((res) => requestAnimationFrame((a) => requestAnimationFrame((b) => res(b > a)))));
r.afterKeep = await cards();
r.framesRun = f0;
console.log(JSON.stringify(r));
await browser.close();
