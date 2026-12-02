// Doll polish r2: the REAL game tavern, doll A and C: the player on a bar stool, then on a chair at the table, then guests
// seated (marker heights), desktop + phone. ONE browser, one tab at a time. node e2e/tools/doll5.mjs <outdir>
import { chromium } from 'playwright';
const out = process.argv[2];
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
const YAW = { down: 0, right: Math.PI / 2, up: Math.PI, left: -Math.PI / 2 };
for (const v of ['A', 'C']) {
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
    for (const [kind, type] of [['stool', 'bar_stool'], ['chair', 'chair']]) {
      const info = await page.evaluate(async ([type, YAW]) => {
        const g = window.__ph3d;
        const it = g.view.items.find((i) => i.typeId === type);
        if (!it) return 'no ' + type;
        const r = await g.api.sit(it.uid);
        if (!r) return 'refused';
        g.me.c.pos = { ...r.seat };
        g.me.sit(r.seat, YAW[r.seat.facing], type === 'bar_stool' ? 0.68 : 0.52);
        return `${type} ${r.seat.facing}`;
      }, [type, YAW]);
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${out}/tav-${v}-${name}-${kind}.png` });
      console.log(v, name, kind, info);
    }
    await page.evaluate(() => { const g = window.__ph3d; g.me.c.seated = false; g.me.setTray(['root_ale', 'root_ale', 'root_ale']); });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${out}/tav-${v}-${name}-tray.png` });
    if (name === 'd') {
      await page.evaluate(() => window.__ph3d.me.setTray([]));
      await page.waitForTimeout(65000);
      await page.screenshot({ path: `${out}/tav-${v}-${name}-guests.png` });
    }
    await ctx.close();
  }
}
console.log('errors', errors.length, errors.slice(0, 4));
await browser.close();
