// Clothing r1: the 3D character maker at phone size, one shot per tab. node e2e/_cloth1.mjs <outdir> <tag> [w] [h]  (ONE browser, own dev port)
import { chromium } from 'playwright';
const [out, tag, w = '360', h = '780'] = process.argv.slice(2);
const port = process.env.PORT ?? '5398';
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) }, deviceScaleFactor: 2, hasTouch: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(`http://localhost:${port}/three.html?notitle`);
await page.waitForSelector('.cm3d-tabs button', { timeout: 30000 });
await page.waitForTimeout(2500);
const tabs = await page.$$eval('.cm3d-tabs button', (b) => b.map((x) => x.textContent));
for (const [i, name] of tabs.entries()) {
  await page.locator('.cm3d-tabs button').nth(i).click();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/${tag}-${i}-${name}.png` });
}
console.log('tabs', tabs, 'errors', errors.length, errors.slice(0, 3));
await browser.close();
