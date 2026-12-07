// L5 check tool (node e2e/tools/tavern-perf-edit.mjs <port>): move, pick up and place furniture in the lite-merged tavern and check the merged batch follows (numbers + shots).
import { chromium } from 'playwright';
const port = process.argv[2] ?? '5353';
const out = 'docs/art-sheets/tavern-perf';
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, hasTouch: true });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&world=one&square=0`);
await page.waitForTimeout(3500);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) { const l = page.locator(sel).first(); if (await l.count()) await l.dispatchEvent('click'); await page.waitForTimeout(800); }
await page.waitForFunction(() => window.__ph3d?.view?.room?.kind === 'shop' && window.__ph3d.view.models.size > 5, null, { timeout: 40000 });
await page.waitForTimeout(3000);
await page.evaluate(() => { const g = window.__ph3d; g.rig.resetYaw(); g.rig.jumpTo({ x: g.view.room.w / 64, z: g.view.room.h / 64 }); g.rig.snapNow(); });
await page.addStyleTag({ content: '.guide-card,.guide3d,.toast,.place-ribbon{display:none!important}' });
await page.waitForTimeout(800);
const state = () => page.evaluate(() => {
  const v = window.__ph3d.view; let tris = 0, meshes = 0, proxies = 0;
  for (const b of [v.batchFloor, v.batchTall, ...Object.values(v.batchWall)]) b.traverse((o) => { if (o.isMesh) { meshes++; if (o.userData.shadowProxy) proxies++; tris += (o.geometry.attributes.position.count) / 3; } });
  const chairs = v.items.filter((i) => i.typeId === 'chair');
  return { tris: Math.round(tris), meshes, proxies, chairs: chairs.map((c) => `${c.uid}@${c.x},${c.y}`).join(' ') };
});
const log = async (label) => console.log(label, JSON.stringify(await state()));
await log('start');
await page.screenshot({ path: `${out}/edit-0-start.png` });
// MOVE: the table group's first chair, tried at a few offsets until the rules accept one.
const moved = await page.evaluate(async () => {
  const g = window.__ph3d; const v = g.view;
  const c = v.items.find((i) => i.typeId === 'chair');
  for (const [dx, dy] of [[64, 96], [96, 128], [128, 160], [0, 160], [160, 64], [-64, 160]]) {
    const next = await g.api.moveItem(c.uid, { center: { x: c.x + dx, y: c.y + dy - 16 }, facing: c.facing, snap: true });
    if (next) { v.setItems(next); return { uid: c.uid, from: [c.x, c.y], to: next.find((i) => i.uid === c.uid) && [next.find((i) => i.uid === c.uid).x, next.find((i) => i.uid === c.uid).y] }; }
  }
  return null;
});
console.log('move', JSON.stringify(moved));
await page.waitForTimeout(500);
await log('after move');
await page.screenshot({ path: `${out}/edit-1-moved.png` });
const picked = await page.evaluate(async (uid) => { const g = window.__ph3d; const next = await g.api.pickUpItem(uid); if (next) g.view.setItems(next); return !!next; }, moved.uid);
console.log('pickup', picked);
await page.waitForTimeout(500);
await log('after pickup');
await page.screenshot({ path: `${out}/edit-2-picked.png` });
const placed = await page.evaluate(async ([uid, x, y]) => { const g = window.__ph3d; const next = await g.api.placeItem(uid, { center: { x, y: y - 16 }, facing: 'down', snap: true }); if (next) g.view.setItems(next); return !!next; }, [moved.uid, moved.to[0], moved.to[1]]);
console.log('place', placed);
await page.waitForTimeout(500);
await log('after place');
await page.screenshot({ path: `${out}/edit-3-placed.png` });
console.log('errors', errs.length, errs[0] ?? '');
await browser.close();
