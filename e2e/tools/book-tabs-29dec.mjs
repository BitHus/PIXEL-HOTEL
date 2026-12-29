// DEV: every tab of the Book as it stands, 360 x 780 and 1280 x 800. Usage: PORT=5947 OUT=<dir> node e2e/tools/book-tabs-29dec.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const PORT = process.env.PORT ?? '5947', OUT = process.env.OUT ?? 'test-results/book-tabs';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
for (const [w, h, dpr] of [[360, 780, 2], [1280, 800, 1]]) {
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: w < 500 })).newPage();
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&stage=0`, { timeout: 120000 });
  const go = page.locator('button:has-text("Open my tavern")').first();
  await go.waitFor({ timeout: 120000 });
  const name = page.locator('input[type="text"], input:not([type])').first();
  if (await name.count()) await name.fill('Tess');
  await go.dispatchEvent('click');
  await page.waitForFunction(() => window.__ph3d?.surprise, null, { timeout: 90000 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => [...document.querySelectorAll('#ui button')].find((b) => /^Book/.test(b.title || b.getAttribute('aria-label') || b.textContent.trim())).click());
  await page.waitForTimeout(900);
  const tabs = page.locator('.book-panel .tab-btn');
  console.log(w, await tabs.evaluateAll((all) => all.map((b) => `${b.title} ${b.offsetHeight}`).join(', ')));
  const top = await page.locator('.book-panel .panel-tabs').boundingBox();
  for (let i = 0; i < await tabs.count(); i++) {
    await tabs.nth(i).evaluate((b) => b.click());
    await page.waitForTimeout(250);
    if (i === 6) await page.screenshot({ path: `${OUT}/tabs-${w}.png` });
    if (i % 2 === 0) await page.screenshot({ path: `${OUT}/tabs-${w}-${String(i).padStart(2, '0')}.png`, clip: { x: top.x, y: top.y, width: top.width, height: top.height + 4 } });
  }
}
await browser.close();
