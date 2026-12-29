// DEV: every species in the Fish Book's big view on one sheet: side, head on, from above. Usage: PORT=5947 OUT=<dir> node e2e/tools/fish-book-all-29dec.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const PORT = process.env.PORT ?? '5947';
const OUT = process.env.OUT ?? 'test-results/fish-book';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 360, height: 780 } })).newPage();
page.on('pageerror', (e) => console.error('pageerror', e.message));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&stage=0`, { timeout: 120000 });
const go = page.locator('button:has-text("Open my tavern")').first();
await go.waitFor({ timeout: 120000 });
const name = page.locator('input[type="text"], input:not([type])').first();
if (await name.count()) await name.fill('Tess');
await go.dispatchEvent('click');
await page.waitForFunction(() => window.__ph3d?.surprise, null, { timeout: 90000 });
await page.evaluate(async () => {
  const { createFishViewer } = await import('/src/three/game/fishViewer3d.ts');
  const { FISH_MODEL_IDS } = await import('/src/three/fx/fishModels3d.ts');
  const v = createFishViewer();
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:20px;top:100px;width:303px;height:296px;z-index:99999;background:#1f6aa5';
  document.body.append(host);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  window.fishIds = [...FISH_MODEL_IDS];
  window.fishDo = async (id) => { await v.show(host, id, 'real', true); const c = host.querySelector('canvas'); c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'; await wait(1300); return c; };
  window.fishKey = async (k, n) => { for (let i = 0; i < n; i++) host.querySelector('canvas').dispatchEvent(new KeyboardEvent('keydown', { key: k })); await wait(1000); };
});
const clip = { x: 20, y: 100, width: 303, height: 296 };
const ids = await page.evaluate(() => window.fishIds);
for (const id of ids) {
  await page.evaluate((i) => window.fishDo(i).then(() => 0), id);
  await page.screenshot({ path: `${OUT}/all-${id}-0.png`, clip });
  await page.evaluate(() => window.fishKey('ArrowRight', 2)); await page.screenshot({ path: `${OUT}/all-${id}-1.png`, clip });
  await page.evaluate(() => window.fishKey('ArrowDown', 3)); await page.screenshot({ path: `${OUT}/all-${id}-2.png`, clip });
}
console.log('species', ids.length);
await browser.close();
