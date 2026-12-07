// GH-NEXT: the Grand Hotel lobby's draw cost BY PART (walls, floor, island, furniture, hotel props, dolls, avatar) at 412x915, the camera
// turned to 4 yaws at the arrival zoom and at a whole-room zoom: renderer.info (all passes) + per part meshes / tris / shadow-caster tris,
// and a screenshot per view.
// node e2e/tools/grand-hotel-perf.mjs <port> <tag>  -> docs/art-sheets/grand-hotel-perf/<tag>-<zoom>-y<yaw>.png + <tag>-report.txt
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const port = process.argv[2] ?? '5333';
const tag = process.argv[3] ?? 'before';
const out = 'docs/art-sheets/grand-hotel-perf';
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
await page.waitForTimeout(3000);
await page.addStyleTag({ content: '.guide-card,.guide3d,.toast,.place-ribbon{display:none!important}' });
const worlds = page.locator('button:has-text("Worlds"), [aria-label*="Worlds"]').first();
if (await worlds.count()) await worlds.dispatchEvent('click');
await page.waitForTimeout(800);
const row = page.locator('.tm-row:has-text("Grand Hotel")').first();
if (await row.count()) await row.dispatchEvent('click');
await page.waitForTimeout(4500);
const report = [`room id ${await page.evaluate(() => window.__ph3d.view.room.id)}`];

const parts = () =>
  page.evaluate(() => {
    const g = window.__ph3d;
    const scene = g.stage.scene;
    const w = g.view.world.group;
    const label = (o) => {
      for (let x = o; x; x = x.parent) {
        if (x.parent === w) {
          const i = w.children.indexOf(x);
          return i === 0 ? 'island+foundation' : i === 1 ? 'floor' : x.children.some((c) => c.isInstancedMesh) ? 'flies' : x.isMesh ? 'haze/smoke' : 'walls';
        }
        if (x === g.view.doors) return 'doors';
        if (x.name === 'lobbyLife') return 'dolls';
        if (x === g.view.group) return 'furniture';
        if (x.parent === scene) return x.name || x.type;
      }
      return '?';
    };
    const by = {};
    scene.traverseVisible((o) => {
      if (!o.isMesh) return;
      if (o.userData.shadowProxy) {
        const pg = o.geometry;
        const e = (by['shadow proxies'] ??= { meshes: 0, tris: 0, cast: 0, castTris: 0 });
        const t = (pg.index ? pg.index.count : pg.attributes.position.count) / 3;
        e.meshes++;
        e.cast++;
        e.castTris += t;
        return;
      }
      const n = o.isInstancedMesh ? o.count : 1;
      if (!n) return;
      const geo = o.geometry;
      const tris = ((geo.index ? geo.index.count : (geo.attributes.position?.count ?? 0)) / 3) * n;
      const k = label(o);
      const e = (by[k] ??= { meshes: 0, tris: 0, cast: 0, castTris: 0 });
      e.meshes++;
      e.tris += tris;
      if (o.castShadow) {
        e.cast++;
        e.castTris += tris;
      }
    });
    const i = g.stage.renderer.info.render;
    let cast = 0;
    for (const e of Object.values(by)) cast += e.castTris;
    return { calls: i.calls, tris: i.triangles, cast: Math.round(cast), by };
  });

const views = [
  ['arrive', 1],
  ['whole', 0.6],
];
for (const [name, zoom] of views) {
  for (const y of [0, 1.6, 3.2, 4.8]) {
    await page.evaluate(
      ([y, z]) => {
        const rig = window.__ph3d.rig;
        rig.resetYaw();
        rig.rotate(y);
        rig.rotateEnd?.();
        rig.zoomBy?.(z);
      },
      [y, zoom],
    );
    await page.waitForTimeout(1300);
    await page.screenshot({ path: `${out}/${tag}-${name}-y${y}.png` });
    const p = await parts();
    report.push(`${name} yaw ${y}: calls ${p.calls} tris ${p.tris} (shadow casters ${p.cast})`);
    if (y === 0)
      for (const [k, e] of Object.entries(p.by).sort((a, b) => b[1].tris - a[1].tris))
        report.push(`   ${k}: ${e.meshes} meshes, ${Math.round(e.tris)} tris, ${e.cast} casters ${Math.round(e.castTris)} tris`);
    await page.evaluate((z) => window.__ph3d.rig.zoomBy?.(1 / z), zoom);
  }
}
writeFileSync(`${out}/${tag}-report.txt`, [...report, `errors: ${errs.length} ${errs[0] ?? ''}`].join('\n'));
console.log(report.join('\n'), '\nerrors', errs.length, errs[0] ?? '');
await browser.close();
