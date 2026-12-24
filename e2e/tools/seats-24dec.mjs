// SEATING 24 DEC: the restyled seats and tables in the hall with guests on them, 360 x 780, same camera before and after.
// node e2e/tools/seats-24dec.mjs <port> <outdir> [yaws]   (the sitters are the game's own dolls, put on the seats by this script)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5476', out = 'tools/out/seats/game', yawArg = '0,90,180,270'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage();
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
  const log = await page.evaluate(async () => {
    const { api, view, me, stage } = window.__ph3d;
    const s = api.state;
    const room = s.rooms.find((r) => r.kind === 'shop');
    const uid0 = s.nextUid;
    // x, y = the bottom middle of the footprint in cells.
    const list = [
      ['long_table', 5, 13], ['cushion_bench', 4, 12], ['cushion_bench', 6, 12], ['cushion_bench', 4, 14, 'up'], ['cushion_bench', 6, 14, 'up'],
      ['round_table', 11, 15], ['hearth_stool', 9.5, 14.5, 'right'], ['hearth_stool', 12.5, 14.5, 'left'], ['hearth_stool', 10.5, 16, 'up'],
      ['bench', 10, 11.5], ['sofa', 13.5, 11.5], ['bar_stool', 8.5, 12.5], ['coat_rack', 8.5, 11],
    ];
    const add = list.map(([typeId, x, y, facing = 'down'], i) => ({ uid: uid0 + i, typeId, ownerId: s.player.id, roomId: room.id, x: x * 32, y: y * 32, facing, onItemUid: null }));
    const drop = new Set(['table', 'chair', 'round_table', 'rug', 'shop_rug']);
    api.commit({ ...s, items: [...s.items.filter((i) => i.roomId !== room.id || !drop.has(i.typeId)), ...add], nextUid: uid0 + add.length });
    view.setItems(api.state.items);
    const p = { x: 8 * 32, y: 14.4 * 32 };
    if (me.teleport) me.teleport(p); else if (me.place) me.place(p); else Object.assign(me.pos, p);
    const { Character } = await import('/src/three/character.ts');
    const { seatHeight } = await import('/src/three/tavern/guestPose.ts');
    const { lookOf } = await import('/src/three/people/look3d.ts');
    const { DEFAULT_NEW_PLAYER, seatSpots, getFurnitureType } = await import('/@fs/C:/Users/ajren/pb-agent-seats/shared/src/index.ts');
    const { YAW } = await import('/src/three/kit.ts').then((m) => (m.YAW ? m : import('/src/three/room/itemPose.ts')));
    const yaw = YAW ?? { down: 0, right: Math.PI / 2, up: Math.PI, left: -Math.PI / 2 };
    const tops = ['crimson', 'forest', 'navy', 'gold', 'plum'];
    const done = [];
    for (const [n, i] of add.entries()) {
      const spots = seatSpots(i, getFurnitureType(i.typeId));
      for (const [k, at] of spots.entries()) {
        if ((n + k) % 3 === 2) continue; // some seats stay empty: the piece itself must show
        const c = new Character(lookOf({ ...DEFAULT_NEW_PLAYER.look, topColor: tops[(n + k) % 5] }, false), at, 60, 2);
        c.sit(at, yaw[i.facing], seatHeight(i.typeId) ?? 0.52);
        c.update(0.1, 0);
        stage.scene.add(c.root);
        done.push([i.typeId, c.root.position.toArray().map((v) => +v.toFixed(2))]);
      }
    }
    return done;
  });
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
