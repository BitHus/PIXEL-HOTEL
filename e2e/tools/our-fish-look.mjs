// DEV: every place where our own fish took over from made-up ones (29 Dec): the fish stall and smoke hut of South Beach from four sides, the mounted
// fish, the catch wall, a curio shelf and a smoke rack with fish and the fish tanks in the own room (before and after a first catch), and fish dropped on the floor.
// Usage: PORT=5963 OUT=<dir> [Q=&hour=12] [SUMMER=2027-06-15T12:00:00] [ONLY=beach|room] [VP=1000x800] node e2e/tools/our-fish-look.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const PORT = process.env.PORT ?? '5963';
const OUT = process.env.OUT ?? 'test-results/ourfish';
const [w, h] = (process.env.VP ?? '1000x800').split('x').map(Number);
const only = process.env.ONLY;
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600, deviceScaleFactor: w < 600 ? 2 : 1 })).newPage();
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  if (process.env.SUMMER) await page.clock.install({ time: new Date(process.env.SUMMER) });
  await page.routeWebSocket(/.*/, (ws) => { if (ws.url().includes(`:${PORT}`)) ws.connectToServer(); });
  await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&stage=0${process.env.Q ?? ''}`, { timeout: 120000 });
  const go = page.locator('button:has-text("Open my tavern")').first();
  await go.waitFor({ timeout: 120000 });
  const name = page.locator('input[type="text"], input:not([type])').first();
  if (await name.count()) await name.fill('Tess');
  await go.dispatchEvent('click');
  await page.waitForFunction(() => window.__ph3d?.places, null, { timeout: 90000 });
  await page.waitForTimeout(3000);
  const shot = (n) => page.screenshot({ path: `${OUT}/${w}-${n}.png` });
  const bare = () => page.addStyleTag({ content: '#ui, .hud, body > *:not(canvas):not(:has(canvas)) { visibility: hidden !important }' });
  /** The box (world units) fills the picture, seen from `deg`. */
  const frame = async (tag, box, deg) => {
    await page.evaluate(({ box: [x0, y0, z0, x1, y1, z1], deg, w, h }) => {
      const { rig } = window.__ph3d, V = rig.camera.position.constructor;
      rig.faceYaw((deg * Math.PI) / 180);
      const pts = [x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [z0, z1].map((z) => new V(x, y, z))));
      window.__hold = setInterval(() => rig.frame(pts, { x: 20, y: 20, w: w - 40, h: h - 40 }, 9), 16);
    }, { box, deg, w, h });
    await page.waitForTimeout(1300);
    await shot(tag);
    await page.evaluate(() => clearInterval(window.__hold));
  };
  if (only !== 'room') {
    await page.evaluate(() => window.__ph3d.places.enterBeach());
    await page.waitForTimeout(7000);
    const walk = async (x, y) => {
      const ok = await page.evaluate(async ([x, y]) => { const { api, me } = window.__ph3d; const p = await api.walk({ x: x * 32, y: y * 32 }).catch(() => null); if (p) me.follow(p, null, false); return !!p; }, [x, y]);
      console.log('walk', x, y, ok);
      await page.waitForTimeout(6000);
    };
    await walk(20.5, 9);
    await shot('beach-play');
    await bare();
    for (const d of [0, 90, 180, 270]) await frame(`stall-${d}`, [18.9, 0, 5.8, 23.1, 2.6, 8.4], d);
    for (const d of [0, 90, 270]) await frame(`hut-${d}`, [33.6, 0, 6, 37.4, 2.9, 9], d);
    await frame('hut-close', [36.5, 0.2, 6.5, 37.4, 1.6, 8.6], 60);
    console.log(JSON.stringify(await page.evaluate(() => {
      const out = {};
      for (const n of ['beach-fish-stall', 'smoked']) { let t = 0; window.__ph3d.stage.scene.getObjectByName(n)?.traverse((o) => { if (o.isMesh) t += (o.geometry.index?.count ?? 0) / 3 * (o.count ?? 1); }); out[n] = t; }
      return { ...out, all: window.__ph3d.stage.renderer?.info?.render };
    })));
  }
  if (only !== 'beach') {
    if (only !== 'room') { await page.reload(); await page.waitForFunction(() => window.__ph3d?.places, null, { timeout: 90000 }); await page.waitForTimeout(3000); }
    const place = async (records) => page.evaluate(async (records) => {
      const { api, places } = window.__ph3d;
      const room = api.state.rooms.find((r) => r.kind === 'hotel');
      if (window.__ph3d.view.room.kind !== 'hotel') { await places.open(room.id); await new Promise((r) => setTimeout(r, 4000)); }
      let s = api.state;
      const had = s.items.some((i) => i.typeId === 'fish_tank' && i.roomId);
      const kinds = ['mounted_fish', 'fish_tank', 'fish_tank', 'fish_tank', 'curio_shelf', 'smoke_rack', 'best_catch_plaque'];
      const uids = kinds.map((_, i) => s.nextUid + i);
      if (!had) api.commit({ ...s, nextUid: s.nextUid + kinds.length, items: [...s.items, ...kinds.map((typeId, i) => ({ uid: uids[i], typeId, ownerId: s.player.id, roomId: null, x: 0, y: 0, facing: 'down', onItemUid: null }))] });
      s = api.state;
      const materials = { ...s.player.materials };
      for (const id of ['pebble_perch', 'copper_trout', 'lantern_carp', 'stripe_pike']) materials[id] = 5;
      api.commit({ ...s, player: { ...s.player, staged: false, fishRecords: records, materials } });
      const log = [];
      if (!had) for (const [i, uid] of uids.entries()) {
        let ok = false;
        for (let x = i > 3 ? 40 : 60 + i * 40; x < room.w - 30 && !ok; x += 8) for (const y of [0, 4, 6].includes(i) ? [-40, -36, -32, -28] : [40, 48, 56, 72, 88, 104, 120]) {
          ok = (await api.placeItem(uid, { center: { x, y }, facing: 'down', snap: true }).catch(() => null)) !== null;
          if (ok) break;
        }
        const it = api.state.items.find((n) => n.uid === uid);
        log.push([it.typeId, it.x, it.y, it.roomId]);
      }
      const SHOWN = { curio_shelf: ['copper_trout', 'pebble_perch', 'lantern_carp'], best_catch_plaque: ['lantern_carp'] };
      if (!had) api.commit({ ...api.state, items: api.state.items.map((i) => (uids.includes(i.uid) && SHOWN[i.typeId] ? { ...i, shown: { ids: SHOWN[i.typeId] } } : i)) });
      window.__ph3d.view.setItems(api.state.items);
      return log;
    }, records);
    const log = await place({ lantern_carp: { cm: 58, g: 0, at: 2 } });
    console.log(JSON.stringify(log));
    await page.waitForTimeout(3500);
    await shot('room-play');
    const boxOf = (uidType, i = 0) => page.evaluate(([t, i]) => {
      const { api, view, rig } = window.__ph3d, V = rig.camera.position.constructor;
      const it = api.state.items.filter((n) => n.typeId === t && n.roomId)[i], m = view.model(it.uid);
      const p = m.getWorldPosition(new V());
      return [p.x - 0.8, p.y, p.z - 0.3, p.x + 0.8, p.y + ({ fish_tank: 0.7, smoke_rack: 1.7 }[t] ?? 1.5), p.z + 0.35];
    }, [uidType, i]);
    // Fish on the floor, dropped out of the bag.
    console.log('drops', JSON.stringify(await page.evaluate(async () => {
      const out = [];
      for (const [i, id] of ['pebble_perch', 'copper_trout', 'lantern_carp', 'stripe_pike'].entries()) { const r = await window.__ph3d.api.dropItem(id, 1, [{ x: 0, y: 1 }, { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0.7, y: 0.7 }][i]); out.push(r.ok || r.problem); }
      return out;
    })));
    await page.waitForTimeout(2500);
    await shot('drops-play');
    await bare();
    const me = await page.evaluate(() => { const p = window.__ph3d.me.pos; return [p.x / 32, p.y / 32]; });
    await frame('drops', [me[0] - 1.2, 0, me[1] - 0.8, me[0] + 1.2, 1.2, me[1] + 1.2], 0);
    for (const d of [0, 45, 315]) await frame(`mounted-${d}`, await boxOf('mounted_fish'), d);
    for (const t of ['curio_shelf', 'smoke_rack', 'best_catch_plaque']) for (const d of [0, 45, 315]) await frame(`${t}-${d}`, await boxOf(t), d);
    await frame('tank-first', await boxOf('fish_tank', 0), 20);
    await frame('tank-third', await boxOf('fish_tank', 2), 20);
    await place({ lantern_carp: { cm: 48, g: 0, at: 2 }, stripe_pike: { cm: 82, g: 0, at: 3 }, copper_trout: { cm: 40, g: 0, at: 4 } });
    await page.waitForTimeout(11000);
    await frame('tank-own', await boxOf('fish_tank', 0), 20);
  }
} finally {
  await browser.close();
}
