// 21 Dec look round, package A: the land at the tavern door and the title, one tag per run. Usage: node e2e/_lookstall21b.mjs <port> <outdir> <tag>
import { chromium } from 'playwright';
const [port, out, tag] = [process.argv[2], process.argv[3], process.argv[4]];
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [size, w, h, touch] of [['360', 360, 780, true], ['1280', 1280, 800, false]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${port}/three.html?e2e&stats&stage=0&hour=12`);
  await page.waitForTimeout(6000);
  await page.screenshot({ path: `${out}/stal-${tag}-title-${size}.png` });
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  const open = page.locator('button:has-text("Open my tavern")').first();
  if (await open.count()) await open.dispatchEvent('click');
  await page.waitForTimeout(5000);
  await page.evaluate(() => { void window.__ph3d.realm.askEnter(); });
  await page.waitForTimeout(2000);
  const ent = page.getByRole('button', { name: /Enter|Go|Visit/ }).first();
  if (await ent.count()) await ent.dispatchEvent('click');
  await page.waitForTimeout(9000);
  await page.keyboard.press('Escape');
  await page.screenshot({ path: `${out}/stal-${tag}-land-${size}.png` });
  await ctx.close();
}
await browser.close();
