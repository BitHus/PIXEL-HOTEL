// DEV: GEM 22 DEC look: the HUD gem pill, a catalog page with its price pills and one buy card at phone size.
// Usage: PORT=5861 OUT=<folder> node e2e/tools/gem-22dec.mjs <tag>   (a dev server must run on PORT; ONE headless browser)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const tag = process.argv[2] ?? 'after';
const PORT = process.env.PORT ?? '5861';
const OUT = process.env.OUT ?? 'test-results/gem-22dec';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, deviceScaleFactor: 2 });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.error('pageerror', e.message));
await page.routeWebSocket(/.*/, () => {});
try {
  await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&stage=0`);
  await page.waitForFunction(() => window.__ph3d || document.querySelector('input'), null, { timeout: 120000 });
  await page.waitForTimeout(3000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  const open = page.locator('button:has-text("Open my tavern")').first();
  if (await open.count()) await open.dispatchEvent('click');
  await page.waitForFunction(() => window.__ph3d?.places, null, { timeout: 120000 });
  await page.waitForTimeout(6000);
  const shot = async (n, clip) => {
    await page.waitForTimeout(700);
    await page.addStyleTag({ content: '#graphics-paused { display: none !important; }' });
    await page.screenshot({ path: `${OUT}/${tag}-${n}.png`, clip });
  };
  await shot('01-hud');
  await shot('02-hud-top', { x: 0, y: 0, width: 360, height: 64 });
  const box = await page.evaluate(() => { const r = document.querySelector('.hud3d-gems').getBoundingClientRect(); const s = document.querySelector('.hud3d-sign')?.getBoundingClientRect(); const m = document.querySelector('.gm3d-btn')?.getBoundingClientRect(); return { pill: [r.left, r.right, r.height], signRight: s?.right, menuLeft: m?.left }; });
  console.log('pill', JSON.stringify(box));
  await page.evaluate(() => document.querySelector('button[aria-label="Catalog"]')?.click());
  await page.waitForTimeout(800);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('catalog-tab', { detail: 'shop' })));
  await page.waitForTimeout(700);
  await page.evaluate(() => { if (!document.querySelector('.catalog-panel .hub-card')) document.querySelector('.catalog-panel .hub-tile')?.click(); });
  await page.waitForTimeout(500);
  await page.evaluate(() => document.querySelector('.catalog-panel .hub-card:not(.owned)')?.click());
  await shot('03-catalog');
  await page.evaluate(() => { const b = document.querySelector('.catalog-panel .hub-info-act'); if (b) { b.disabled = false; b.click(); } });
  await page.waitForSelector('.confirm-panel', { timeout: 5000 }).catch(() => console.log('NO CONFIRM CARD'));
  await shot('04-buy-card');
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('catalog-tab', { detail: 'packs' })));
} finally {
  await browser.close();
}
