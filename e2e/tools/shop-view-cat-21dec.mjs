// DEV: audit of the Catalog (hub, tabs, packs) and trade at 360x780. Usage: node e2e/tools/shop-view-cat-21dec.mjs <tag>
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const tag = process.argv[2] ?? 'before';
const PORT = process.env.PORT ?? '5791';
const OUT = process.env.OUT ?? 'test-results/shop';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, deviceScaleFactor: 2 });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.error('pageerror', e.message));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&season=midwinter&stage=0`);
await page.waitForTimeout(3000);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
const open = page.locator('button:has-text("Open my tavern")').first();
if (await open.count()) await open.dispatchEvent('click');
await page.waitForTimeout(4000);
await page.screenshot({ path: `${OUT}/${tag}-shop-20-hud.png` });
const measure = (sel) => page.evaluate((s) => {
  const p = document.querySelector(s);
  if (!p || !p.offsetParent) return null;
  const body = p.querySelector('.panel-body') ?? p;
  const pr = p.getBoundingClientRect();
  const prices = [...p.querySelectorAll('.catalog-price, .price-tag, [class*=price]')].filter((e) => e.offsetParent).map((e) => Math.round(e.getBoundingClientRect().top));
  return { panel: [Math.round(pr.top), Math.round(pr.height)], bodyClient: body.clientHeight, bodyScroll: body.scrollHeight, firstPriceTop: prices[0] ?? null, nPrices: prices.length };
}, sel);
await page.locator('button[aria-label="Catalog"]').first().dispatchEvent('click');
await page.waitForTimeout(1200);
console.log('catalog', JSON.stringify(await measure('.catalog-panel')));
await page.screenshot({ path: `${OUT}/${tag}-shop-21-catalog.png` });
const tabs = await page.evaluate(() => [...document.querySelectorAll('.catalog-panel [role=tab], .catalog-panel .tab-strip button, .catalog-panel .hub-tile, .catalog-panel .hub-cards button')].map((b) => (b.getAttribute('aria-label') || b.textContent || '').trim().slice(0, 40)));
console.log('tabs', JSON.stringify(tabs));
let i = 22;
for (const t of tabs.slice(0, 8)) {
  const b = page.locator('.catalog-panel').getByText(t.split('\n')[0], { exact: false }).first();
  if (!(await b.count())) continue;
  await b.dispatchEvent('click').catch(() => {});
  await page.waitForTimeout(900);
  console.log(i, t, JSON.stringify(await measure('.catalog-panel')));
  await page.screenshot({ path: `${OUT}/${tag}-shop-${i++}-cat.png` });
  const back = page.locator('.catalog-panel button:has-text("Back"), .catalog-panel [aria-label*="Back"]').first();
  if (await back.count()) await back.dispatchEvent('click').catch(() => {});
  await page.waitForTimeout(500);
}
await browser.close();
