// UPDATE LETTER R1 shots (ui 3 Dec, FIXLIST O24): sealed envelope, open card (long), Past letters, a short past letter, at 360x780 + 412x915.
// One browser, one tab at a time. Usage: node e2e/tools/letter-r1.mjs <port> <outdir>
import { chromium } from 'playwright';
const port = process.argv[2] ?? '5461';
const out = process.argv[3] ?? 'test-results/letter-r1';
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [name, w, h] of [['360', 360, 780], ['412', 412, 915]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e`);
  await page.waitForTimeout(2500);
  const click = async (sel) => { const l = page.locator(sel).first(); if (await l.count()) await l.dispatchEvent('click'); await page.waitForTimeout(700); };
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  await click('button:has-text("Next: your room")');
  await click('button:has-text("Open my tavern")');
  await page.waitForTimeout(4000);
  const S = (n) => page.screenshot({ path: `${out}/${name}-${n}.png` });
  await S('1-sealed');
  await click('.letter-env');
  await page.waitForTimeout(400);
  await S('2-open');
  const rect = async (sel) => page.locator(sel).first().evaluate((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; }).catch(() => null);
  console.log(name, 'card', await rect('.letter-card'), 'close', await rect('.letter-close'));
  await click('.letter-link');
  await S('3-bundle');
  await click('.letter-old >> nth=-1');
  await S('4-short');
  await click('.letter-close');
  await S('5-closed');
  console.log(name, 'errors', errors);
  await ctx.close();
}
await browser.close();
