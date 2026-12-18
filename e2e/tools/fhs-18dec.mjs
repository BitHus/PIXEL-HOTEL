// FH-S 18 Dec shots: the one-screen maker, the guide frog after 20 s stuck on the first step (two frames: hopping + sitting), the
// Travel sheet tabs. 412x915 touch. Usage: node e2e/tools/fhs-18dec.mjs <port> <outdir>   (dev server: npx vite --port <port> in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5431';
const out = process.argv[3] ?? 'docs/art-sheets/fhs-18dec';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
const S = (n) => page.screenshot({ path: `${out}/${n}.png` });
await page.goto(`http://localhost:${port}/three.html`);
await page.waitForTimeout(4000);
await page.locator('.title3d-play').first().dispatchEvent('click');
await page.waitForTimeout(4500);
await page.getByLabel('Display name').fill('Tess');
await S('01-maker-one-screen');
await page.locator('button:has-text("Open my tavern")').first().dispatchEvent('click');
await page.waitForTimeout(6000);
await S('02-tavern');
// Stand still: the first step (walk) has a world target; the frog comes after 20 s of no progress.
await page.waitForTimeout(40000);
for (let i = 0; i < 6; i++) {
  await S(`03-frog-${i}`);
  await page.waitForTimeout(450);
}
await page.waitForTimeout(3000);
await S('04-frog-sitting');
const frog = await page.evaluate(() => {
  const w = window;
  return typeof w.__ph === 'object' ? 'hook' : 'nohook';
});
console.log('frog check', frog, 'errors', errors.length, errors.slice(0, 3));
await browser.close();
