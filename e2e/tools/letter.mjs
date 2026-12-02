// UPDATE LETTER shots (coder 3 Dec): bird, sealed letter, open card, past letters at 4 sizes. Usage: node e2e/tools/letter.mjs <port> <outdir>
import { chromium } from 'playwright';
const port = process.argv[2] ?? '5231';
const out = process.argv[3] ?? 'test-results/letter';
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [name, w, h, touch] of [['p360', 360, 780, true], ['p412', 412, 915, true], ['l780', 780, 360, true], ['d1280', 1280, 800, false]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e`);
  await page.waitForTimeout(2500);
  const click = async (sel) => { const l = page.locator(sel).first(); if (await l.count()) await l.dispatchEvent('click'); await page.waitForTimeout(700); };
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  await click('button:has-text("Next: your room")');
  await click('button:has-text("Open my tavern")');
  await page.waitForTimeout(1500);
  const S = (n) => page.screenshot({ path: `${out}/${name}-${n}.png` });
  await S('1-bird');
  await page.waitForTimeout(1500);
  await S('2-sealed');
  await click('.letter-env');
  await page.waitForTimeout(500);
  await S('3-open');
  await click('.letter-link');
  await S('4-bundle');
  await click('.letter-old >> nth=0');
  await S('5-past');
  const vis = await page.locator('.letter-close').evaluate((e) => { const r = e.getBoundingClientRect(); return [r.top, r.bottom, r.height]; });
  console.log(name, 'close rect', vis, 'viewport h', h, 'errors', errors);
  await click('.letter-close');
  await page.waitForTimeout(500);
  await S('6-closed');
  await ctx.close();
}
await browser.close();
