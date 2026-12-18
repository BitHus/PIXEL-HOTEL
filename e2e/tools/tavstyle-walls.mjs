// BIG-TAV-0 WALL AUDIT (artist, 18 Dec): the real game's tavern and cellar, every wall. Three jobs:
//  shots  = each area (hall, bar, kitchen, brewhouse, cellar) from the four view turns, start layout and a dense player layout;
//  probe  = a geometry check in the live scene: every triangle of the building (shell dressing, frame, windows, garland) and of the
//           other pieces that reaches INTO a placed piece's box (triangle / box test, the box shrunk 0.03 so touching is fine);
//  sweep  = each wall piece type hung at every spot the rules accept on every wall (back, left, right, front), probed, taken off again;
//           the same for a few tall floor pieces along every wall.
// Usage: node e2e/tools/tavstyle-walls.mjs <outdir> [port] [steps=info,start,sweep,tall,dense,cellar]   (needs the dev server)
// Look tool, not a spec. Writes <outdir>/walls/*.png and <outdir>/walls.json.
import { chromium } from 'playwright';
import fs from 'node:fs';
const out = process.argv[2];
const port = process.argv[3] ?? '5471';
const steps = (process.argv[4] ?? 'info,start,sweep,tall,dense,cellar').split(',');
const W = 1100, H = 800;
fs.mkdirSync(`${out}/walls`, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
const wait = (ms) => page.waitForTimeout(ms);
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0&square=0${process.env.Q || ''}`);
await wait(4000);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
  await wait(800);
}
await page.waitForFunction(() => window.__ph3d?.view?.room?.kind === 'shop' && window.__ph3d.view.models.size > 5, null, { timeout: 60000 });
await wait(6000);
await page.addStyleTag({ content: '.guide-card,.guide3d,.place-ribbon,.toast,[class*="toast"],.hud3d,.hud3d-top,.orders3d,#hud,.hotbar3d,[class*="hotbar"],[class*="guide"],[class*="quill"],[class*="edge-chip"]{display:none!important}' });

// ---------- the probe (runs in the page) ----------
await page.evaluate(() => {
  const ph = window.__ph3d;
  const PAL = { 'be4a2f': 'rust', 'd77643': 'clay', 'ead4aa': 'cream', 'e4a672': 'sand', 'b86f50': 'oak', '733e39': 'walnut', '3e2731': 'outline', 'a22633': 'crimson', 'e43b44': 'red', 'f77622': 'orange', 'feae34': 'gold', 'fee761': 'butter', '63c74d': 'lime', '3e8948': 'green', '265c42': 'forest', '193c3e': 'pine', '124e89': 'navy', '0099db': 'sky', '2ce8f5': 'cyan', 'ffffff': 'white', 'c0cbdc': 'silver', '8b9bb4': 'steel', '5a6988': 'slate', '3a4466': 'dusk', '262b44': 'night', '181425': 'ink', 'ff0044': 'magenta', '68386c': 'plum', 'b55088': 'orchid', 'f6757a': 'rose', 'e8b796': 'skin', 'c28569': 'tan' };
  const V = ph.rig.camera.position.constructor;
  const triCache = new Map();
  // World-space triangles of a mesh: Float32Array of 9 numbers per triangle (instanced meshes: every instance).
  function trisOf(o) {
    const key = o.uuid + ':' + o.geometry.uuid + ':' + (o.count ?? '') + ':' + o.matrixWorld.elements.map((n) => n.toFixed(3)).join(',');
    let t = triCache.get(key);
    if (t) return t;
    const pos = o.geometry.attributes.position; const idx = o.geometry.index; const n = idx ? idx.count : pos.count;
    const inst = o.isInstancedMesh ? o.count : 1;
    t = new Float32Array(n * 3 * inst);
    const v = new V(); const m = o.matrixWorld.clone(); const im = o.matrixWorld.clone();
    let k = 0;
    for (let q = 0; q < inst; q++) {
      if (o.isInstancedMesh) { o.getMatrixAt(q, im); m.multiplyMatrices(o.matrixWorld, im); } else m.copy(o.matrixWorld);
      for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(m); t[k++] = v.x; t[k++] = v.y; t[k++] = v.z; }
    }
    triCache.set(key, t);
    if (triCache.size > 4000) triCache.clear();
    return t;
  }
  // Triangle / axis-aligned box overlap (separating axes; Akenine-Moller). c = box centre, h = half sizes, t = 9 numbers at offset o.
  function triBox(c, h, t, o) {
    const v = [[t[o] - c[0], t[o + 1] - c[1], t[o + 2] - c[2]], [t[o + 3] - c[0], t[o + 4] - c[1], t[o + 5] - c[2]], [t[o + 6] - c[0], t[o + 7] - c[1], t[o + 8] - c[2]]];
    for (let a = 0; a < 3; a++) { const mn = Math.min(v[0][a], v[1][a], v[2][a]); const mx = Math.max(v[0][a], v[1][a], v[2][a]); if (mn > h[a] || mx < -h[a]) return false; }
    const e = [[v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], [v[2][0] - v[1][0], v[2][1] - v[1][1], v[2][2] - v[1][2]], [v[0][0] - v[2][0], v[0][1] - v[2][1], v[0][2] - v[2][2]]];
    for (let i = 0; i < 3; i++) for (let a = 0; a < 3; a++) {
      // axis = unit(a) x e[i]
      const ax = a === 0 ? [0, -e[i][2], e[i][1]] : a === 1 ? [e[i][2], 0, -e[i][0]] : [-e[i][1], e[i][0], 0];
      const p = v.map((q) => q[0] * ax[0] + q[1] * ax[1] + q[2] * ax[2]);
      const r = h[0] * Math.abs(ax[0]) + h[1] * Math.abs(ax[1]) + h[2] * Math.abs(ax[2]);
      if (Math.min(...p) > r || Math.max(...p) < -r) return false;
    }
    const nx = e[0][1] * e[1][2] - e[0][2] * e[1][1], ny = e[0][2] * e[1][0] - e[0][0] * e[1][2], nz = e[0][0] * e[1][1] - e[0][1] * e[1][0];
    const d = nx * v[0][0] + ny * v[0][1] + nz * v[0][2];
    const r = h[0] * Math.abs(nx) + h[1] * Math.abs(ny) + h[2] * Math.abs(nz);
    return Math.abs(d) <= r;
  }
  function meshesUnder(root) { const a = []; root.traverse((o) => { if (o.isMesh && o.geometry?.attributes?.position) a.push(o); }); return a; }
  function visible(o) { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }
  // The solid PART boxes of a model: one box per mesh (a banner pole and its cloth are two boxes, not one big empty one).
  function partBoxes(model) {
    const boxes = [];
    for (const o of meshesUnder(model)) {
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (m?.transparent && (m.opacity ?? 1) < 0.5) continue;
      const t = trisOf(o); if (!t.length) continue;
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (let i = 0; i < t.length; i += 3) for (let a = 0; a < 3; a++) { if (t[i + a] < lo[a]) lo[a] = t[i + a]; if (t[i + a] > hi[a]) hi[a] = t[i + a]; }
      boxes.push({ lo, hi });
    }
    return boxes;
  }
  const colourOf = (o) => { const m = Array.isArray(o.material) ? o.material[0] : o.material; const hx = m?.color?.getHexString?.() ?? '?'; return (m?.map ? 'tex:' : '') + (PAL[hx] ?? '#' + hx); };
  // A merged (vertex-coloured) mesh: the palette name nearest to the colour of the triangle's first corner.
  const srgb = (v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
  const palRgb = Object.entries(PAL).map(([h, n]) => [n, parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]);
  const vcName = (o, corner) => {
    const col = o.geometry.attributes.color; const idx = o.geometry.index; const v = idx ? idx.getX(corner) : corner;
    const mc = (Array.isArray(o.material) ? o.material[0] : o.material).color;
    const c = [srgb(col.getX(v) * mc.r), srgb(col.getY(v) * mc.g), srgb(col.getZ(v) * mc.b)];
    let best = '?', bd = 1e9;
    for (const [n, r, g, b] of palRgb) { const d = Math.hypot(c[0] - r, c[1] - g, c[2] - b); if (d < bd) { bd = d; best = n; } }
    return best;
  };
  const nameOf = (o) => { const c = []; for (let p = o; p && c.length < 4; p = p.parent) if (p.name) c.push(p.name); return c.join('<'); };
  /**
   * Everything that reaches into the pieces `uids` (default: every placed piece): the building / dressing ("shell") and other pieces.
   * Returns one line per (piece, offender): how deep the offender reaches into the piece's part boxes.
   */
  window.__probe = (uids, opts = {}) => {
    const view = ph.view; view.group.updateMatrixWorld(true);
    const models = view.models; const SHR = opts.shrink ?? 0.03;
    const owner = new Map();
    for (const [uid, m] of models) for (const o of meshesUnder(m.model)) owner.set(o, uid);
    // Things standing on a surface belong with the piece under them.
    const under = new Map(view.items.map((i) => [i.uid, i.onItemUid]));
    // The room draws its pieces as merged BATCHES (the models themselves are not drawn): the batch meshes are the pieces again, skip them.
    const batch = new Set();
    for (const g of [view.batchFloor, view.batchTall, ...Object.values(view.batchWall ?? {})]) if (g) for (const o of meshesUnder(g)) batch.add(o);
    const all = meshesUnder(ph.stage.scene).filter((o) => !batch.has(o) && (owner.has(o) || visible(o)) && !o.isSprite && !o.isPoints && !o.isLine);
    const res = [];
    for (const uid of uids ?? [...models.keys()]) {
      const m = models.get(uid); if (!m) continue;
      const boxes = partBoxes(m.model);
      const hits = new Map();
      for (const o of all) {
        const ou = owner.get(o);
        if (ou === uid || (ou !== undefined && (under.get(ou) === uid || under.get(uid) === ou || (under.get(ou) != null && under.get(ou) === under.get(uid))))) continue;
        if (ou === undefined && opts.skipShell) continue;
        if (ou !== undefined && opts.skipItems) continue;
        const mm = Array.isArray(o.material) ? o.material[0] : o.material;
        if (!mm || mm.visible === false || (mm.transparent && (mm.opacity ?? 1) < 0.5) || mm.blending === 2 || mm.depthWrite === false) continue; // light pools, glows, decals
        const t = trisOf(o);
        for (const b of boxes) {
          const h = [0, 1, 2].map((a) => Math.max(0.002, (b.hi[a] - b.lo[a]) / 2 - SHR));
          if (h.filter((x) => x <= 0.004).length) continue; // a part thinner than the shrink: skip (it cannot hold anything)
          const c = [0, 1, 2].map((a) => (b.hi[a] + b.lo[a]) / 2);
          for (let i = 0; i < t.length; i += 9) {
            if (Math.max(t[i], t[i + 3], t[i + 6]) < c[0] - h[0] || Math.min(t[i], t[i + 3], t[i + 6]) > c[0] + h[0] || Math.max(t[i + 1], t[i + 4], t[i + 7]) < c[1] - h[1] || Math.min(t[i + 1], t[i + 4], t[i + 7]) > c[1] + h[1] || Math.max(t[i + 2], t[i + 5], t[i + 8]) < c[2] - h[2] || Math.min(t[i + 2], t[i + 5], t[i + 8]) > c[2] + h[2]) continue;
            if (!triBox(c, h, t, i)) continue;
            const key = (ou !== undefined ? 'item:' + models.get(ou).typeId : 'shell:' + (nameOf(o) || '-')) + '|' + (mm.vertexColors && o.geometry.attributes.color && !o.isInstancedMesh ? vcName(o, i / 3) : colourOf(o));
            let e = hits.get(key);
            if (!e) hits.set(key, e = { n: 0, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] });
            e.n++;
            // the part of the triangle's box that lies inside the piece's box = how far it reaches in
            for (let a = 0; a < 3; a++) {
              const mn = Math.max(c[a] - h[a], Math.min(t[i + a], t[i + 3 + a], t[i + 6 + a])); const mx = Math.min(c[a] + h[a], Math.max(t[i + a], t[i + 3 + a], t[i + 6 + a]));
              if (mn < e.lo[a]) e.lo[a] = mn; if (mx > e.hi[a]) e.hi[a] = mx;
            }
          }
        }
      }
      const it = view.items.find((i) => i.uid === uid);
      for (const [key, e] of hits) {
        const d = [0, 1, 2].map((a) => Number((e.hi[a] - e.lo[a]).toFixed(2)));
        if (Math.min(...d) < (opts.minReach ?? 0.04)) continue; // grazing (a candle standing on a table top, a plate against a wall face)
        res.push({ uid, type: m.typeId, at: it ? `${it.x},${it.y}${it.wallSide ? ' ' + it.wallSide + ' z' + (it.z ?? 0) : ''}` : '', who: key, tris: e.n, reach: d, y: [Number(e.lo[1].toFixed(2)), Number(e.hi[1].toFixed(2))], x: [Number(e.lo[0].toFixed(2)), Number(e.hi[0].toFixed(2))], z: [Number(e.lo[2].toFixed(2)), Number(e.hi[2].toFixed(2))] });
      }
    }
    return res;
  };
  // Place one piece through the real GameAPI, show it, probe it, take it off again. Returns null when the rules refuse the spot.
  window.__try = async (typeId, at, opts) => {
    const a = ph.api; const st = a.state;
    const uid = st.nextUid++;
    st.items.push({ uid, typeId, ownerId: st.player.id, roomId: null, x: 0, y: 0, facing: 'down', onItemUid: null });
    let ok = null;
    try { ok = await a.placeItem(uid, at); } catch (e) { ok = null; }
    const it = a.state.items.find((i) => i.uid === uid);
    if (!ok || !it || it.roomId === null) { const k = a.state.items.findIndex((i) => i.uid === uid); if (k >= 0) a.state.items.splice(k, 1); return null; }
    ph.view.setItems(a.state.items);
    const r = window.__probe([uid], opts);
    const pose = { x: it.x, y: it.y, side: it.wallSide ?? 'back', z: it.z ?? 0 };
    if (!opts?.keep) { await a.pickUpItem(uid); const k = a.state.items.findIndex((i) => i.uid === uid); if (k >= 0) a.state.items.splice(k, 1); ph.view.setItems(a.state.items); }
    return { pose, hits: r, uid };
  };
});

const shot = (n) => page.screenshot({ path: `${out}/walls/${n}.png` });
// Frame a box of cells (centre x, z; half size) and shoot it from the four turns.
const freeze = () => page.evaluate(() => { const r = window.__ph3d.rig; if (window.__frame) return; r.pan = () => {}; r.jumpTo = () => {}; const fr = r.frame.bind(r); r.frame = () => r.camera.zoom; window.__frame = fr; });
const look = async (name, x, z, half, turns = [0, 1, 2, 3]) => {
  await freeze();
  for (const k of turns) {
    await page.evaluate(([k]) => { const r = window.__ph3d.rig; r.resetYaw(); for (let i = 0; i < k; i++) r.turn(1); }, [k]);
    await wait(1300);
    await page.evaluate(([x, z, half]) => { const g = window.__ph3d; const V = g.stage.scene.position.constructor; const pts = []; for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (const y of [0, 2.3]) pts.push(new V(x + dx * half, y, z + dz * half)); window.__frame(pts, { x: 0, y: 0, w: innerWidth, h: innerHeight }, 3); }, [x, z, half]);
    await wait(500);
    await shot(`${name}-t${k}`);
  }
};
const result = fs.existsSync(`${out}/walls.json`) ? JSON.parse(fs.readFileSync(`${out}/walls.json`)) : {};
const save = () => fs.writeFileSync(`${out}/walls.json`, JSON.stringify(result, null, 1));

const info = await page.evaluate(async () => {
  const ph = window.__ph3d; const S = await import('/@id/@pixel-hotel/shared').catch(() => null);
  const room = ph.view.room;
  return { room: { id: room.id, kind: room.kind, shape: room.shape, level: room.level, w: room.w, h: room.h, backRooms: room.backRooms, wallStyle: room.wallStyle, floorStyle: room.floorStyle }, shared: !!S, season: await ph.api.getSeason?.().catch?.(() => null), items: ph.view.items.map((i) => `${i.typeId}@${i.x},${i.y}${i.onItemUid ? ' on' : ''}${i.wallSide ? ' ' + i.wallSide : ''}`) };
});
if (steps.includes('info')) { console.log(JSON.stringify(info, null, 1)); result.info = info; save(); }

if (steps.includes('start')) {
  result.start = await page.evaluate(() => window.__probe());
  console.log('start layout probe:', result.start.length, 'lines');
  for (const l of result.start) console.log(' ', l.type, l.at, '<-', l.who, 'reach', l.reach.join('x'), 'y', l.y.join('..'));
  save();
  const [cw, ch] = [info.room.w / 32, info.room.h / 32];
  await look('start-all', cw / 2, ch / 2, Math.max(cw, ch) / 2 + 1);
  if (process.env.AREAS) for (const [n, x, z, half] of JSON.parse(process.env.AREAS)) await look(`start-${n}`, x, z, half);
}

if (steps.includes('sweep') || steps.includes('tall')) {
  const types = JSON.parse(fs.readFileSync(new URL('../../shared/data/furniture.json', import.meta.url)));
  const dir = new URL('../../shared/data/furniture/', import.meta.url);
  for (const f of fs.readdirSync(dir)) types.push(...JSON.parse(fs.readFileSync(new URL(f, dir))));
  const tav = types.filter((t) => t.placeIn === 'both' || t.placeIn === 'shop');
  if (steps.includes('sweep')) {
    let walls = tav.filter((t) => t.wall && !/^pressed_(?!turnip)/.test(t.id));
    if (process.env.TYPES) walls = walls.filter((t) => process.env.TYPES.split(',').includes(t.id));
    const STEP = Number(process.env.STEP ?? 32);
    result.sweep = {};
    for (const t of walls) {
      const r = await page.evaluate(async ([id, STEP]) => {
        const room = window.__ph3d.view.room; const res = { placed: 0, bySide: {}, hits: [] };
        const add = (p) => { if (!p) return; res.placed++; res.bySide[p.pose.side] = (res.bySide[p.pose.side] ?? 0) + 1; for (const h of p.hits) res.hits.push(h); };
        // Every run of every wall (shared wallRuns: back, left, right, front), a spot each STEP px, a high and a low hang.
        const S = await import('/@id/@pixel-hotel/shared');
        for (const run of S.wallRuns(room)) {
          const seen = new Set();
          for (const hi of [true, false]) for (let u = run.from + STEP / 2; u < run.to; u += STEP) {
            const at = run.side === 'back' ? { center: { x: u, y: run.line - (hi ? 56 : 8) }, facing: 'down', snap: true }
              : { center: run.side === 'front' ? { x: u, y: run.line } : { x: run.line, y: u }, facing: 'down', snap: true, side: run.side, mid: hi ? 44 : 20 };
            const p = await window.__try(id, at);
            if (p) { const k = `${p.pose.x},${p.pose.y},${p.pose.z}`; if (seen.has(k)) continue; seen.add(k); add(p); }
          }
        }
        return res;
      }, [t.id, STEP]);
      result.sweep[t.id] = r;
      const shell = r.hits.filter((h) => h.who.startsWith('shell'));
      console.log(t.id, 'placed', r.placed, JSON.stringify(r.bySide), 'spots with shell hits', new Set(shell.map((h) => h.at)).size, 'item hits', r.hits.length - shell.length);
      save();
    }
  }
  if (steps.includes('tall')) {
    const ids = (process.env.TALL ?? 'bookshelf,pantry,wine_rack,display_case,glass_cabinet,stone_fireplace,brick_oven,folding_screen,keg_rack,shelf,weapon_rack,coat_rack,banner_stand,claw_cabinet,golden_oak,stove,bar,sofa,chair').split(',').filter((id) => tav.some((t) => t.id === id));
    result.tall = {};
    for (const id of ids) {
      const r = await page.evaluate(async ([id]) => {
        const room = window.__ph3d.view.room; const res = { placed: 0, hits: [] };
        // Only the cells that touch a wall, the piece's back to that wall.
        const S = await import('/@id/@pixel-hotel/shared');
        const spots = [];
        for (const run of S.wallRuns(room)) for (let u = run.from + 16; u < run.to; u += 32) {
          if (run.side === 'back') spots.push([u, run.line + 16, 'down']);
          if (run.side === 'front') spots.push([u, run.line - 16, 'up']);
          if (run.side === 'left') spots.push([run.line + 16, u, 'right']);
          if (run.side === 'right') spots.push([run.line - 16, u, 'left']);
        }
        for (const [x, y, facing] of spots) {
          const p = await window.__try(id, { center: { x, y }, facing, snap: true }, { skipItems: true });
          if (p) { res.placed++; for (const h of p.hits) res.hits.push({ ...h, facing }); }
        }
        return res;
      }, [id]);
      result.tall[id] = r;
      console.log(id, 'placed', r.placed, 'spots with shell hits', new Set(r.hits.map((h) => h.at + h.facing)).size);
      save();
    }
  }
}

if (steps.includes('dense')) {
  // A lived-in tavern: wall pieces hung greedily along every wall, a few tall pieces against the walls. Kept, probed, shot.
  const want = (process.env.DENSE ?? 'banner,sign,menu_board,mug_shelf,antler_mount,wall_clock,dartboard,tankard_rack,window_curtains,hanging_lantern,iron_chandelier,kings_banner,mounted_fish,wall_torch,spice_bundle,wall_mirror,brass_wall_lantern,stage_curtain,midwinter_lantern_string,claw_fair_bunting,herb_swag,pewter_rack,spice_rack,rod_rack,jewel_window,gilded_vault_door,curio_shelf,pick_rack,whistle_rack,renown_swing_sign').split(',');
  const r = await page.evaluate(async ([want]) => {
    const room = window.__ph3d.view.room; const placed = [];
    let k = 0;
    for (let y = -64; y <= room.h; y += 32) for (let x = 24; x < room.w; x += 40) {
      const id = want[k % want.length];
      const p = await window.__try(id, { center: { x, y: y + (k % 2 ? 8 : 56) }, facing: 'down', snap: true }, { keep: true });
      if (p) { placed.push(`${id}@${p.pose.x},${p.pose.y}`); k++; }
    }
    for (const side of ['left', 'right', 'front']) for (let u = 24; u < (side === 'front' ? room.w : room.h); u += 56) for (let v = 0; v <= (side === 'front' ? room.h : room.w); v += 32) {
      const id = want[k % want.length];
      const center = side === 'front' ? { x: u, y: v } : { x: v, y: u };
      const p = await window.__try(id, { center, facing: 'down', snap: true, side, mid: k % 2 ? 22 : 42 }, { keep: true });
      if (p) { placed.push(`${id}@${p.pose.x},${p.pose.y} ${side}`); k++; }
    }
    return { placed, hits: window.__probe() };
  }, [want]);
  result.dense = r; save();
  console.log('dense placed', r.placed.length, 'hit lines', r.hits.length);
  const [cw, ch] = [info.room.w / 32, info.room.h / 32];
  await wait(1500);
  await look('dense-all', cw / 2, ch / 2, Math.max(cw, ch) / 2 + 1);
  if (process.env.AREAS) for (const [n, x, z, half] of JSON.parse(process.env.AREAS)) await look(`dense-${n}`, x, z, half);
}

if (steps.includes('cellar')) {
  try {
    await page.evaluate(() => { const st = window.__ph3d.api.state; st.player.level = Math.max(st.player.level, 5); st.player.gems = 99999; st.player.gold = 99999; });
    await page.evaluate(() => window.__ph3d.places.openKind('cellar', true));
    await wait(6000);
    const c = await page.evaluate(() => { const v = window.__ph3d.view; return { kind: v.room.kind, w: v.room.w, h: v.room.h, level: v.room.level, items: v.items.map((i) => `${i.typeId}@${i.x},${i.y}`) }; });
    console.log('cellar', JSON.stringify(c));
    result.cellar = { room: c, start: await page.evaluate(() => window.__probe()) };
    save();
    if (c.kind === 'cellar') await look('cellar-start', c.w / 64, c.h / 64, Math.max(c.w, c.h) / 64 + 1);
  } catch (e) { console.log('cellar failed', String(e).slice(0, 300)); }
}
console.log('errors', errs.length, errs.slice(0, 4).join(' / '));
await browser.close();
