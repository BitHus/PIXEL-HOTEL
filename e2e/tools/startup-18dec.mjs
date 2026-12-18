// L9 (b) START-UP LOOK shots (ui 18 Dec): first paint (before the title), title, play-out, the one-screen maker (top, scrolled,
// no-name problem), first tavern view, 'Played before?' card (device marked played), guide card, update letter.
// Sizes 412x915 + 360x780 (touch) and 1280x800 desktop. One context each, closed after.
// Usage: node e2e/tools/startup-18dec.mjs <port> <outdir>   (dev server: npx vite --port <port> in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5433';
const out = process.argv[3] ?? 'docs/art-sheets/startup-18dec/after';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const url = `http://localhost:${port}/three.html`;
for (const [w, h, touch] of [
  [412, 915, true],
  [360, 780, true],
  [1280, 800, false],
]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
  // This device played before: the new game offers 'Played before?'.
  await ctx.addInitScript(() => localStorage.setItem('ph3d:pb_played', '1'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  const S = (n) => page.screenshot({ path: `${out}/${w}-${n}.png` });
  const click = async (sel) => {
    const l = page.locator(sel).first();
    if (!(await l.count())) return false;
    await l.dispatchEvent('click');
    return true;
  };
  await page.goto(url, { waitUntil: 'commit' });
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(50);
    if (await S('00-first-paint').then(() => true, () => false)) break;
  }
  await page.waitForTimeout(4500);
  await S('01-title');
  await click('.title3d-play');
  await page.waitForTimeout(700);
  await S('02-playout');
  await page.waitForTimeout(4000);
  await S('03-maker');
  await page.evaluate(() => {
    const s = document.querySelector('.cm3d-scroll');
    if (s) s.scrollTop = s.scrollHeight;
  });
  await page.waitForTimeout(400);
  await S('04-maker-scrolled');
  await page.evaluate(() => {
    const s = document.querySelector('.cm3d-scroll');
    if (s) s.scrollTop = 0;
  });
  await click('button:has-text("Open my tavern")');
  await page.waitForTimeout(500);
  await S('05-maker-noname');
  await page.getByLabel('Display name').fill('Tess');
  await page.waitForTimeout(300);
  await click('button:has-text("Open my tavern")');
  await page.waitForTimeout(3500);
  await S('06-first-view');
  await page.waitForTimeout(2500);
  if (await page.locator('.old-hand').count()) {
    await S('07-played-before');
    await click('.old-hand button.quiet');
    await page.waitForTimeout(500);
  }
  await page.waitForTimeout(2000);
  await S('08-guide');
  if (await click('#ui .g2-btn')) {
    await page.waitForTimeout(600);
    await S('09-guide-open');
    await click('#ui .g2-btn');
    await page.waitForTimeout(400);
  }
  if (await page.locator('#ui .letter-env.letter-env-shown').count()) {
    await S('10-letter-env');
    await click('#ui .letter-env');
    await page.waitForTimeout(800);
    await S('11-letter-card');
  }
  console.log(w, 'errors', errors.length, errors.slice(0, 3).join(' | '));
  await ctx.close();
}
await browser.close();
