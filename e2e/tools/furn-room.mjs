// Artist: a test tavern with a sample of rebuilt furniture + a few ground drops, shot in the real 3D game at 360x780 (night).
// Usage: node e2e/tools/furn-room.mjs <outPrefix> [port]. Places through the real GameAPI (placeItem), saves, reloads, shoots.
import { chromium } from 'playwright';
const out = process.argv[2];
const port = process.argv[3] ?? '5391';
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
const open = async () => {
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e`);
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
  const want = [
    ['shelf', 48, 432], ['pantry', 48, 496], ['waiting_bench', 432, 304], ['cask_table', 336, 400], ['claw_toy_castle', 400, 400],
    ['renown_gilded_cask', 464, 464], ['anvil', 144, 432], ['heartwood_throne', 528, 400], ['twin_lanterns', 208, 432], ['brick_oven', 464, 240],
    ['claw_plush_cat', 176, 176], ['claw_plush_frog', 240, 176], ['coin_gold', 272, 176], ['music_box', 304, 176],
    ['sign', 80, -24], ['menu_board', 400, -24], ['dartboard', 480, -24], ['claw_sticker_star', 272, -24], ['wall_clock', 528, -24],
  ];
  const log = [];
  for (const [typeId, x, y] of want) {
    let st = a.state;
    const uid = st.nextUid++;
    st.items.push({ uid, typeId, ownerId: st.player.id, roomId: null, x: 0, y: 0, facing: 'down', onItemUid: null });
    let ok = null;
    // WALL ITEMS (R4 fix): snapToWallSpot keeps x and only clamps y into the NEAREST back-wall band, so an x outside that band piece
    // (the tavern's back wall is split: the kitchen annex's top edge + the main floor's top edges beside it; the cellar doorway is on it)
    // is refused. Try spots nearest the wish over the whole room until one fits.
    const room = st.rooms.find((r) => r.kind === 'shop');
    const spots = [[x, y]];
    if (y < 0) {
      for (let yy = -8; yy <= room.h; yy += 16) for (let xx = 16; xx < room.w; xx += 16) spots.push([xx, yy]);
      spots.sort((p, q) => Math.hypot(p[0] - x, p[1] - y) - Math.hypot(q[0] - x, q[1] - y));
    }
    for (const [xx, yy] of spots) { try { ok = (await a.placeItem(uid, { center: { x: xx, y: yy }, facing: 'down', snap: true })) !== null; } catch (e) { ok = 'ERR ' + e; } if (ok === true) break; }
    st = a.state;
    const it = st.items.find((i) => i.uid === uid);
    log.push(`${typeId}:${it && it.roomId !== null ? 'placed@' + it.x + ',' + it.y : 'NO(' + JSON.stringify(ok) + ')'}`);
  }
  Object.assign(a.state.player.materials, { dirt: 3, turnip_seed: 2, copper_ore: 2, planks: 2 });
  a.save?.();
  a.flushSave?.();
  return log;
});
console.log(res.join(' '));
await page.waitForTimeout(800);
await open();
await page.evaluate(() => window.__ph3d.stage.setNight(true));
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}-a.png` });
// zoom out to see the whole room
const box = { x: 180, y: 420 };
await page.mouse.move(box.x, box.y);
for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, 240); await page.waitForTimeout(120); }
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}-b.png` });
for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, -240); await page.waitForTimeout(120); }
await page.waitForTimeout(1200);
const d = await page.evaluate(async () => {
  const a = window.__ph3d.api;
  const r = [];
  for (const id of ['wood', 'dirt', 'turnip_seed', 'turnip', 'copper_ore', 'planks', 'cloth']) { try { r.push(id + ':' + JSON.stringify(await a.dropItem(id, 1)).slice(0, 60)); } catch (e) { r.push(id + ':ERR'); } }
  return r;
});
console.log(d.join(' '));
await page.waitForTimeout(900);
await page.screenshot({ path: `${out}-c.png` });
console.log('errors', errors.length, errors.slice(0, 4).join(' | '));
await browser.close();
