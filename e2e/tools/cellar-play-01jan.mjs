// THE CELLAR PLAYED WITH REAL TOUCHES (1 Jan): arrive, read the casks, fill, take early, take ready, and where a tap means "up the stair".
// node e2e/tools/cellar-play-01jan.mjs <port> <outdir>   (VP=WxH)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const [port = '5611', out = 'tools/out/kelder'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: true, isMobile: vw < 1000 })).newPage();
page.on('pageerror', (e) => console.log('PAGE ERROR', String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const wait = (ms) => page.waitForTimeout(ms);
const log = (...a) => console.log(...a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))));
let n = 0;
const shot = (name) => page.screenshot({ path: `${out}/${String(++n).padStart(2, '0')}-${name}.png` });
const tap = async (p, name, ms = 2200) => { if (!p) return log('NO SPOT', name); await page.touchscreen.tap(p.x, p.y); await wait(ms); await shot(name); log(name, await state()); };
const mid = async (sel) => { const b = await page.locator(sel).first().boundingBox({ timeout: 3000 }).catch(() => null); return b && { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
const state = () => page.evaluate(() => { const { api, panels, view, me } = window.__ph3d; return { room: view.room.kind, at: [Math.round(me.pos.x), Math.round(me.pos.y)], open: panels.open, casks: api.state.tavern.casks.map((c) => `${c.rackUid}:${c.slot} ${c.mugs} ${c.drink}`), bag: api.state.player.materials, toast: [...document.querySelectorAll('.toast')].map((x) => x.innerText.replace(/\n/g, ' ')).join('|'), line: document.querySelector('.station-bag:not([hidden]) .sb-line')?.innerText }; });
const spot = (uid, y = 0.6) => page.evaluate(([uid, y]) => { const { view, rig } = window.__ph3d; const m = view.model(uid); return rig.toScreen(m.localToWorld(m.position.clone().set(0, y, 0))); }, [uid, y]);
const close = async () => { await page.evaluate(() => window.__ph3d.panels.close()); await wait(600); };
/** Every 12 px: does a tap here travel? With the floor point, in cells. */
const doorMap = async (name) => {
  const hits = await page.evaluate(async ([vw, vh]) => {
    const { view, rig } = window.__ph3d;
    const THREE = await import('/node_modules/.vite/deps/three.js').catch(() => null);
    const { doorTapAt } = await import('/@fs/C:/Users/ajren/pb-agent-team2-kelder/shared/src/innDoors.ts');
    const { doorFloorCounts } = await import('/src/three/room/doors3d.ts');
    const cam = rig.camera ?? window.__ph3d.camera;
    const out = [];
    for (let y = 60; y < vh - 60; y += 12) for (let x = 6; x < vw; x += 12) {
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2((x / vw) * 2 - 1, 1 - (y / vh) * 2), cam);
      const g = view.groundPoint(ray);
      const pic = view.pickDoor(ray), at = g && doorTapAt(view.room, g, 8), near = at && doorFloorCounts(view.room, at, g);
      if (pic || near) out.push({ x, y, k: pic ? (near ? 'b' : 'p') : 'n' });
    }
    for (const o of out) { const d = document.createElement('i'); d.className = 'dbg'; d.style.cssText = `position:fixed;z-index:9999;left:${o.x - 3}px;top:${o.y - 3}px;width:6px;height:6px;background:${o.k === 'p' ? 'red' : o.k === 'n' ? 'cyan' : 'yellow'}`; document.body.append(d); }
    return out.length;
  }, [vw, vh]).catch((e) => String(e).slice(0, 400));
  await shot(name);
  await page.evaluate(() => document.querySelectorAll('.dbg').forEach((x) => x.remove()));
  log(name, hits);
};
try {
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0&hour=20`, { timeout: 120000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 90000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 120000 });
  await wait(3000);
  log('hook', await page.evaluate(() => Object.keys(window.__ph3d).join()));
  await page.evaluate(() => window.__ph3d.places.walkToDoor('tavern_to_cellar'));
  await page.waitForFunction(() => window.__ph3d.view.room.kind === 'cellar', null, { timeout: 40000 });
  await wait(900); await shot('arrive');
  await wait(2500); await shot('arrive-calm');
  log(await page.evaluate(() => window.__ph3d.view.items.filter((i) => i.roomId === window.__ph3d.view.room.id).map((i) => `${i.uid} ${i.typeId}@${i.x},${i.y}`)));
  await doorMap('stair-map');
  const uids = await page.evaluate(async () => {
    const { api, view, build, tavern: t } = window.__ph3d; const s = api.state; const room = view.room.id;
    const loose = s.items.filter((i) => i.typeId === 'cellar_cask' && i.roomId === room).map((i) => i.uid);
    const uid = Math.max(...s.items.map((i) => i.uid)) + 1; const base = s.items.find((i) => i.uid === loose[0]);
    const min = 60000; const cask = (rackUid, slot, drink, mugs, ago) => ({ rackUid, slot, drink, mugs, startedAt: Date.now() - ago * min });
    const items = [...s.items, { ...base, uid, typeId: 'keg_rack', x: 256, y: 32, facing: 'down' }];
    api.commit({ ...s, items, player: { ...s.player, materials: { root_ale: 9, carrot_cider: 4, turnip: 3 } }, tavern: { ...s.tavern, casks: [cask(loose[0], 0, 'root_ale', 5, 3), cask(uid, 0, 'root_ale', 5, 20), cask(uid, 1, 'carrot_cider', 4, 6000)] } });
    api.commit({ ...api.state, player: { ...api.state.player, nextUid: uid + 1 } }); const now = await api.getItems(); view.setItems(now); build.setItems(now); t.itemsMoved?.(); await t.store.refresh();
    return { loose, rack: uid };
  });
  log(uids);
  await wait(1500); await shot('mixed');
  // Nothing but walking up to them.
  await page.evaluate(async (uid) => { const { api, me, view } = window.__ph3d; const c = view.centreOf(uid); for (const d of [70, 90, 110]) { const p = await api.walk({ x: c.x, y: c.y + d }); if (p?.length) { me.follow(p); break; } } }, uids.rack);
  await wait(3500); await shot('near-rack'); await doorMap('stair-map-rack');
  await tap(await spot(uids.loose[0]), 'young-open', 3000);
  await tap(await mid('.station-bag:not([hidden]) .sb-slot'), 'young-asks', 900);
  await wait(900); log('still in the cask', (await state()).casks);
  await tap(await mid('.station-bag:not([hidden]) .sb-need'), 'young-taken', 1500);
  await tap(await mid('.station-bag:not([hidden]) .sb-item'), 'fill', 3600);
  await tap(await mid('.station-bag:not([hidden]) .sb-slot'), 'undo-at-once', 1500);
  await tap(await mid('.station-bag:not([hidden]) .sb-item'), 'fill-again', 1200);
  await close();
  // Out of reach and back: the bubble beside it.
  const walk = async (x, y) => { await page.evaluate(async ([x, y]) => { const { api, me } = window.__ph3d; const p = await api.walk({ x, y }); if (p?.length) me.follow(p); }, [x, y]); await wait(4000); };
  await walk(240, 260); await shot('far'); await walk(230, 100); await shot('beside');
  // Up and down again: what the cellar tells you, then its button.
  const floor = (x, y) => page.evaluate(([x, y]) => { const { me, rig } = window.__ph3d; return rig.toScreen(me.c.root.position.clone().set(x, 0, y)); }, [x, y]);
  await walk(150, 270);
  await tap(await floor(2.85, 7.5), 'beside-foot', 3500);
  await tap(await floor(3.4, 6.2), 'beside-flank', 3500);
  await tap(await floor(1.5, 7.4), 'arrows', 5500);
  if ((await state()).room === 'cellar') await page.evaluate(() => window.__ph3d.places.walkToDoor('cellar_to_tavern'));
  await page.waitForFunction(() => window.__ph3d.view.room.kind === 'shop', null, { timeout: 30000 });
  await wait(2500); await shot('upstairs');
  await page.evaluate(() => window.__ph3d.places.walkToDoor('tavern_to_cellar'));
  await page.waitForFunction(() => window.__ph3d.view.room.kind === 'cellar', null, { timeout: 30000 });
  for (let i = 0; i < 5; i++) { await wait(1000); await shot('down'); }
  log(await state());
  await tap(await mid('.toast button'), 'collect', 7000);
  await shot('end');
} catch (e) { log(String(e).slice(0, 600)); await shot('fail'); }
await browser.close();
