// RB4 JEWEL PLINTH: a plinth placed in the TAVERN through the real GameAPI, a jewel put on it (setShown), shot in the 3D game (day, close,
// night) and its panel. Usage: node e2e/tools/jewel-plinth-19dec.mjs <outPrefix> [port] [width] [height]
import { chromium } from 'playwright';
const out = process.argv[2];
const port = process.argv[3] ?? '5391';
const W = Number(process.argv[4] ?? 412), H = Number(process.argv[5] ?? 915);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&square=0`);
await page.waitForTimeout(3000);
const nm = page.locator('input[type="text"], input:not([type])').first();
if ((await nm.count()) && (await nm.isVisible())) await nm.fill('Tess');
for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
  await page.waitForTimeout(800);
}
await page.waitForTimeout(6000);
const res = await page.evaluate(async () => {
  const a = window.__ph3d.api;
  const st = a.state;
  const room = st.rooms.find((r) => r.id === st.tavern.roomId);
  st.player.materials = { ...st.player.materials, sunvault: 1, stillfrost: 1 };
  const uid = st.nextUid++;
  st.items.push({ uid, typeId: 'jewel_plinth', ownerId: st.player.id, roomId: null, x: 0, y: 0, facing: 'down', onItemUid: null });
  const me = window.__ph3d.me.c.root.position;
  const spots = [];
  for (let yy = 16; yy <= room.h; yy += 16) for (let xx = 16; xx < room.w; xx += 16) spots.push([xx, yy]);
  const cx = me.x * 32, cz = me.z * 32;
  spots.sort((p, q) => Math.hypot(p[0] - cx - 64, p[1] - cz + 48) - Math.hypot(q[0] - cx - 64, q[1] - cz + 48));
  let ok = false;
  for (const [xx, yy] of spots) { ok = (await a.placeItem(uid, { center: { x: xx, y: yy }, facing: 'down', snap: true }).catch(() => null)) !== null; if (ok) break; }
  const it = a.state.items.find((i) => i.uid === uid);
  const shown = await a.setShown(uid, 0, 'sunvault');
  const bad = await a.setShown(uid, 0, 'wood');
  window.__plinth = uid;
  return [`placed ${it?.roomId !== null ? `${it.x},${it.y}` : 'NO'}`, `shown ${shown ? 'ok' : 'NO'}`, `wood refused ${bad === null}`, `bag sunvault ${a.state.player.materials.sunvault ?? 0}`, `me ${cx.toFixed(0)},${cz.toFixed(0)}`];
});
console.log(res.join(' | '));
await page.evaluate(() => { const a = window.__ph3d.api; a.save?.(); a.flushSave?.(); });
await page.waitForTimeout(800);
// Reload: the room view is built from the saved state (the direct API calls above did not go through the client's own wiring).
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&square=0`);
await page.waitForTimeout(3000);
for (const sel of ['button:has-text("Continue")', 'button:has-text("Open my tavern")']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
  await page.waitForTimeout(800);
}
await page.waitForTimeout(6000);
await page.evaluate(() => { window.__plinth = window.__ph3d.api.state.items.find((i) => i.typeId === 'jewel_plinth')?.uid; });
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}-day.png` });
await page.mouse.move(W / 2, H * 0.4);
for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, -240); await page.waitForTimeout(120); }
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}-close.png` });
await page.waitForTimeout(1000);
await page.screenshot({ path: `${out}-close2.png` });
await page.evaluate(() => window.__ph3d.stage.setNight?.(true));
await page.waitForTimeout(1200);
await page.screenshot({ path: `${out}-night.png` });
await page.evaluate(() => window.__ph3d.stage.setNight?.(false));
await page.evaluate(() => window.__ph3d.showcase.open(window.__plinth));
await page.waitForTimeout(900);
await page.screenshot({ path: `${out}-panel.png` });
console.log('things', await page.evaluate(() => window.__ph3d.stage.scene.getObjectByName('showcase-things')?.children.length));
if (errors.length) console.log('errors', errors.slice(0, 3).join(' | '));
await browser.close();
