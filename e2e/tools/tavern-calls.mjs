// WHO DRAWS WHAT (measure tool): a fresh tavern at 360 x 780 on the real GPU, every draw call of one frame by scene path, main and shadow pass,
// at four yaws. node e2e/tools/tavern-calls.mjs <port> <outDir> <tag> [--list]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const [port, out, tag, list] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, hasTouch: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://127.0.0.1:${port}/three.html?notitle&e2e&world=one&square=0&hour=20`, { timeout: 120000 });
const nm = page.getByLabel('Display name');
await Promise.race([nm.waitFor({ timeout: 90000 }), page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 })]).catch(() => {});
if (await nm.count()) await nm.fill('Tess');
for (const t of ['Next: your room', 'Open my tavern']) {
  const l = page.locator(`button:has-text("${t}")`).first();
  if (await l.count()) await l.dispatchEvent('click');
  await page.waitForTimeout(900);
}
await page.waitForFunction(() => window.__ph3d?.view?.room?.kind === 'shop' && window.__ph3d.view.models.size > 5, null, { timeout: 90000 });
await page.waitForTimeout(6000);
await page.addStyleTag({ content: '.guide-card,.guide3d,.toast,.place-ribbon{display:none!important}' });
const frame = () => page.evaluate(async () => {
  const g = window.__ph3d, r = g.stage.renderer, seen = [];
  const org = r.renderBufferDirect;
  const path = (o) => { const p = []; for (let c = o; c && c.parent; c = c.parent) p.unshift(c.name || c.userData?.kind || c.type); return p.join('/'); };
  r.renderBufferDirect = function (cam, sc, geo, mat, obj, grp) {
    const m = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    seen.push(`${cam.isOrthographicCamera && cam !== g.stage.camera && /Depth|Distance/.test(mat.type) ? 'S' : 'M'} ${path(obj)} [${mat.type.replace('Mesh', '').replace('Material', '')} ${m?.color?.getHexString?.() ?? ''}${m?.map ? ' map' : ''}${m?.transparent ? ' tr' : ''}${m?.emissive?.getHex?.() ? ' em' : ''}${m?.emissiveMap ? ' emap' : ''}${m?.side ? ' s' + m.side : ''} r${m?.roughness ?? ''} m${m?.metalness ?? ''}${m?.name ? ' ' + m.name : ''}${m?.vertexColors ? ' vc' : ''}] ${Math.round((geo.index ? geo.index.count : geo.attributes.position?.count ?? 0) / 3)}t${obj.isInstancedMesh ? ' x' + obj.count : ''}`);
    return org.apply(this, arguments);
  };
  let best = [], max = 0;
  for (let i = 0; i < 90; i++) { seen.length = 0; await new Promise((ok) => requestAnimationFrame(ok)); await new Promise((ok) => setTimeout(ok, 0)); max = Math.max(max, r.info.render.calls); if (seen.length > best.length) best = [...seen]; }
  r.renderBufferDirect = org;
  return { best, max, tris: r.info.render.triangles };
});
let y = 0;
for (const yaw of [0, 90, 180, 270]) {
  if (yaw) { await page.keyboard.down('c'); await page.waitForTimeout(900); await page.keyboard.up('c'); await page.waitForTimeout(900); }
  const f = await frame();
  const s = f.best.filter((x) => x[0] === 'S').length;
  console.log(`== ${tag} yaw ~${yaw}: info ${f.max} calls, ${f.tris} tris; recorded ${f.best.length} (main ${f.best.length - s}, shadow ${s})`);
  if (list && y++ === 0) { const n = {}; for (const k of f.best) n[k] = (n[k] ?? 0) + 1; for (const [k, v] of Object.entries(n)) console.log(` ${v} ${k}`); }
  await page.screenshot({ path: `${out}/${tag}-${yaw}.png` });
}
console.log('page errors', errs.length, errs[0] ?? '');
await browser.close();
