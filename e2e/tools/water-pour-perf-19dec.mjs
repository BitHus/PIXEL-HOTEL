// WATER POUR PERF 19 DEC (coder): what ONE pour of water really costs on the land, with the camera standing still (perf-19dec.mjs walked
// the avatar to the nearest water to fill the bucket, so its "+13 calls / +6k tris" also measured a different view). The bucket is filled
// by the save (no walk), then poured on the flat cells right beside the avatar; draw calls, triangles and the water meshes are read
// before and after, at the same spot. Phone 360x780 @2.
// Usage: node e2e/tools/water-pour-perf-19dec.mjs <port> [basePath=/three.html] [pours=1]
import { chromium } from 'playwright';
const port = process.argv[2] ?? '5531';
const base = process.argv[3] ?? '/three.html';
const want = Number(process.argv[4] ?? '1');
const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
await page.goto(`http://localhost:${port}${base}?notitle&e2e&stage=0&hour=12&weather=clear`, { timeout: 240000, waitUntil: 'domcontentloaded' });
await page.waitForTimeout(4000);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.click().catch(() => {});
  await page.waitForTimeout(900);
}
await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
await page.waitForTimeout(3000);
await page.evaluate(() => {
  const a = window.__ph3d.api;
  if (!a.state.player.gear.includes('bucket')) a.state.player.gear.push('bucket');
});
for (let t = 0; t < 5; t++) {
  await page.evaluate(() => window.__ph3d.realm.enter()).catch(() => {});
  await page.waitForTimeout(6000);
  if (await page.evaluate(() => !!window.__ph3d?.realm.active).catch(() => false)) break;
}
await page.evaluate(() => window.__ph3d.realm.e2e.arrivalSkip?.());
await page.keyboard.press('Escape');
await page.waitForTimeout(2500);
/** Mean calls / triangles over 60 frames (the numbers move a little with life on the land). */
const measure = () =>
  page.evaluate(
    () =>
      new Promise((res) => {
        const r = window.__ph3d.stage.renderer;
        const c = [];
        const t = [];
        let n = 0;
        const tick = () => {
          c.push(r.info.render.calls);
          t.push(r.info.render.triangles);
          if (++n < 60) return requestAnimationFrame(tick);
          const w = window.__ph3d.realm.e2e.water();
          res({ calls: Math.round(c.reduce((a, v) => a + v, 0) / c.length), tris: Math.round(t.reduce((a, v) => a + v, 0) / t.length), water: { meshes: w.meshes, shown: w.shown, quads: w.quads, flowing: w.flowing }, feet: window.__ph3d.realm.e2e.cell });
        };
        requestAnimationFrame(tick);
      }),
  );
/** One frame's draw calls by object name (the mesh name, else its parent's): which part of the scene a change added. */
const byName = () =>
  page.evaluate(
    () =>
      new Promise((res) => {
        const r = window.__ph3d.stage.renderer;
        const orig = r.renderBufferDirect.bind(r);
        const tally = {};
        r.renderBufferDirect = (cam, scene, geo, mat, obj, group) => {
          let o = obj;
          while (o && !o.name) o = o.parent;
          const k = `${o?.name ?? obj.type}${o === obj ? '' : '>' + obj.type}${obj.isInstancedMesh ? '[i]' : ''}${mat.transparent ? '[t]' : ''}`;
          tally[k] = (tally[k] ?? 0) + 1;
          return orig(cam, scene, geo, mat, obj, group);
        };
        // Patched for exactly one frame (the realm renders once per frame).
        requestAnimationFrame(() => {
          r.renderBufferDirect = orig;
          res(tally);
        });
      }),
  );
const diff = (a, b) => {
  const out = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if ((a[k] ?? 0) !== (b[k] ?? 0)) out[k] = (b[k] ?? 0) - (a[k] ?? 0);
  return out;
};
await page.evaluate(() => window.__ph3d.realm.e2e.resync());
await page.waitForTimeout(1500);
const before = await measure();
const namesBefore = await byName();
console.log('before', JSON.stringify(before));
const poured = await page.evaluate(async (want) => {
  const ph = window.__ph3d;
  const r = ph.realm.e2e;
  const g = r.grid;
  const c = r.cell;
  ph.realm.select('@bucket');
  const top = (x, z) => {
    for (let y = g.h - 2; y > 0; y--) {
      const id = g.cells[(y * g.d + z) * g.w + x];
      if (id !== 0) return id === 255 ? -1 : y;
    }
    return -1;
  };
  const here = top(c.x, c.z);
  let pours = 0;
  const tried = [];
  for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2], [2, 2], [-2, 2], [2, -2], [-2, -2], [3, 0], [0, 3]]) {
    if (pours >= want) break;
    const x = c.x + dx;
    const z = c.z + dz;
    const y = top(x, z);
    if (y !== here) continue;
    ph.api.state.realm.bucket = 1;
    await r.water(); // keeps the hook honest; the bucket is re-read by the next sync
    const before = (ph.api.state.realm.water ?? []).length;
    const res = await ph.api.realmBucket({ x, y, z, n: [0, 1, 0] });
    tried.push(res.kind === 'refused' ? res.problem : res.kind);
    if (res.kind === 'poured') {
      await r.resync();
      pours++;
    }
    if ((ph.api.state.realm.water ?? []).length <= before) continue;
  }
  return { pours, tried, water: (ph.api.state.realm.water ?? []).length };
}, want);
console.log('pour', JSON.stringify(poured));
await page.waitForTimeout(4000);
const after = await measure();
console.log('after', JSON.stringify(after));
console.log('calls by name, after - before', JSON.stringify(diff(namesBefore, await byName())));
console.log(`delta calls ${after.calls - before.calls}, tris ${after.tris - before.tris}, water meshes ${after.water.meshes - before.water.meshes}, quads ${after.water.quads - before.water.quads}; errors ${errs.length}`);
if (errs.length) console.log(errs.join('\n'));
await b.close();
