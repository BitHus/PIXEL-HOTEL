// B0 probe: phone bag + hotbar with the 10 proef blocks. node e2e/_b0_bag.mjs port outdir tag
import { chromium } from 'playwright';
const [port = '5393', OUT = '.', tag = 'x'] = process.argv.slice(2);
const IDS = ['orange_glass', 'yellow_glass', 'hearthstar', 'planks', 'wicker', 'stone', 'cobblestone', 'blue_glass', 'obsidian', 'glowshroom'];
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
await ctx.routeWebSocket(/.*/, (ws) => ws.close());
await ctx.addInitScript(() => { localStorage.setItem('ph3d:updateLettersOff', '1'); });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
await page.goto(`http://localhost:${port}/three.html?e2e&square=0&stage=0&hour=12`);
await page.waitForTimeout(4000);
if (await page.getByLabel('Display name').count()) {
  await page.getByLabel('Display name').fill('Tess');
  await page.getByText('Open my tavern').click();
}
await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 60000 });
await page.waitForTimeout(5000);
await page.evaluate((ids) => {
  const p = window.__ph3d.api.state.player;
  ids.forEach((id, i) => { p.materials[id] = 3 + i * 7; });
  window.__ph3d.inventory?.refresh?.();
}, IDS);
await page.waitForTimeout(1500);
await page.evaluate(() => window.__ph3d.invDrawer.open?.());
await page.waitForTimeout(1500);
await page.screenshot({ path: `${OUT}/bag-${tag}.png` });
const cells = await page.$$('#ui .inv3d-grid .slot.inv3d-cell');
for (const c of cells) {
  const t = await c.getAttribute('aria-label');
  if (t && /glass|hearthstar|planks|wicker/i.test(t)) { await c.tap().catch(() => {}); await page.waitForTimeout(250); }
}
await page.evaluate(() => window.__ph3d.invDrawer.close?.());
await page.waitForTimeout(1200);
await page.screenshot({ path: `${OUT}/hotbar-${tag}.png` });
console.log(tag, 'cells', cells.length, 'errs', errs.slice(0, 2).join('|'));
await b.close();
