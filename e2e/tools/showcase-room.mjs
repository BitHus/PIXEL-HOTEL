// C5 SHOWCASE: a Curio Shelf (3 bag things) and a Best-Catch Plaque (a fish record) hung in the SUITE through the real GameAPI, shot in the
// 3D game (day, night, close) and both panels. Usage: node e2e/tools/showcase-room.mjs <outPrefix> [port] [width] [height]
import { chromium } from 'playwright';
const out = process.argv[2];
const port = process.argv[3] ?? '5307';
const W = Number(process.argv[4] ?? 412), H = Number(process.argv[5] ?? 915);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
const open = async () => {
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&square=0`);
  await page.waitForTimeout(3000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if ((await nm.count()) && (await nm.isVisible())) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.dispatchEvent('click');
    await page.waitForTimeout(800);
  }
  await page.waitForTimeout(5000);
};
await open();
const res = await page.evaluate(async () => {
  const a = window.__ph3d.api;
  const hotel = a.state.rooms.find((r) => r.kind === 'hotel');
  await a.enterRoom(hotel.id).catch(() => null);
  const st = a.state;
  st.player.materials = { ...st.player.materials, pearl: 2, crystal: 1, glass: 3 };
  st.player.fishRecords = { ...(st.player.fishRecords ?? {}), mudfin: { cm: 17, g: 0, at: 1 }, reed_minnow: { cm: 11, g: 0, at: 2 } };
  const log = [];
  const uids = {};
  for (const [typeId, x] of [['curio_shelf', 80], ['best_catch_plaque', 200]]) {
    const cur = a.state; // a commit makes a new state object
    const uid = cur.nextUid++;
    cur.items.push({ uid, typeId, ownerId: cur.player.id, roomId: null, x: 0, y: 0, facing: 'down', onItemUid: null });
    const spots = [];
    for (let yy = -8; yy <= hotel.h; yy += 16) for (let xx = 16; xx < hotel.w; xx += 8) spots.push([xx, yy]);
    spots.sort((p, q) => Math.hypot(p[0] - x, p[1] + 24) - Math.hypot(q[0] - x, q[1] + 24));
    let ok = false;
    for (const [xx, yy] of spots) { ok = (await a.placeItem(uid, { center: { x: xx, y: yy }, facing: 'down', snap: true }).catch(() => null)) !== null; if (ok) break; }
    const it = a.state.items.find((i) => i.uid === uid);
    log.push(`${typeId}:${it && it.roomId !== null ? `placed@${it.x},${it.y}` : 'NO'}`);
    uids[typeId] = uid;
  }
  for (const [slot, id] of [[0, 'pearl'], [1, 'crystal'], [2, 'glass']]) log.push(`shelf${slot}:${(await a.setShown(uids.curio_shelf, slot, id)) ? 'ok' : 'NO'}`);
  log.push(`plaque:${(await a.setShown(uids.best_catch_plaque, 0, 'mudfin')) ? 'ok' : 'NO'}`);
  log.push(`bag pearl ${a.state.player.materials.pearl} crystal ${a.state.player.materials.crystal ?? 0}`);
  a.save?.();
  a.flushSave?.();
  window.__uids = uids;
  return log;
});
console.log(res.join(' '));
await page.waitForTimeout(800);
await open();
const uids = await page.evaluate(async () => {
  const a = window.__ph3d.api;
  const h = a.state.rooms.find((r) => r.kind === 'hotel');
  await window.__ph3d.places.open(h.id);
  const f = (t) => a.state.items.find((i) => i.typeId === t && i.roomId !== null)?.uid;
  return { shelf: f('curio_shelf'), plaque: f('best_catch_plaque') };
});
await page.waitForTimeout(3000);
// Walk below the shelf and the plaque and hold the camera there.
await page.evaluate(async (u) => {
  const a = window.__ph3d.api;
  const it = a.state.items.find((i) => i.uid === u.shelf);
  const path = it ? await a.walk({ x: it.x + 60, y: 56 }) : null;
  if (path) window.__ph3d.me.follow(path, null, false);
}, uids);
await page.waitForTimeout(3500);
await page.screenshot({ path: `${out}-day.png` });
await page.evaluate(() => window.__ph3d.stage.setNight(true));
await page.waitForTimeout(1200);
await page.screenshot({ path: `${out}-night.png` });
await page.evaluate(() => window.__ph3d.stage.setNight(false));
await page.mouse.move(W / 2, H * 0.35);
for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, -240); await page.waitForTimeout(120); }
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}-close.png` });
await page.evaluate(async (u) => {
  const a = window.__ph3d.api;
  const it = a.state.items.find((i) => i.uid === u.plaque);
  const path = it ? await a.walk({ x: it.x + 40, y: 72 }) : null;
  if (path) window.__ph3d.me.follow(path, null, false);
}, uids);
await page.waitForTimeout(3500);
for (let i = 0; i < 2; i++) { await page.mouse.wheel(0, 240); await page.waitForTimeout(120); }
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}-plaque.png` });
console.log('plaque model', await page.evaluate((u) => { const m = window.__ph3d.view.model(u.plaque); const me = window.__ph3d.me.c.root.position; return m ? [m.position.x, m.position.y, m.position.z, m.visible, 'me', me.x, me.z].map((v) => (typeof v === 'number' ? v.toFixed(2) : v)).join(' ') : 'none'; }, uids));
await page.evaluate((u) => window.__ph3d.showcase.open(u), uids.shelf);
await page.waitForTimeout(900);
await page.screenshot({ path: `${out}-panel-shelf.png` });
await page.evaluate((u) => window.__ph3d.showcase.open(u), uids.plaque);
await page.waitForTimeout(900);
await page.screenshot({ path: `${out}-panel-plaque.png` });
console.log('uids', JSON.stringify(uids), 'things', await page.evaluate(() => window.__ph3d.stage.scene.getObjectByName('showcase-things')?.children.length));
if (errors.length) console.log('errors', errors.slice(0, 3).join(' | '));
await browser.close();
