// L5 TAVERN PERF (measure tool, not a spec): a fresh save's tavern at 412x915, renderer.info (all passes) at the arrival view and a
// whole-room zoom, plus the cost by scene part (meshes, shadow casters, triangles), and a screenshot per view.
// node e2e/tools/tavern-perf.mjs <port> <tag>  -> docs/art-sheets/tavern-perf/<tag>-*.png + printed report
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const port = process.argv[2] ?? '5351';
const tag = process.argv[3] ?? 'before';
const out = 'docs/art-sheets/tavern-perf';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, hasTouch: true });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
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
await page.waitForTimeout(6000);
await page.waitForFunction(() => window.__ph3d?.view?.room?.kind === 'shop' && window.__ph3d.view.models.size > 5, null, { timeout: 30000 });
// Let the arrival framing settle the same way every run.
await page.waitForTimeout(3000);
await page.evaluate(() => { const g = window.__ph3d; g.rig.resetYaw(); g.rig.jumpTo({ x: g.view.room.w / 64, z: g.view.room.h / 64 }); g.rig.snapNow(); });
await page.waitForTimeout(800);
console.log('room', await page.evaluate(() => `${window.__ph3d.view.room.kind} id ${window.__ph3d.view.room.id} models ${window.__ph3d.view.models.size}`));
await page.addStyleTag({ content: '.guide-card,.guide3d,.toast,.place-ribbon{display:none!important}' });
const measure = () =>
  page.evaluate(async () => {
    const g = window.__ph3d;
    const r = g.stage.renderer;
    const samples = [];
    for (let i = 0; i < 6; i++) {
      await new Promise((ok) => requestAnimationFrame(() => ok()));
      samples.push({ calls: r.info.render.calls, tris: r.info.render.triangles });
    }
    const parts = [];
    for (const c of g.stage.scene.children) {
      let t = 0, n = 0, cast = 0, castT = 0, inst = 0;
      c.traverseVisible((o) => {
        if (!o.isMesh) return;
        const tri = ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1);
        n++;
        if (o.isInstancedMesh) inst++;
        t += tri;
        if (o.castShadow) { cast++; castT += tri; }
      });
      if (n) parts.push({ name: `${c.name || c.type}${c.userData?.kind ? ':' + c.userData.kind : ''}`, n, cast, t: Math.round(t), castT: Math.round(castT), inst });
    }
    parts.sort((a, b) => b.n - a.n);
    const by = {};
    for (const [, m] of g.view.models) {
      let t = 0, n = 0;
      m.model.traverse((o) => { if (o.isMesh) { n++; t += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
      const e = (by[m.typeId] ??= { n: 0, tris: 0, meshes: 0 });
      e.n++; e.tris += t; e.meshes += n;
    }
    const lights = [];
    g.stage.scene.traverse((o) => { if (o.isLight && o.visible) lights.push(`${o.type}${o.castShadow ? ' shadow' : ''}`); });
    return { samples, parts, fur: Object.entries(by).sort((a, b) => b[1].tris - a[1].tris).map(([k, e]) => `${k} x${e.n} ${Math.round(e.tris)}t ${e.meshes}m`), lights, shadowAuto: r.shadowMap.autoUpdate };
  });
const report = (label, m) => {
  const calls = m.samples.map((s) => s.calls), tris = m.samples.map((s) => s.tris);
  console.log(`== ${tag} ${label}: calls ${Math.min(...calls)}-${Math.max(...calls)}  tris ${Math.min(...tris)}-${Math.max(...tris)}  shadowAuto ${m.shadowAuto}`);
  for (const p of m.parts) console.log(`  ${p.name}: ${p.n} meshes (${p.inst} inst), ${p.cast} cast, ${p.t} tris, ${p.castT} cast tris`);
};
const a = await measure();
report('arrival', a);
console.log('  lights:', a.lights.join(', '));
console.log('  furniture:\n   ' + a.fur.join('\n   '));
await page.screenshot({ path: `${out}/${tag}-arrival.png` });
await page.evaluate(() => { const rig = window.__ph3d.rig; rig.zoomBy?.(0.5); });
await page.waitForTimeout(1500);
const w = await measure();
report('zoomed out', w);
await page.screenshot({ path: `${out}/${tag}-wide.png` });
console.log('errors', errs.length, errs[0] ?? '');
await browser.close();
