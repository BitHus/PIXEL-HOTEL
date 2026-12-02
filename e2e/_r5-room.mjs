// Artist: a test tavern with a sample of rebuilt furniture + a few ground drops, shot in the real 3D game at 360x780 (night).
// Usage: node e2e/_furn-room.mjs <outPrefix> [port]. Places through the real GameAPI (placeItem), saves, reloads, shoots.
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
    ['feast_long_table', 400, 400], ['feast_long_bench', 400, 464], ['feast_long_bench', 400, 336], ['stone_fireplace', 176, 432], ['brick_pillar', 560, 432],
    ['jelly_settle', 176, 272], ['sweetheart_settle', 272, 272], ['glazed_table', 400, 272], ['table_for_two', 500, 272], ['claw_cabinet', 560, 336], ['shop_rug', 300, 520], ['rug_runner', 240, 520],
    ['window_curtains', 120, -1], ['window_curtains', 300, -1], ['banner', 440, -1], ['mounted_fish', 520, -1],
  ];
  const log = [];
  for (const [typeId, x, y] of want) {
    let st = a.state;
    const uid = st.nextUid++;
    st.items.push({ uid, typeId, ownerId: st.player.id, roomId: null, x: 0, y: 0, facing: 'down', onItemUid: null });
    let ok = null;
    for (const yy of y === -1 ? Array.from({ length: 60 }, (_, k) => 200 - k * 8) : [y]) { try { ok = (await a.placeItem(uid, { center: { x: y === -1 ? x : x, y: yy }, facing: 'down', snap: true })) !== null; } catch (e) { ok = 'ERR ' + e; } if (ok === true) break; }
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
