// GRAND HOTEL 7 DEC: the lobby's triangle and draw-call budget: per visible mesh tris (x instances), shadow casters, renderer.info.
// node e2e/tools/grand-hotel-tris.mjs <port>
import { chromium } from 'playwright';
const port = process.argv[2] ?? '5319';
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, hasTouch: true });
const page = await ctx.newPage();
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&world=one&square=0`);
await page.waitForTimeout(3500);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
  await page.waitForTimeout(800);
}
await page.waitForTimeout(3000);
const worlds = page.locator('button:has-text("Worlds"), [aria-label*="Worlds"]').first();
if (await worlds.count()) await worlds.dispatchEvent('click');
await page.waitForTimeout(800);
const row = page.locator('.tm-row:has-text("Grand Hotel")').first();
if (await row.count()) await row.dispatchEvent('click');
await page.waitForTimeout(4000);
const res = await page.evaluate(() => {
  const g = window.__ph3d;
  const scene = g.stage.scene;
  const r = g.stage.renderer;
  const rows = [];
  let total = 0, casters = 0, castTris = 0, meshes = 0;
  scene.traverseVisible((o) => {
    if (!o.isMesh) return;
    const geo = o.geometry;
    const n = o.isInstancedMesh ? o.count : 1;
    if (n === 0) return;
    meshes++;
    const tris = ((geo.index ? geo.index.count : geo.attributes.position?.count ?? 0) / 3) * n;
    total += tris;
    if (o.castShadow) { casters++; castTris += tris; }
    const path = []; for (let x = o; x && path.length < 5; x = x.parent) path.push(x.name || x.userData?.typeId || x.type);
    geo.computeBoundingBox?.();
    const b = geo.boundingBox ? geo.boundingBox.clone().applyMatrix4(o.matrixWorld) : null;
    rows.push({ tris, cast: o.castShadow, path: path.join('<'), at: b ? `${b.min.x.toFixed(1)},${b.min.z.toFixed(1)}..${b.max.x.toFixed(1)},${b.max.z.toFixed(1)}` : '' });
  });
  rows.sort((a, b) => b.tris - a.tris);
  const by = new Map();
  for (const x of rows) { const k = x.path.split('<').slice(-3).join('<'); const e = by.get(k) ?? { n: 0, cast: 0, tris: 0 }; e.n++; if (x.cast) e.cast++; e.tris += x.tris; by.set(k, e); }
  const groups = [...by.entries()].sort((a, b) => b[1].n - a[1].n).map(([k, e]) => k + ': ' + e.n + ' meshes, ' + e.cast + ' cast, ' + Math.round(e.tris) + ' tris');
  return { info: { calls: r.info.render.calls, tris: r.info.render.triangles, shadow: r.shadowMap.enabled }, total, meshes, casters, castTris, groups, top: rows.slice(0, 25).map((x) => `${Math.round(x.tris)} ${x.cast ? 'CAST' : ''} ${x.path} [${x.at}]`) };
});
console.log(JSON.stringify(res.info), 'meshes', res.meshes, 'scene tris', Math.round(res.total), 'casters', res.casters, 'caster tris', Math.round(res.castTris));
console.log(res.groups.join(' | '));
console.log(res.top.slice(0, 12).join(' | '));
await browser.close();
