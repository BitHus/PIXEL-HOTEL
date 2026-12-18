import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const base = process.argv[2];
const out = process.argv[3];
mkdirSync(out, { recursive: true });
const click = (page, src) => page.evaluate((s) => {
  const r = new RegExp(s, 'i');
  const all = [...document.querySelectorAll('#ui button')].filter((e) => e.getClientRects().length && r.test(`${e.getAttribute('aria-label') ?? ''} ${e.getAttribute('title') ?? ''} ${e.textContent ?? ''}`.trim()));
  const b = all.find((e) => e.checkVisibility({ opacityProperty: true })) ?? all[0];
  b?.click();
  return !!b;
}, src);
const tiles = (page) => page.evaluate(() => [...document.querySelectorAll('.gm3d-tile')].filter((b) => !b.hidden && b.style.display !== 'none').map((b) => b.dataset.tile).join(','));
const pins = (page) => page.evaluate(() => [...document.querySelectorAll('.tm-pin')].map((b) => b.getAttribute('aria-label')?.split('.')[0]).join(','));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const [w, h] of [[412, 915], [360, 780]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  await page.goto(`${base}/three.html?e2e&notitle`);
  await page.waitForTimeout(6000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (let i = 0; i < 5; i++) {
    const l = page.locator('button:visible').filter({ hasText: /Open my tavern|Next: your room|Thanks|Begin/i }).first();
    if (await l.count()) { await l.click(); await page.waitForTimeout(2500); }
  }
  await page.waitForTimeout(5000);
  const oldHand = await page.locator('.old-hand').count();
  await page.screenshot({ path: `${out}/${w}-hud-new.png` });
  await page.keyboard.press('Escape');
  await click(page, '^Menu'); await page.waitForTimeout(600);
  console.log(w, 'old-hand card', oldHand, 'menu new:', await tiles(page));
  await page.screenshot({ path: `${out}/${w}-menu-new.png` });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await click(page, '^Worlds'); await page.waitForTimeout(900);
  console.log(w, 'pins new:', await pins(page));
  await page.screenshot({ path: `${out}/${w}-worlds-new.png` });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.evaluate(() => { const a = window.__ph3d.api; a.state.tavern.renown = 300; a.state.player.level = 3; });
  await page.waitForTimeout(2500);
  await click(page, '^Worlds'); await page.waitForTimeout(900);
  console.log(w, 'pins at 300 lv3:', await pins(page));
  await page.screenshot({ path: `${out}/${w}-worlds-300.png` });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await click(page, '^Menu'); await page.waitForTimeout(600);
  console.log(w, 'menu at 300:', await tiles(page), errs.length ? `ERR ${errs.join(' | ')}` : '');
  await ctx.close();
}
await browser.close();
