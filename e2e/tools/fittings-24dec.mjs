// FITTINGS 24 DEC: racks, cupboards, the till and the back bar in the hall, 360 x 780, same camera before and after.
// node e2e/tools/fittings-24dec.mjs <port> <outdir> [yaws]   AT=x,y (cells) = where the player stands, W H = another screen size
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5487', out = 'tools/out/fittings', yawArg = '0,90,180,270'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: Number(process.env.W ?? 360), height: Number(process.env.H ?? 780) }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && /shader|webgl/i.test(m.text()) && errors.push(m.text().slice(0, 300)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
try {
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0&hour=20`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  const log = await page.evaluate(async (at) => {
    const { api, view, me, stage } = window.__ph3d;
    const s = api.state;
    const room = s.rooms.find((r) => r.kind === 'shop');
    const uid0 = s.nextUid;
    // Floor pieces: x, y = the bottom middle of the footprint in cells; wall pieces hang on the west wall.
    const list = [['pantry', 2, 9.5], ['shelf', 4.2, 9.5], ['wine_rack', 12, 9.5]];
    const walls = [['mug_shelf', 11.2], ['tankard_rack', 12.8], ['spice_rack', 14.4], ['pewter_rack', 16]];
    const add = [
      ...list.map(([typeId, x, y], i) => ({ uid: uid0 + i, typeId, ownerId: s.player.id, roomId: room.id, x: x * 32, y: y * 32, facing: 'down', onItemUid: null })),
      ...walls.map(([typeId, y], i) => ({ uid: uid0 + list.length + i, typeId, ownerId: s.player.id, roomId: room.id, x: 0, y: y * 32, wallSide: 'left', z: 4, facing: 'down', onItemUid: null })),
    ];
    const drop = new Set(['menu_board', 'banner']);
    api.commit({ ...s, items: [...s.items.filter((i) => i.roomId !== room.id || !drop.has(i.typeId)), ...add], nextUid: uid0 + add.length });
    view.setItems(api.state.items);
    const p = { x: at[0] * 32, y: at[1] * 32 };
    if (me.teleport) me.teleport(p); else if (me.place) me.place(p); else Object.assign(me.pos, p);
    return add.map((a) => [a.typeId, view.model(a.uid)?.position.toArray(), view.model(a.uid)?.visible]);
  }, (process.env.AT ?? '4,11.5').split(',').map(Number));
  if (process.env.LOG) console.log(JSON.stringify(log));
  await page.waitForTimeout(3500);
  for (const [i, y] of yawArg.split(',').entries()) {
    if (i) { await page.keyboard.down('c'); await page.waitForTimeout(900); await page.keyboard.up('c'); await page.waitForTimeout(900); }
    await page.screenshot({ path: `${out}/hall-${y}.png` });
  }
  console.log(await page.evaluate(() => JSON.stringify([window.__ph3d.stage.renderer.info.render.triangles, window.__ph3d.stage.renderer.info.render.calls])));
} catch (e) { console.log('ERR', String(e).slice(0, 600)); await page.screenshot({ path: `${out}/err.png` }); }
console.log('errors', errors.length, errors.slice(0, 3).join(' | '));
await browser.close();
