// WALLS WHILE YOU TURN AND WALK (27 Dec, owner's phone: walls came up half and vanished). Turns a full circle and walks, in the crypt or the
// mine, at 360x780, and measures every frame how high each big block and each thing on a wall stands. Prints what JUMPED on screen (a height
// change faster than an eased one can be) and saves film strips of the same turn, so before and after can lie side by side.
// node e2e/tools/walls-turn-27dec.mjs <port> <outdir> <crypt|mine> [--seed=5] [--varied] [--cells=14] [--strip=8] [--fine=24] [--slow=4]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const [port, out, place] = process.argv.slice(2);
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d;
mkdirSync(out, { recursive: true });
const root = process.cwd().replaceAll('\\', '/');
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, serviceWorkers: 'block' });
await ctx.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => /shader/i.test(m.text()) && errors.push(m.text()));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&square=0&stage=0`);
await page.waitForFunction(() => !!window.__ph3d || !!document.querySelector('input'), null, { timeout: 120000 });
await page.waitForTimeout(2500);
await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
await page.getByText('Open my tavern', { exact: true }).click();
await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 60000 });
await page.waitForTimeout(1500);
await page.evaluate(async (place) => {
  const a = window.__ph3d.api;
  a.commit({ ...a.state, player: { ...a.state.player, level: 6 } });
  if (place === 'crypt') { await a.forge('basic_sword'); await a.holdTool?.('weapon'); }
  void window.__ph3d[place].askEnter();
}, place);
for (let i = 0; i < 8 && !(await page.evaluate((p) => window.__ph3d[p].active, place)); i++) {
  await page.waitForTimeout(800);
  const y = page.locator('[data-run="random"], .confirm-take, button:has-text("Take it"), .mine-lift-btn[data-depth="1"], .confirm-yes').first();
  if (await y.count()) await y.dispatchEvent('click');
}
await page.waitForFunction((p) => window.__ph3d[p].active, place, { timeout: 20000 });
await page.waitForTimeout(1500);
// The same floor every time: a fixed seed, no foes.
await page.evaluate(async ({ place, root, seed, varied }) => {
  const { newRun, newCaveRun } = await import(/* @vite-ignore */ `/@fs/${root}/shared/src/dungeon/run.ts`);
  const r0 = window.__ph3d.api.state.run;
  const o = { seed, round: 2, xp: 0, gear: [], potions: 0, dodge: true, mobs: true, life: true, fight2: true, varied };
  const r = place === 'crypt' ? newRun(o) : newCaveRun({ ...o, depth: 2 });
  window.__ph3d.api.state.run = { ...r, seed, map: { ...r.map, n: 77 }, traps: undefined, enemies: [], packs: undefined, player: { ...r0.player, hp: 200, maxHp: 200, path: [], targetEnemyId: null, x: r.player.x, y: r.player.y } };
}, { place, root: arg('root', root), seed: Number(arg('seed', 5)), varied: process.argv.includes('--varied') });
await page.waitForTimeout(2500);
await page.evaluate((place) => {
  // Every drawn frame: key (place on the ground) -> top height, for blocks; mesh + place for the smaller things.
  const g = window.__ph3d, ren = g.stage.renderer, own = ren.render.bind(ren);
  const box = new WeakMap(), ids = new Map(), known = new Set(); // known = it was drawn before: a first look at a new place is no jump
  let prev = null, at = 0;
  const rec = (window.__rec = { jumps: [], born: 0, frames: 0, ms: [], calls: 0, tris: 0 });
  ren.render = (scene, cam) => {
    own(scene, cam);
    if (!g[place].active || !cam.isOrthographicCamera || cam.zoom <= 0 || scene.children.length < 3) return;
    const now = performance.now(), dt = Math.min(200, now - at), V = cam.position.constructor;
    at = now;
    const big = new Map();
    scene.traverseVisible((o) => {
      if (!o.isInstancedMesh || o.count === 0 || o.material.transparent) return;
      let b = box.get(o.geometry);
      if (!b) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); b = o.geometry.boundingBox; box.set(o.geometry, b); }
      const e = o.instanceMatrix.array;
      const tall = b.max.y - b.min.y, wide = Math.min(b.max.x - b.min.x, b.max.z - b.min.z);
      if (!ids.has(o.uuid)) ids.set(o.uuid, ids.size);
      for (let i = 0; i < o.count; i++) {
        const k = i * 16, sy = Math.hypot(e[k + 4], e[k + 5], e[k + 6]), sx = Math.hypot(e[k], e[k + 1], e[k + 2]);
        if (tall * sy < 0.12) continue;
        const block = wide * sx > 0.7 && wide * sx < 3.5;
        const x = e[k + 12], z = e[k + 14], top = e[k + 13] + b.max.y * sy;
        // Something wholly under the floor is not seen.
        const key = block ? `B${x.toFixed(1)},${z.toFixed(1)}` : `s${ids.get(o.uuid)}:${o.name}:${x.toFixed(1)},${z.toFixed(1)}`;
        const was = big.get(key);
        if (!was || was.top < top) big.set(key, { top: Math.max(0, top), x, z, what: `${o.name}#${o.geometry.attributes.position.count}` });
      }
    });
    rec.frames++; rec.ms.push(dt); rec.calls = Math.max(rec.calls, ren.info.render.calls); rec.tris = Math.max(rec.tris, ren.info.render.triangles);
    if (!prev) for (const k of big.keys()) known.add(k);
    if (prev) {
      const near = (p) => { const v = new V(p.x, 0.6, p.z).project(cam); return Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95; };
      const judge = (key, a, b) => { const d = Math.abs((a?.top ?? 0) - (b?.top ?? 0)); if (!a && !known.has(key)) { known.add(key); if (near(b) && b.top > 0.35) rec.born++; return; } if (d > 0.35 && d / Math.max(dt, 16) > 0.02 && near(a ?? b)) rec.jumps.push([key, +(a?.top ?? 0).toFixed(2), +(b?.top ?? 0).toFixed(2), rec.frames, (a ?? b).what]); };
      for (const [k, b] of big) judge(k, prev.get(k), b);
      for (const [k, a] of prev) if (!big.has(k)) judge(k, a, undefined);
    }
    prev = big;
  };
}, place);
const report = async (name) => {
  const r = await page.evaluate(() => { const r = window.__rec, j = r.jumps; const s = r.ms.slice(1).sort((a, b) => a - b); const o = { frames: r.frames, msMid: Math.round(s[s.length >> 1]), ms95: Math.round(s[Math.floor(s.length * 0.95)]), calls: r.calls, tris: r.tris, born: r.born, blocks: j.filter((x) => x[0][0] === 'B').length, things: j.filter((x) => x[0][0] === 's').length, sample: [...j.filter((x) => x[0][0] === 'B').slice(0, 5), ...j.filter((x) => x[0][0] === 's').slice(0, 5)] }; Object.assign(r, { born: 0, jumps: [], frames: 0, ms: [], calls: 0, tris: 0 }); return o; });
  console.log(place, name, JSON.stringify(r));
};
await page.waitForTimeout(500);
if (Number(arg('slow', 1)) > 1) await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: Number(arg('slow', 1)) }); // a slow phone's processor, more or less
await report('still');
// A slow full turn, as two fingers do it: 2 degrees a frame.
await page.evaluate((place) => new Promise((done) => { let i = 0; const f = () => { window.__ph3d[place].rotate(Math.PI / 90); if (++i < 180) requestAnimationFrame(f); else { window.__ph3d[place].rotateEnd(); done(); } }; requestAnimationFrame(f); }), place);
await page.waitForTimeout(700);
await report('turn');
// A walk to the farthest floor and back.
const walk = async () => page.evaluate(async ({ place, cells }) => {
  const a = window.__ph3d.api, r = a.state.run, C = r.map.cols, U = 32;
  const kinds = r.dig?.kinds;
  const open = (k) => r.map.blocks[k] === 'floor' && !(kinds && kinds[k]);
  const from = Math.floor(r.player.y / U) * C + Math.floor(r.player.x / U), d = new Map([[from, 0]]), q = [from];
  for (const k of q) for (const s of [1, -1, C, -C]) if (!d.has(k + s) && open(k + s)) { d.set(k + s, d.get(k) + 1); q.push(k + s); }
  const to = q.filter((k) => d.get(k) <= cells).at(-1);
  await a.dungeonInput({ t: 'click_point', x: ((to % C) + 0.5) * U, y: (Math.floor(to / C) + 0.5) * U });
  return d.get(to);
}, { place, cells: Number(arg('cells', 14)) });
console.log('walk cells', await walk());
await page.waitForTimeout(Number(arg('cells', 14)) * 320);
await report('walk');
// Film strip: the same turn in stills.
const n = Number(arg('strip', 8));
for (let i = 0; i < n; i++) {
  await page.evaluate(({ place, a }) => { window.__ph3d[place].rotate(a); window.__ph3d[place].rotateEnd(); }, { place, a: i === 0 ? 0 : (Math.PI * 2) / n });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/${place}-rest-${i}.png` });
}
await page.evaluate(() => { window.__rec.jumps = []; });
for (let i = 0; i < Number(arg('fine', 0)); i++) { // small steps, one picture each, no rest between: what a turning player sees
  await page.evaluate((p) => window.__ph3d[p].rotate(Math.PI / 60), place);
  await page.screenshot({ path: `${out}/${place}-fine-${String(i).padStart(2, '0')}.png` });
}
console.log('errors', errors.length, errors.slice(0, 3).join(' | ').slice(0, 900));
await browser.close();
