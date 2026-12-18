import { chromium } from 'playwright';
export const OUT = process.env.SHOTS || 'docs/art-sheets/land-19dec';
export async function boot(b, W, H, PORT, extra = '', mut = null) {
  const log = [];
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => log.push('pageerror ' + String(e).slice(0, 200)));
  page.on('console', (m) => m.type() === 'error' && log.push('console ' + m.text().slice(0, 160)));
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  const base = `http://127.0.0.1:${PORT}/three.html?notitle&e2e&stage=0${extra}`;
  await page.goto(base, { timeout: 240000, waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first(); if (await l.count()) await l.click().catch(() => {}); await page.waitForTimeout(900);
  }
  await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
  await page.waitForTimeout(3000);
  if (mut) {
    await page.evaluate(mut);
    await page.goto(base, { timeout: 240000, waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
    await page.waitForTimeout(5000);
  }
  const dismiss = async () => { for (const t of ['Continue', 'Thanks', 'Got it', 'OK']) { const l = page.locator(`button:visible:has-text("${t}")`).first(); if (await l.count()) { await l.tap().catch(() => {}); await page.waitForTimeout(600); } } };
  if (!process.env.NODISMISS) await dismiss();
  return { ctx, page, log, shot: (n) => page.screenshot({ path: `${OUT}/${W}-${n}.png` }), dismiss };
}
export const LEVEL = () => { const k = Object.keys(localStorage).find((x) => x.startsWith('ph3d:') && /save\.v\d+$/.test(x)); const j = JSON.parse(localStorage.getItem(k)); j.state.player.level = 12; j.state.player.xp = 99999; localStorage.setItem(k, JSON.stringify(j)); };
