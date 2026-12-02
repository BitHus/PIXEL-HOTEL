// Doll polish r2, real tavern part 2: chair at the table, tray facing the camera, guests with the tavern OPEN. Desktop, A and C.
import { chromium } from 'playwright';
const out = process.argv[2];
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
const YAW = { down: 0, right: Math.PI / 2, up: Math.PI, left: -Math.PI / 2 };
for (const v of ['A', 'C']) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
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
  await page.evaluate(() => window.__ph3d.api.setTavernOpen(true));
  // Tray facing the camera, in the open floor.
  await page.evaluate(() => { const g = window.__ph3d; g.me.setTray(['root_ale', 'root_ale', 'root_ale']); g.me.c.face(0); });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/tav-${v}-d-tray.png` });
  await page.evaluate(() => window.__ph3d.me.setTray([]));
  await page.waitForTimeout(70000);
  const info = await page.evaluate(async (YAW) => {
    const g = window.__ph3d;
    for (const it of g.view.items.filter((i) => i.typeId === 'chair')) {
      const r = await g.api.sit(it.uid);
      if (!r) continue;
      g.me.c.pos = { ...r.seat };
      g.me.sit(r.seat, YAW[r.seat.facing], 0.52);
      return `chair ${r.seat.facing}`;
    }
    return 'no chair';
  }, YAW);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/tav-${v}-d-chair.png` });
  console.log(v, info);
  await ctx.close();
}
console.log('errors', errors.length, errors.slice(0, 4));
await browser.close();
