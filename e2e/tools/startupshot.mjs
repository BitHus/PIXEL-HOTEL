// START-UP FLOW shots (ui, owner 3 Dec "ook de startups hebben updates nodig"): title, play-out, character maker (step 1 tabs,
// scrolled, no-name problem, step 2 room shape), first tavern view, guide card open, update letter, then the returning player
// (reload: title, first view, letter/welcome). 360x780 + 412x915, touch, dpr 2, one tab each, closed after.
// Usage: node e2e/tools/startupshot.mjs <port> <outdir>   (dev server: npx vite --port <port> in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5417';
const out = process.argv[3] ?? 'test-results/startup';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const url = `http://localhost:${port}/three.html`;
for (const [w, h] of [
  [360, 780],
  [412, 915],
]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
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
  await page.goto(url);
  await page.waitForTimeout(4500);
  await S('01-title');
  await click('.title3d-play');
  await page.waitForTimeout(700);
  await S('02-playout');
  await page.waitForTimeout(4000);
  await S('03-maker');
  const tabs = page.locator('.cm3d .cm3d-tab');
  if ((await tabs.count()) > 1) {
    await tabs.nth(1).dispatchEvent('click');
    await page.waitForTimeout(800);
  }
  await S('04-maker-hair');
  await page.evaluate(() => {
    const s = document.querySelector('.cm3d-scroll');
    if (s) s.scrollTop = s.scrollHeight;
  });
  await page.waitForTimeout(400);
  await S('05-maker-scrolled');
  await page.evaluate(() => {
    const s = document.querySelector('.cm3d-scroll');
    if (s) s.scrollTop = 0;
  });
  await click('button:has-text("Next: your room")');
  await page.waitForTimeout(400);
  await S('06-maker-noname');
  await page.locator('.cm3d-name-input').fill('Tess');
  await page.waitForTimeout(200);
  await click('button:has-text("Next: your room")');
  await page.waitForTimeout(600);
  await S('07-maker-room');
  await click('button:has-text("Open my tavern")');
  await page.waitForTimeout(7000);
  await S('08-first-view');
  await page.waitForTimeout(4000);
  await S('09-first-view-later');
  if (await click('#ui .g2-btn')) {
    await page.waitForTimeout(600);
    await S('10-guide-open');
    await click('#ui .g2-btn');
    await page.waitForTimeout(400);
  }
  if (await page.locator('#ui .letter-env.letter-env-shown').count()) {
    await S('11-letter-env');
    await click('#ui .letter-env');
    await page.waitForTimeout(800);
    await S('12-letter-card');
    await click('#ui .letter-close');
    await page.waitForTimeout(400);
  }
  // Returning player: same storage, reload.
  await page.goto(url);
  await page.waitForTimeout(4500);
  await S('13-return-title');
  await click('.title3d-play');
  await page.waitForTimeout(7000);
  await S('14-return-view');
  if (await page.locator('#ui .letter-env.letter-env-shown').count()) {
    await click('#ui .letter-env');
    await page.waitForTimeout(800);
    await S('15-return-letter');
  }
  const info = await page.evaluate(() =>
    [...document.querySelectorAll('#ui .panel:not([hidden]), #ui [role="dialog"]:not([hidden]), #ui .welcome, #ui .ui-panel:not([hidden])')]
      .filter((e) => e.getBoundingClientRect().width > 0)
      .map((e) => `${e.className} :: ${(e.textContent ?? '').slice(0, 80)}`)
      .join('\n '),
  );
  console.log(w, 'open:', info);
  console.log(w, 'errors', errors.length, errors.slice(0, 3).join(' | '));
  await ctx.close();
}
await browser.close();
