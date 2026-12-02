import { chromium } from 'playwright';
const port = process.argv[2] ?? '5291';
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--enable-unsafe-swiftshader', '--use-gl=swiftshader'] });
for (const [w, h, name] of [[360, 780, 'phone'], [780, 360, 'land'], [1280, 800, 'pc']]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 800 });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e`);
  await page.waitForTimeout(2500);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first(); if (await l.count()) await l.dispatchEvent('click'); await page.waitForTimeout(700);
  }
  await page.waitForTimeout(4000);
  await page.keyboard.press('v'); await page.keyboard.press('i'); await page.waitForTimeout(500);
  const n = await page.locator('.lantern-btn, .glass-btn').count();
  console.log(name, 'lantern pills:', n, 'errors:', errs.length, errs[0] ?? '');
  await page.screenshot({ path: `r3d9-shots/${name}.png` });
  await ctx.close();
}
await browser.close();
