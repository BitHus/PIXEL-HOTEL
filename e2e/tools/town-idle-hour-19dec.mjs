// TOWN 19 DEC B look check: the castle square at dusk (?hour=19.7), townsfolk idle bubbles; 412x915 + 360x780.
// Usage: node e2e/tools/town-idle-hour-19dec.mjs <port> <outdir>   (dev server: npx vite --port <port> in client/)
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5293';
const out = process.argv[3] ?? 'test-results/town-idle-hour';
const url = `http://localhost:${port}/three.html?notitle&e2e&stage=0&hour=19.7`;
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [name, w, h] of [['p412', 412, 915], ['p360', 360, 780]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(url);
  await page.waitForTimeout(3000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  const open = page.locator('button:has-text("Open my tavern")').first();
  if (await open.count()) await open.dispatchEvent('click');
  await page.waitForTimeout(4000);
  await page.evaluate(() => window.__ph3d.places.square().enter());
  await page.waitForFunction(() => window.__ph3d.places.square().inSquare, null, { timeout: 30000 });
  await page.keyboard.press('Escape');
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(8000);
    await page.screenshot({ path: `${out}/${name}-dusk-${i}.png` });
  }
  console.log(name, 'errors', errors.length, errors.slice(0, 3));
  await ctx.close();
}
await browser.close();
