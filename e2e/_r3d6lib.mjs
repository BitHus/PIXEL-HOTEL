// TEMP tester 2 Dec evening harness (dist on :4180)
import { chromium } from 'playwright';
export const OUT = 'r3d6-shots';
export const VPS = { p: [360, 780, true], l: [780, 360, true], d: [1280, 800, false] };
export async function boot(name, { newGame = true, query = '' } = {}) {
  const [w, h, touch] = VPS[name];
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errors.push(m.type() + ' ' + m.text()));
  page.on('response', (r) => r.status() >= 400 && errors.push(r.status() + ' ' + r.url()));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto('http://localhost:4180/index.html?notitle&e2e' + query);
  await page.waitForTimeout(3000);
  if (newGame) {
    const nm = page.locator('input[type="text"], input:not([type])').first();
    if (await nm.count()) await nm.fill('Tess');
    for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
      const l = page.locator(sel).first();
      if (await l.count()) await l.click();
      await page.waitForTimeout(800);
    }
    await page.waitForTimeout(3500);
  }
  const cdp = await ctx.newCDPSession(page);
  const input = {
    async down(x, y) { if (touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); else { await page.mouse.move(x, y); await page.mouse.down(); } },
    async move(x, y) { if (touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] }); else await page.mouse.move(x, y); },
    async up() { if (touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); else await page.mouse.up(); },
    async tap(x, y) { await this.down(x, y); await page.waitForTimeout(60); await this.up(); },
  };
  const S = (n) => page.screenshot({ path: `${OUT}/${name}-${n}.png` });
  return { browser, ctx, page, errors, input, S, w, h, name, touch };
}
