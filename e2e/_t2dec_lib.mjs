// TESTER 2 DEC LATE: shared helpers for the pass on the live build (T_URL overrides). One Chromium, touch viewports.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

export const BASE = process.env.T_URL ?? 'https://pocketbarrel.com/';
export const OUT = 'r3d11-shots';
mkdirSync(OUT, { recursive: true });
export const VIEWS = [['p412', 412, 915], ['p360', 360, 780]];
export const launch = () => chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
export const log = [];

export async function newPlayer(browser, key, w, h, query = '?e2e', shots = false) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && log.push(`${key} ${m.type()}: ${m.text().slice(0, 250)}`));
  page.on('pageerror', (e) => log.push(`${key} pageerror: ${String(e.stack ?? e).slice(0, 500)}`));
  page.on('response', (r) => r.status() >= 400 && log.push(`${key} HTTP ${r.status()} ${r.url()}`));
  await page.goto(BASE + query);
  await page.waitForTimeout(3500);
  const shot = (n) => page.screenshot({ path: `${OUT}/${key}-${n}.png`, scale: 'css' });
  if (shots) await shot('00-first');
  const nm = page.locator('input[type="text"], input:not([type])').first();
  for (let i = 0; i < 2 && !(await nm.count()); i++) {
    const t = page.locator('button:visible').filter({ hasText: /new|start|play/i }).first();
    if (await t.count()) await t.tap();
    await page.waitForTimeout(1200);
  }
  if (await nm.count()) await nm.fill('Tess');
  if (shots) await shot('01-creation');
  for (const [i, t] of ['Next: your room', 'Open my tavern'].entries()) {
    const l = page.locator(`button:has-text("${t}")`).first();
    if (await l.count()) await l.tap();
    await page.waitForTimeout(1000);
    if (shots) await shot(`02-step${i}`);
  }
  await page.waitForFunction(() => window.__ph3d?.realm, null, { timeout: 30000 });
  await page.waitForTimeout(3500);
  if (shots) await shot('03-welcome');
  const th = page.locator('button:visible:has-text("Thanks")').first();
  if (await th.count()) await th.tap();
  await page.waitForTimeout(1200);
  return { ctx, page, shot };
}

/** Visible HUD boxes: every button-like or HUD element with its rect and label. */
export const hudDump = (page) =>
  page.evaluate(() => {
    const out = [];
    for (const e of document.querySelectorAll('#ui button, #ui [role=button], #ui .rot3d, #ui .hud3d-info, #ui .ch3d-handle, #ui .ch3d-grab, #ui .g2.ui-panel, #ui [class*=stick]')) {
      const b = e.getBoundingClientRect();
      let n = e, op = 1, hid = getComputedStyle(e).visibility === 'hidden';
      while (n && n !== document.body) { const cs = getComputedStyle(n); op *= +cs.opacity; if (cs.display === 'none') hid = true; n = n.parentElement; }
      if (hid || op < 0.05 || b.width < 1 || b.right <= 0 || b.bottom <= 0 || b.x >= innerWidth || b.y >= innerHeight) continue;
      out.push(`${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.width)}x${Math.round(b.height)} .${String(e.className).slice(0, 50)} "${(e.getAttribute('aria-label') || e.title || e.textContent || '').trim().slice(0, 30)}"${b.right > innerWidth + 1 || b.bottom > innerHeight + 1 ? ' OFFSCREEN' : ''}`);
    }
    return out;
  });

export async function touch(page, pts, { steps = 8, stepMs = 30, holdMs = 0 } = {}) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ ...p, id: 1 }] : [] });
  await send('touchStart', pts[0]);
  for (let s = 1; s < pts.length; s++)
    for (let i = 1; i <= steps; i++) {
      await send('touchMove', { x: pts[s - 1].x + ((pts[s].x - pts[s - 1].x) * i) / steps, y: pts[s - 1].y + ((pts[s].y - pts[s - 1].y) * i) / steps });
      await page.waitForTimeout(stepMs);
    }
  await page.waitForTimeout(holdMs);
  await send('touchEnd');
  await cdp.detach();
}
