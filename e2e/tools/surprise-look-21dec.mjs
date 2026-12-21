// DEV: the surprise ladder in the game at 360 x 780: a closed row per carrier and one opening. Usage: PORT=5877 OUT=<dir> node e2e/tools/surprise-look-21dec.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const PORT = process.env.PORT ?? '5877';
const OUT = process.env.OUT ?? 'test-results/surprise';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, deviceScaleFactor: 2 })).newPage();
page.on('pageerror', (e) => console.error('pageerror', e.message));
page.on('console', (m) => m.type() === 'error' && console.error('console', m.text().slice(0, 300)));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&stage=0`);
await page.waitForTimeout(3000);
const name = page.locator('input[type="text"], input:not([type])').first();
if (await name.count()) await name.fill('Tess');
const go = page.locator('button:has-text("Open my tavern")').first();
if (await go.count()) await go.dispatchEvent('click');
await page.waitForFunction(() => window.__ph3d?.surprise, null, { timeout: 60000 });
await page.waitForTimeout(4000);
for (const c of ['pouch', 'chest', 'geode']) {
  await page.evaluate((k) => window.__ph3d.surprise.testRow(k), c);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/row-${c}.png` });
}
await page.evaluate(() => window.__ph3d.surprise.testRow(null));
for (const [tier, source] of [['gold', 'fish_chest'], ['diamond', 'mine_pouch']]) {
  await page.evaluate(([t, s]) => window.__ph3d.surprise.test(t, s), [tier, source]);
  await page.waitForFunction(() => window.__ph3d.surprise.showing, null, { timeout: 20000 });
  for (let i = 0; i < 6; i++) await page.screenshot({ path: `${OUT}/open-${tier}-${i}.png` });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/open-${tier}-card.png` });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(800);
}
await browser.close();
