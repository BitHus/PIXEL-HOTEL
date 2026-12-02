// CODE HEALTH 4+5 smoke: 3D page boots, a few seconds of tavern, 0 console errors. Usage: node e2e/_ch45smoke.mjs <port>
import { chromium } from 'playwright';
const port = process.argv[2] ?? '5301';
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 360, height: 780 } })).newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${port}/three.html?notitle&e2e`);
await page.waitForTimeout(2500);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (const t of ['Next: your room', 'Open my tavern']) {
  const l = page.locator(`button:has-text("${t}")`).first();
  if (await l.count()) await l.dispatchEvent('click');
  await page.waitForTimeout(700);
}
await page.waitForTimeout(6000);
console.log('canvas', await page.locator('canvas').count(), 'errors', JSON.stringify(errors));
await browser.close();
process.exit(errors.length ? 1 : 0);
