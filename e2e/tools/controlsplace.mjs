// CONTROLS BY PLACE trial (coder, 1 Dec): shots of the tavern (no stick, a tap walks) and the crypt / mine (stick + action button) at
// 360x780 and 780x360 with ?controls=place. Usage: node e2e/tools/controlsplace.mjs <port> <outdir>   (chromium from PW_CHROME)
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5210';
const out = process.argv[3] ?? 'test-results/cp';
const url = `http://localhost:${port}/three.html?notitle&e2e&controls=place`;

const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [name, w, h] of [['portrait', 360, 780], ['landscape', 780, 360]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(url);
  await page.waitForTimeout(2500);
  const S = (n) => page.screenshot({ path: `${out}/${name}-${n}.png` });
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
  const pos = () => page.evaluate(() => { const p = window.__ph3d.me.pos; return [Math.round(p.x), Math.round(p.y)]; });
  const tap = async (x, y) => { await page.touchscreen.tap(x, y); await page.waitForTimeout(1500); };
  // TAVERN: no stick ring, a tap on the floor walks.
  const ring = await page.locator('.st3d-rest').evaluate((e) => !e.hidden).catch(() => false);
  const p0 = await pos();
  await tap(w * 0.35, h * 0.42);
  const p1 = await pos();
  await S('01-tavern');
  console.log(name, 'tavern: stick ring visible', ring, 'pos', p0, '->', p1);
  // CRYPT: the stick rests bottom-left, the Attack and Dodge discs bottom-right; a stick drag moves the avatar.
  await page.evaluate(() => { void window.__ph3d.crypt.askEnter(); });
  await page.waitForTimeout(800);
  await click('.confirm-yes');
  await page.waitForTimeout(2500);
  const runPos = () => page.evaluate(() => { const p = window.__ph3d.api.state.run.player; return [Math.round(p.x), Math.round(p.y)]; });
  await page.waitForTimeout(500);
  const ring2 = await page.locator('.st3d-rest').evaluate((e) => !e.hidden).catch(() => false);
  const r0 = await runPos();
  await S('02-crypt');
  const sx = w * 0.15, sy = h * 0.8;
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  await touch('touchStart', sx, sy);
  for (let i = 1; i <= 6; i++) { await touch('touchMove', sx + 26 * i * 0.6, sy - 26 * i * 0.6); await page.waitForTimeout(100); }
  await page.waitForTimeout(900);
  await S('03-crypt-stick');
  await touch('touchEnd');
  await page.waitForTimeout(600);
  const r1 = await runPos();
  console.log(name, 'crypt: stick ring visible', ring2, 'pos', r0, '->', r1, 'action button', await page.locator('.fb3d-crypt .fb3d-attack').boundingBox());
  console.log(name, 'errors', errors.slice(0, 4));
  await ctx.close();
}
await browser.close();
