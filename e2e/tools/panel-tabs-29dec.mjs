// DEV: the tab rows of Catalog, Workshop, Skills and Menu, 360 x 780 and 1280 x 800. Usage: PORT=5947 OUT=<dir> node e2e/tools/panel-tabs-29dec.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const PORT = process.env.PORT ?? '5947', OUT = process.env.OUT ?? 'test-results/panel-tabs';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
for (const [w, h, dpr] of [[360, 780, 2], [1280, 800, 1]]) {
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: w < 500 })).newPage();
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&stage=0&packsonly=0&shophub=0`, { timeout: 120000 });
  const go = page.locator('button:has-text("Open my tavern")').first();
  await go.waitFor({ timeout: 120000 });
  const name = page.locator('input[type="text"], input:not([type])').first();
  if (await name.count()) await name.fill('Tess');
  await go.dispatchEvent('click');
  await page.waitForFunction(() => window.__ph3d?.surprise, null, { timeout: 90000 });
  await page.waitForTimeout(2500);
  for (const [panel, cls] of [['catalog', 'catalog-panel'], ['workshop', 'workshop-panel'], ['skills', 'skills-panel'], ['menu', 'menu-panel']]) {
    await page.evaluate((n) => window.__ph3d.panels.show(n), panel);
    await page.waitForTimeout(900);
    const tabs = page.locator('#ui .panel:not([hidden]) > .panel-tabs .tab-btn');
    const n = await tabs.count();
    console.log(w, panel, n, await tabs.evaluateAll((all) => all.map((b) => `${b.title} ${b.offsetWidth}x${b.offsetHeight} ${b.querySelector('.px-art')?.clientWidth ?? '-'}`).join(', ')));
    if (!n) { await page.screenshot({ path: `${OUT}/${w}-${panel}-none.png` }); continue; }
    for (const i of [...new Set([0, n >> 1, n - 1])]) {
      await tabs.nth(i).evaluate((b) => b.click());
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${OUT}/${w}-${panel}-${i}.png` });
    }
  }
}
await browser.close();
