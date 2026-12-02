// H1 travel map screenshots (ui worker, 2 Dec): usage node e2e/tools/r3d7travel.mjs <port> <outdir>
import { chromium } from 'playwright';
const port = process.argv[2] ?? '5217';
const out = process.argv[3] ?? 'r3d7-shots';
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const sizes = [['360x780', 360, 780, true], ['780x360', 780, 360, true], ['1280x800', 1280, 800, false]];
for (const mode of ['', '&world=one']) {
  for (const [name, w, h, touch] of sizes) {
    if (mode && name !== '360x780') continue;
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.routeWebSocket(/.*/, () => {});
    await page.goto(`http://localhost:${port}/three.html?notitle&e2e${mode}`);
    await page.waitForTimeout(2500);
    const click = async (sel) => { const l = page.locator(sel).first(); if (await l.count()) await l.dispatchEvent('click'); await page.waitForTimeout(700); };
    const nm = page.locator('input[type="text"], input:not([type])').first();
    if (await nm.count()) await nm.fill('Tess');
    await click('button:has-text("Next: your room")');
    await click('button:has-text("Open my tavern")');
    await page.waitForTimeout(3000);
    const tag = `${name}${mode ? '-one' : ''}`;
    await click('button[title*="Worlds"], button[aria-label*="Worlds"], button:has-text("Worlds")');
    await page.waitForTimeout(600);
    console.log(tag, 'panel', await page.locator('.travel-map:not([hidden])').count(), 'pins', await page.locator('.tm-pin').count());
    await page.screenshot({ path: `${out}/travel-map-${tag}.png` });
    if (!mode) {
      await click('.tm-tab:has-text("Rooms")');
      await page.screenshot({ path: `${out}/travel-rooms-${tag}.png` });
    }
    // min touch size
    const small = await page.evaluate(() => [...document.querySelectorAll('.travel-map button, .travel-map input')].filter((b) => b.offsetParent && (b.getBoundingClientRect().height < 43.5 || b.getBoundingClientRect().width < 43.5)).map((b) => b.className));
    console.log(tag, 'small targets', JSON.stringify(small), 'errors', errors.join('|').slice(0, 200));
    await ctx.close();
  }
}
await browser.close();
