// HUD 28 DEC: the tavern HUD as it is, and the same picture without the top right parts (the base for mockups). node e2e/tools/hud-shots-28dec.mjs <port> <outDir>
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const [PORT, OUT] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const [W, H, dpr] of [[360, 780, 2], [1280, 800, 1]]) {
  const phone = W < 700;
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: dpr, hasTouch: phone, isMobile: phone, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  await page.routeWebSocket(/ws|socket/, () => {});
  await page.addInitScript(() => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
  });
  await page.goto(`http://127.0.0.1:${PORT}/three.html?notitle&e2e&stage=0&hour=19`, { timeout: 120000 });
  const go = page.locator('button:has-text("Open my tavern")').first();
  await go.waitFor({ timeout: 120000 });
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  await page.waitForTimeout(500);
  await go.dispatchEvent('click');
  await page.waitForFunction(() => window.__ph3d?.view?.room?.kind === 'shop', null, { timeout: 120000 });
  await page.waitForTimeout(9000);
  await page.screenshot({ path: `${OUT}/${W}-now.png` });
  const parts = await page.evaluate(() => [...document.querySelectorAll('.hud3d-info, .hud3d-top > *, .hud3d-signwrap > *, .hud3d-col, .hud3d-col > *, .rot3d, .mw-pill, .hotbar, .ch3d-handle, .orders-strip, #ui > *')].filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getBoundingClientRect().width).map((e) => { const r = e.getBoundingClientRect(); return `${e.tagName}.${e.className} "${e.getAttribute('aria-label') ?? ''}" ${[r.left, r.top, r.width, r.height].map(Math.round)}`; }));
  writeFileSync(`${OUT}/${W}-parts.txt`, parts.join('\n'));
  await page.addStyleTag({ content: '#ui#ui .hud3d-top, #ui#ui .hud3d-col, #ui#ui .mw-pill { visibility: hidden !important; } #ui#ui .hud3d-top *, #ui#ui .hud3d-col * { visibility: hidden !important; }' });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/${W}-bare.png` });
  await page.addStyleTag({ content: '.hud3d-top .gm3d-btn { visibility: visible !important; }' });
  await page.locator('.gm3d-btn').first().dispatchEvent('click');
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/${W}-menu.png` });
  await ctx.close();
}
await b.close();
