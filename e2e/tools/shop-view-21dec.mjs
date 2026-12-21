// DEV: audit of the shop-like panels at 360x780 (scroll height, where the price sits). Usage: node e2e/tools/shop-view-21dec.mjs <tag> [season]
// Needs a dev server on PORT (npx vite client --port 5791). Shots go to OUT/<tag>-shop-*.png
import { chromium } from 'playwright';
const tag = process.argv[2] ?? 'before';
const PORT = process.env.PORT ?? '5791';
const OUT = process.env.OUT ?? 'test-results/shop';
import { mkdirSync } from 'node:fs';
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
await page.screenshot({ path: `${OUT}/${tag}-shop-00-tavern.png` });
const measure = (sel) => page.evaluate((s) => {
  const p = document.querySelector(s);
  if (!p || !p.offsetParent) return null;
  const body = p.querySelector('.panel-body') ?? p;
  const pr = p.getBoundingClientRect();
  const prices = [...p.querySelectorAll('.catalog-price, .price-tag, [class*=price]')].filter((e) => e.offsetParent).map((e) => Math.round(e.getBoundingClientRect().top));
  const buys = [...p.querySelectorAll('.shop-card-buy, button.primary')].filter((e) => e.offsetParent).map((e) => Math.round(e.getBoundingClientRect().top));
  return { panel: [Math.round(pr.top), Math.round(pr.height)], bodyClient: body.clientHeight, bodyScroll: body.scrollHeight, firstPriceTop: prices[0] ?? null, firstBuyTop: buys[0] ?? null, nPrices: prices.length };
}, sel);
const shot = async (n, sel) => { await page.waitForTimeout(900); console.log(n, JSON.stringify(await measure(sel))); await page.screenshot({ path: `${OUT}/${tag}-shop-${n}.png` }); };
// midwinter card
await page.evaluate(() => window.dispatchEvent(new CustomEvent('pb-hub-event', { detail: 'midwinter' })));
await shot('01-midwinter', '.midwinter-panel');
await page.keyboard.press('Escape');
// square stalls
await page.evaluate(() => window.__ph3d.places.square().enter());
await page.waitForFunction(() => window.__ph3d.places.square().inSquare, null, { timeout: 30000 });
await page.waitForTimeout(2500);
await page.keyboard.press('Escape');
await page.screenshot({ path: `${OUT}/${tag}-shop-02-square.png` });
let i = 3;
for (const id of ['seed_barrow', 'plank_peg', 'chip_chisel', 'loose_thread', 'square_anvil', 'odd_shelf', 'parcel_counter', 'hook_kettle', 'tinker_rack', 'bolt_bobbin', 'hoop_stave']) {
  await page.evaluate((s) => window.__ph3d.places.square().talk(s), id);
  await page.waitForFunction(() => document.querySelector('.stall-panel')?.offsetParent, null, { timeout: 25000 }).catch(() => {});
  await shot(`${String(i++).padStart(2, '0')}-stall-${id}`, '.stall-panel');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
}
// catalog: the corner button
const btns = await page.evaluate(() => [...document.querySelectorAll('#ui button')].filter((b) => b.offsetParent).map((b) => (b.getAttribute('aria-label') || b.textContent || '').trim().slice(0, 30)));
console.log('buttons', JSON.stringify(btns));
await browser.close();
