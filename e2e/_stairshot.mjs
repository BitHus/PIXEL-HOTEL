// Stair set pieces look (STYLE slice 8): fresh save, set the pieces next to the avatar, shots at 360x780 and 1280x800.
// Usage: node e2e/_stairshot.mjs <port> <outdir>
import { chromium } from 'playwright';
const port = process.argv[2] ?? '5199';
const out = process.argv[3] ?? 'test-results/stair';
const url = `http://localhost:${port}/three.html?notitle&e2e`;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [name, w, h] of [['phone', 360, 780], ['desk', 1280, 800]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: name === 'phone', deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(url);
  await page.waitForTimeout(2500);
  const click = async (sel) => { const l = page.locator(sel).first(); if (await l.count()) await l.dispatchEvent('click'); await page.waitForTimeout(700); };
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  await click('button:has-text("Next: your room")');
  await click('button:has-text("Open my tavern")');
  await page.waitForTimeout(4000);
  const info = await page.evaluate(() => {
    const g = window.__ph3d;
    const v = g.view;
    const base = v.items[0];
    const ox = 352, oy = 416;
    const c = { room: v.room.w, h: v.room.h, items: v.items.map((i) => `${i.typeId}@${i.x},${i.y}`).join(' ') };
    const mk = (uid, typeId, dx, dy, facing = 'down') => ({ uid, typeId, ownerId: base.ownerId, roomId: v.room.id, x: ox + dx, y: oy + dy, facing, onItemUid: null });
    const extra = [
      mk(9001, 'stair_runner', -64, -32), mk(9002, 'stair_runner', -64, 48),
      mk(9003, 'brass_post', 0, -32), mk(9004, 'brass_post', 0, 32),
      mk(9010, 'brass_wall_lantern', -192, -352), mk(9011, 'brass_wall_lantern', -128, -352), mk(9005, 'step_block', 64, -32), mk(9006, 'step_block', 64, 0), mk(9007, 'step_block', 96, 0), mk(9008, 'step_block', 128, 0, 'right'),
    ];
    v.setItems([...v.items, ...extra]);
    return { ox, oy, n: v.items.length, c };
  });
  console.log(name, JSON.stringify(info));
  await page.waitForTimeout(800); await page.screenshot({ path: `${out}/stair-${name}-wide.png` });
  await page.mouse.move(w / 2, h / 2); for (let k = 0; k < 4; k++) await page.mouse.wheel(0, -300);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/stair-${name}.png` });
  console.log(name, 'errors:', errors.slice(0, 5));
  await ctx.close();
}
await browser.close();
