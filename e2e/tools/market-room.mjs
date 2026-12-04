// Artist TW0: the market decor set placed in the SUITE through the real GameAPI, shot in the 3D game (night + day), and the Room panel
// with the World type chips. Usage: node e2e/tools/market-room.mjs <outPrefix> [port] [width] [height]
import { chromium } from 'playwright';
const out = process.argv[2];
const port = process.argv[3] ?? '5397';
const W = Number(process.argv[4] ?? 360), H = Number(process.argv[5] ?? 780);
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
  const entered = await a.enterRoom(hotel.id).catch((e) => 'ERR ' + e);
  const want = [
    ['market_stall', 96, 128, 'down'], ['market_trade_sign', 208, 96, 'down'], ['market_crate_stack', 48, 96, 'down'],
    ['market_price_easel', 144, 160, 'down'], ['market_banner_pole', 240, 160, 'down'], ['market_barrel_seat', 176, 224, 'down'],
    ['market_barrel_seat', 208, 224, 'down'], ['market_lantern_sign', 150, -24, 'down'],
  ];
  const log = [`entered:${typeof entered === 'string' ? entered : 'ok'} cur:${a.state.currentRoomId} hotel:${hotel.id} ${hotel.w}x${hotel.h}`];
  for (const [typeId, x, y, facing] of want) {
    const st = a.state;
    const uid = st.nextUid++;
    st.items.push({ uid, typeId, ownerId: st.player.id, roomId: null, x: 0, y: 0, facing, onItemUid: null });
    const spots = [[x, y]];
    if (y < 0) {
      for (let yy = -8; yy <= hotel.h; yy += 16) for (let xx = 16; xx < hotel.w; xx += 16) spots.push([xx, yy]);
      spots.sort((p, q) => Math.hypot(p[0] - x, p[1] - y) - Math.hypot(q[0] - x, q[1] - y));
    } else {
      for (let yy = 32; yy <= hotel.h; yy += 32) for (let xx = 16; xx < hotel.w; xx += 32) spots.push([xx, yy]);
      spots.sort((p, q) => Math.hypot(p[0] - x, p[1] - y) - Math.hypot(q[0] - x, q[1] - y));
    }
    let ok = null;
    for (const [xx, yy] of spots) { try { ok = (await a.placeItem(uid, { center: { x: xx, y: yy }, facing, snap: true })) !== null; } catch (e) { ok = 'ERR ' + e; } if (ok === true) break; }
    const it = a.state.items.find((i) => i.uid === uid);
    log.push(`${typeId}:${it && it.roomId !== null ? 'placed@' + it.x + ',' + it.y : 'NO(' + JSON.stringify(ok) + ')'}`);
  }
  // The scales on the stall top (onSurface).
  const stall = a.state.items.find((i) => i.typeId === 'market_stall' && i.roomId !== null);
  if (stall) {
    const uid = a.state.nextUid++;
    a.state.items.push({ uid, typeId: 'market_scales', ownerId: a.state.player.id, roomId: null, x: 0, y: 0, facing: 'down', onItemUid: null });
    let ok = null;
    for (const dx of [0, -12, 12, -20, 20]) { ok = (await a.placeItem(uid, { center: { x: stall.x + dx, y: stall.y - 16 }, facing: 'down', snap: true })) !== null; if (ok) break; }
    log.push(`market_scales:${ok ? 'on stall' : 'NO'}`);
  }
  const tagged = await a.setWorldType(hotel.id, 'trade');
  log.push(`worldType:${tagged?.worldType}`);
  a.save?.();
  a.flushSave?.();
  return log;
});
console.log(res.join(' '));
await page.waitForTimeout(300);
await page.waitForTimeout(800);
await open();
await page.evaluate(async () => { const a = window.__ph3d.api; const h = a.state.rooms.find((r) => r.kind === 'hotel'); await window.__ph3d.places.open(h.id); });
await page.waitForTimeout(4000);
await page.evaluate(() => window.__ph3d.stage.setNight(true));
await page.waitForTimeout(1200);
await page.screenshot({ path: `${out}-night.png` });
await page.evaluate(() => window.__ph3d.stage.setNight(false));
await page.waitForTimeout(1200);
await page.screenshot({ path: `${out}-day.png` });
const box = { x: W / 2, y: H / 2 };
await page.mouse.move(box.x, box.y);
for (let i = 0; i < 3; i++) { await page.mouse.wheel(0, 240); await page.waitForTimeout(120); }
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}-wide.png` });
// The Room panel with the World type chips.
await page.evaluate(() => window.__ph3d.roomPanel.refresh());
const opened = await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => /menu/i.test(x.getAttribute('aria-label') ?? x.textContent ?? ''));
  b?.click();
  return !!b;
});
await page.waitForTimeout(600);
await page.evaluate(() => { const t = [...document.querySelectorAll('button, [role=button]')].find((x) => /^room\b/i.test((x.textContent ?? '').trim()) || /^room\b/i.test(x.getAttribute('aria-label') ?? '')); t?.click(); });
await page.waitForTimeout(900);
await page.evaluate(() => document.querySelector('.world-type')?.scrollIntoView());
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}-panel.png` });
console.log('menu', opened, 'picker', await page.locator('.world-type .ui-chip').count(), 'on', await page.locator('.world-type .ui-chip.on').textContent().catch(() => null));
if (errors.length) console.log('errors', errors.slice(0, 3).join(' | '));
await browser.close();
