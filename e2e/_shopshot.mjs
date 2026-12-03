// SHOP ART (artist, 2 Dec): headless shots of every catalog surface at 360x780 and 412x915.
// Usage: node e2e/_shopshot.mjs <port> <outdir> <tag>   (dev server: npm run dev -w client -- --port <port>)
import { chromium } from 'playwright';
const port = process.argv[2] ?? '5291';
const out = process.argv[3] ?? 'test-results/shop';
const tag = process.argv[4] ?? 'before';
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
for (const [w, h] of [[360, 780], [412, 915]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e`);
  await page.waitForTimeout(2500);
  const click = async (sel, wait = 600) => { const l = page.locator(sel).first(); if (await l.count()) await l.dispatchEvent('click'); await page.waitForTimeout(wait); };
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  await click('button:has-text("Next: your room")');
  await click('button:has-text("Open my tavern")', 4000);
  // Plenty of gems so cards show their Buy state (state only in this headless page).
  await page.evaluate(() => { try { const g = window.__ph3d; const p = g?.api?.state?.player ?? g?.api?.s?.player; if (p) p.wallet.gems = 400; } catch {} });
  const S = (n) => page.screenshot({ path: `${out}/${tag}-${w}-${n}.png` });
  await click('#ui button[aria-label^="Catalog"]', 900);
  for (const t of ['Home', 'Tavern', 'Decor', 'Blocks', 'Seeds', 'Clothes', 'Packs']) {
    await click(`#ui .catalog-panel .tab-btn[title="${t}"]`, 500);
    await S(`tab-${t.toLowerCase()}`);
  }
  // Pack card scrolled to its odds.
  await page.evaluate(() => { const b = document.querySelector('#ui .catalog-panel .panel-body, #ui .catalog-panel .body'); const c = document.querySelectorAll('#ui .pack-card')[1]; c?.scrollIntoView(); });
  await page.waitForTimeout(300);
  await S('packs-2');
  await click(`#ui .catalog-panel .tab-btn[title="Home"]`, 400);
  await click('#ui .catalog-panel .shop-card', 700);
  await S('confirm');
  await page.keyboard.press('Escape');
  await ctx.close();
}
await browser.close();
console.log('errors', errors.length, errors.slice(0, 5).join('\n'));
