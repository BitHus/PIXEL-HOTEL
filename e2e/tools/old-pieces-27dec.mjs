// THE OLD PIECES (27 Dec, sheets oudmodel1 to 3): bed, hearth, pillar, chest and lamps in the hotel suite, stall, still and cask in the tavern, from four
// sides, plus the bag. Run it on an old and a new tree for the same pictures before and after.
// node e2e/tools/old-pieces-27dec.mjs <port> <outdir>   (VP=WxH)
// SET=2: the second batch (sheets oudmodel4 to 8), plus the market stalls and the lantern on the land.
// SET=3: the third batch (sheets oudmodel9 and 10): throne, gilded chair, honey table, vine bench, hunter's table.
// SET=4: the lord's chair (with the doll in it) and the feast table (sheet zaal).
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5611', out = 'tools/out/set'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const touch = vw < 1000;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 2 })).newPage();
const errors = [];
const log = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const shot = (n) => page.screenshot({ path: `${out}/${n}-${vw}.png` });
const SECOND = process.env.SET === '2';
const THIRD = process.env.SET === '3';
const FOURTH = process.env.SET === '4';
const SUITE = FOURTH ? [['lord_chair', 80, 80]] : THIRD ? [['heartwood_throne', 80, 80], ['gilded_chair', 160, 80], ['vine_bench', 240, 80]] : SECOND ? [['bone_throne', 64, 80], ['sunken_throne', 128, 64], ['bone_chair', 176, 64], ['moonveil_screen', 224, 48], ['folding_screen', 288, 48], ['stone_planter', 272, 112], ['driftwood_bench', 208, 112], ['pearl_table', 208, 176], ['coffin_table', 128, 160], ['net_hammock', 64, 192], ['bait_barrel', 272, 176]] : [['starcanopy_bed', 80, 144], ['stone_fireplace', 176, 64], ['lantern_post', 240, 80], ['glass_lamp', 144, 144], ['midwinter_lantern_post', 240, 176], ['vault_chest', 176, 176], ['brick_pillar', 144, 224]];
const HALL = FOURTH ? [['feast_table', 200, 230]] : THIRD ? [['honey_table', 160, 200], ['hunters_table', 280, 260]] : SECOND ? [['stage_boards', 160, 200], ['song_stand', 240, 180], ['footlights', 240, 230], ['thatch_rug', 280, 280]] : [['stall_table', 160, 200], ['renown_copper_still', 280, 200], ['renown_gilded_cask', 280, 280]];
const PIECES = [...SUITE, ...HALL].map((p) => p[0]);
/** The middle of these pieces in the middle of the screen. */
const centre = async (types) => {
  for (let n = 0; n < 3; n++) {
    await page.evaluate(([types, x, y]) => {
      const { view, rig } = window.__ph3d;
      const at = view.items.filter((i) => types.includes(i.typeId)).map((i) => rig.toScreen(view.topOf(i.uid).clone()));
      const mid = (k) => (Math.min(...at.map((p) => p[k])) + Math.max(...at.map((p) => p[k]))) / 2;
      rig.pan(x - mid('x'), y - mid('y'), true);
    }, [types, vw / 2, vh * 0.42]);
    await page.waitForTimeout(60);
  }
};
const turnRound = async (name, types) => {
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(500);
    await centre(types);
    await shot(`${name}-${i}`);
    await page.keyboard.down('c');
    await page.waitForTimeout(1000);
    await page.keyboard.up('c');
  }
};
try {
  await page.goto(`http://localhost:${port}/three.html?e2e&stage=0&hour=12`, { timeout: 240000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).dispatchEvent('click');
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 240000 });
  await page.waitForTimeout(2000);
  await page.evaluate((bag) => {
    const { api } = window.__ph3d;
    const s = api.state;
    const spare = bag.map((typeId, k) => ({ uid: s.nextUid + k, typeId, ownerId: s.player.id, roomId: null, x: 0, y: 0, facing: 'down', onItemUid: null }));
    api.commit({ ...s, nextUid: s.nextUid + bag.length, player: { ...s.player, staged: false }, items: [...s.items, ...spare] });
  }, PIECES);
  await page.reload();
  await page.waitForFunction(() => window.__ph3d?.view?.room.kind === 'shop', null, { timeout: 240000 });
  await page.waitForTimeout(2500);
  await page.keyboard.press('i');
  await page.waitForTimeout(1200);
  await shot('bag');
  await page.keyboard.press('Escape');
  for (const [kind, list] of process.env.ONLY === 'land' ? [] : [['hotel', SUITE], ['shop', HALL]]) {
    log.push(...await page.evaluate(async ([kind, list]) => {
      const a = window.__ph3d.api;
      const room = a.state.rooms.find((r) => r.kind === kind);
      await a.enterRoom(room.id);
      const res = [];
      for (const [typeId, x, y] of list) {
        const uid = a.state.items.find((i) => i.typeId === typeId && i.roomId === null)?.uid;
        const spots = [];
        for (let yy = 32; yy <= room.h; yy += 16) for (let xx = 16; xx < room.w; xx += 16) spots.push([xx, yy]);
        spots.sort((p, q) => Math.hypot(p[0] - x, p[1] - y) - Math.hypot(q[0] - x, q[1] - y));
        let at = null;
        for (const [xx, yy] of spots) if ((await a.placeItem(uid, { center: { x: xx, y: yy }, facing: 'down', snap: true })) !== null) { at = [xx, yy]; break; }
        res.push([typeId, at]);
      }
      return res;
    }, [kind, list]));
    await page.evaluate(async (kind) => { const { api, places } = window.__ph3d; await places.open(api.state.rooms.find((r) => r.kind === kind).id); }, kind);
    await page.waitForTimeout(4000);
    const ids = list.map((p) => p[0]);
    await turnRound(kind, ids);
    await page.evaluate(() => window.__ph3d.rig.zoomBy(1.7));
    for (const id of process.env.ONLY === 'zit' && kind === 'hotel' ? [] : ids) await turnRound(id, [id]);
    for (const id of (THIRD || FOURTH) && kind === 'hotel' ? ids : []) { // the own doll sits in it
      await page.evaluate(async (id) => {
        const { api, me, view } = window.__ph3d;
        const { seatHeight } = await import('/src/three/tavern/guestPose.ts');
        const r = await api.sit(view.items.find((i) => i.typeId === id).uid);
        if (!r) return;
        me.c.pos = { ...r.seat };
        me.sit(r.seat, { down: 0, right: Math.PI / 2, up: Math.PI, left: -Math.PI / 2 }[r.seat.facing] ?? 0, seatHeight(id) ?? 0.52);
      }, id);
      await page.waitForTimeout(1500);
      await centre([id]);
      await shot(`${id}-zit`);
      await page.keyboard.down('c');
      await page.waitForTimeout(2000);
      await page.keyboard.up('c');
      await page.waitForTimeout(500);
      await centre([id]);
      await shot(`${id}-zit2`);
    }
    await page.evaluate(() => window.__ph3d.rig.zoomBy(1 / 1.7));
  }
  if (SECOND) {
    await page.evaluate(() => window.__ph3d.places.square().enter());
    await page.waitForFunction(() => window.__ph3d.places.square().inSquare, null, { timeout: 60000 });
    await page.waitForTimeout(5000);
    await shot('square');
    await page.evaluate(() => window.__ph3d.realm.enter());
    await page.waitForFunction(() => window.__ph3d.realm.active, null, { timeout: 60000 });
    await page.waitForTimeout(5000);
    await shot('land');
    // The island's lantern post is filtered out of every land today (shared realm/gen2/land.ts), so its model is stood beside the player for the look.
    const spot = await page.evaluate(async () => {
      const { templateOf } = await import('/src/three/realm/realmPieces3d.ts');
      const { realm, stage } = window.__ph3d;
      realm.e2e.arrivalSkip();
      const f = realm.e2e.feet;
      const { renderer } = stage;
      const draw = renderer.render;
      const scene = await new Promise((ok) => { renderer.render = function (sc, cam) { if (sc.fog) { renderer.render = draw; ok(sc); } return draw.call(renderer, sc, cam); }; });
      let Mesh = null;
      for (const top of [scene, stage.scene]) top.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh) Mesh ??= o.constructor; });
      for (const part of templateOf('lantern_post')) {
        const one = new Mesh(part.geo, part.mat);
        one.position.set(Math.floor(f.x) + 1.5, f.y, Math.floor(f.z) - 0.5);
        scene.add(one);
      }
      return [!!scene, f.x, f.y, f.z];
    });
    log.push(spot);
    await page.waitForTimeout(6000);
    for (const [n, hour] of [['dag', 12], ['nacht', 23]]) {
      await page.evaluate((h) => window.__ph3d.realm.e2e.skyHour(h), hour);
      for (let i = 0; i < 4; i++) {
        await page.waitForTimeout(1200);
        await shot(`post-${n}-${i}`);
        await page.keyboard.down('c');
        await page.waitForTimeout(1000);
        await page.keyboard.up('c');
      }
    }
  }
} catch (e) {
  errors.push(String(e));
  await shot('fail');
}
console.log(JSON.stringify({ log, errors }));
await browser.close();
