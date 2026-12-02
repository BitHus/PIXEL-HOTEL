// TEMP tester RUN 3D-4 harness.
import { chromium } from 'playwright';
export const OUT = 'r3d4-shots';
export async function boot(name) {
  const [w, h] = name === 'p' ? [360, 780] : [1280, 800];
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: name === 'p', isMobile: name === 'p', deviceScaleFactor: name === 'p' ? 2 : 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errors.push(m.type() + ' ' + m.text()));
  page.on('response', (r) => r.status() >= 400 && errors.push(r.status() + ' ' + r.url()));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto('http://localhost:5173/three.html?notitle&e2e');
  await page.waitForTimeout(3000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.click();
    await page.waitForTimeout(800);
  }
  await page.waitForTimeout(3500);
  const cdp = await ctx.newCDPSession(page);
  const touch = name === 'p';
  const input = {
    async down(x, y) { if (touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); else { await page.mouse.move(x, y); await page.mouse.down(); } },
    async move(x, y) { if (touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] }); else await page.mouse.move(x, y); },
    async up() { if (touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); else await page.mouse.up(); },
    async tap(x, y) { await this.down(x, y); await page.waitForTimeout(60); await this.up(); },
  };
  const S = (n) => page.screenshot({ path: `${OUT}/${name}-${n}.png` });
  // screen point of a world position (px) at height y through a run camera
  const proj = (place, x, z, y = 0.3) => page.evaluate(([place, x, z, y]) => {
    const cam = window.__ph3d[place].camera; cam.updateMatrixWorld();
    const v = cam.position.clone().set(x / 32, y, z / 32).project(cam);
    return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
  }, [place, x, z, y]);
  const toasts = () => page.evaluate(() => [...document.querySelectorAll('.toast')].filter((e) => e.offsetParent && !e.hidden).map((e) => e.textContent.trim()).join(' / '));
  // record run events + frame times
  const hook = () => page.evaluate(() => {
    const g = window.__ph3d; window.__ev = []; window.__fr = [];
    const wrap = (fn) => async (...a) => { const u = await fn(...a); if (u?.run) for (const e of u.run.events) window.__ev.push({ ...e, at: performance.now(), run: u.run.timeMs }); return u; };
    g.api.dungeonAdvance = wrap(g.api.dungeonAdvance.bind(g.api));
    g.api.dungeonInput = wrap(g.api.dungeonInput.bind(g.api));
    let last = performance.now(); const f = () => { const n = performance.now(); window.__fr.push(n - last); last = n; requestAnimationFrame(f); }; requestAnimationFrame(f);
  });
  return { browser, ctx, page, errors, input, S, proj, toasts, hook, w, h, name };
}
