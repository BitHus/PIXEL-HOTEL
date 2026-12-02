// Doll tavern shots: node e2e/_doll2.mjs <outdir>   (ONE browser, one tab at a time)
import { chromium } from 'playwright';
const out = process.argv[2];
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
for (const v of ['off', 'A', 'B', 'C']) {
  for (const [name, w, h] of [['d', 1280, 800], ['p', 390, 800]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: name === 'p', deviceScaleFactor: name === 'p' ? 2 : 1 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(v + String(e)));
    page.on('console', (m) => m.type() === 'error' && errors.push(v + m.text()));
    await page.routeWebSocket(/.*/, () => {});
    await page.goto(`http://localhost:5391/three.html?notitle&e2e&doll=${v}`);
    await page.waitForTimeout(2500);
    const nm = page.locator('input[type="text"], input:not([type])').first();
    if (await nm.count()) await nm.fill('Tess');
    for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
      const l = page.locator(sel).first();
      if (await l.count()) await l.dispatchEvent('click');
      await page.waitForTimeout(700);
    }
    await page.waitForTimeout(4500);
    await page.screenshot({ path: `${out}/tav-${v}-${name}-0.png` });
    const info = await page.evaluate(() => {
      const g = window.__ph3d;
      try { g.me.setTray(['root_ale', 'root_ale']); g.me.c.carry(true); } catch (e) { return String(e); }
      return 'tray';
    });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${out}/tav-${v}-${name}-tray.png` });
    if (name === 'd' && (v === 'A' || v === 'off')) {
      await page.evaluate(() => { const g = window.__ph3d; g.me.setTray([]); g.me.c.carry(false); });
      await page.waitForTimeout(65000);
      await page.screenshot({ path: `${out}/tav-${v}-${name}-guests.png` });
    }
    console.log(v, name, info);
    await ctx.close();
  }
}
console.log('errors', errors.length, errors.slice(0, 4));
await browser.close();
