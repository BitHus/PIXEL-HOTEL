// Tavern clutter check 18 Dec (coder): a NEW game's tavern, first view + overview turns. node e2e/_tavernClutter18.mjs <tag> [port] [WxH]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const TAG = process.argv[2] || 'before';
const PORT = process.argv[3] || '5631';
const [W, H] = (process.argv[4] || '412x915').split('x').map(Number);
const OUT = 'docs/art-sheets/tavern-clutter-18dec';
mkdirSync(OUT, { recursive: true });
const BASE = `http://localhost:${PORT}/three.html?e2e${process.env.Q || ''}`;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
const log = [];
page.on('pageerror', (e) => log.push('pageerror ' + String(e).slice(0, 200)));
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
const shot = (n) => page.screenshot({ path: `${OUT}/${TAG}-${W}-${n}.png`, scale: process.env.DEV ? 'device' : 'css' });
const wait = (ms) => page.waitForTimeout(ms);
await page.goto(BASE); await wait(5000);
// Title -> maker -> tavern (real taps where the buttons exist).
for (const t of ['Play', 'New game', 'Start']) { const l = page.getByRole('button', { name: t }).first(); if (await l.count()) { await l.click().catch(() => {}); await wait(1200); } }
if (await page.getByLabel('Display name').count()) {
  await page.getByLabel('Display name').fill('Tess');
  await page.getByText(/Next: your room|Open my tavern|Start/).first().click().catch(() => {});
  await wait(800);
  await page.getByText('Open my tavern').click().catch(() => {});
}
await wait(1500); await shot('01-first');
await wait(3500); await shot('02-settled');
// Screen points of world spots (cells): PTS='[[x,z,y,"label"],...]' prints where each lands in the settled shot.
if (process.env.PTS) console.log('pts', await page.evaluate((pts) => {
  const ph = window.__ph3d; const V = ph.rig.camera.position.constructor;
  return JSON.parse(pts).map(([x, z, y, l]) => { const s = ph.rig.toScreen(new V(x, y ?? 0, z)); return `${l}:${Math.round(s.x)},${Math.round(s.y)}`; }).join(' ');
}, process.env.PTS));
// Close-ups: FRAMES='{"name":[cx,cz,zoomFactor,turns]}' (cells): the avatar walks there (straight, look only), the view turns and zooms.
if (process.env.FRAMES) {
  for (const [name, [cx, cz, zf, turns]] of Object.entries(JSON.parse(process.env.FRAMES))) {
    await page.evaluate(([cx, cz, zf, turns]) => {
      const ph = window.__ph3d; ph.me.follow([{ x: cx * 32, y: cz * 32 }]);
      const r = ph.rig; r.resetYaw(); for (let k = 0; k < (turns || 0); k++) r.turn(1);
    }, [cx, cz, zf, turns]);
    await wait(4500);
    await page.evaluate((zf) => window.__ph3d.rig.zoomBy(zf), zf);
    await wait(1500); await shot(`10-${name}`);
    await page.evaluate((zf) => window.__ph3d.rig.zoomBy(1 / zf), zf);
  }
}
if (process.env.EVAL) console.log('eval', await page.evaluate(process.env.EVAL));
// What is drawn at screen points: HIT='[[sx,sy],...]' prints the first hit's name chain and world point.
if (process.env.HIT) console.log('hit', await page.evaluate((pts) => {
  const ph = window.__ph3d; const cam = ph.rig.camera; const V2 = cam.position.constructor;
  const out = [];
  for (const [sx, sy] of JSON.parse(pts)) {
    // An orthographic ray: unproject the near point, cast along the camera's forward.
    const ndc = new V2((sx / innerWidth) * 2 - 1, -(sy / innerHeight) * 2 + 1, -1).unproject(cam);
    const dir = new V2(0, 0, -1).transformDirection(cam.matrixWorld);
    let best = null;
    ph.stage.scene.traverseVisible((o) => {
      if (!o.isMesh || o.isInstancedMesh) return;
      const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
      const c = g.boundingSphere.center.clone().applyMatrix4(o.matrixWorld);
      const r = g.boundingSphere.radius * Math.max(o.matrixWorld.getMaxScaleOnAxis(), 1e-6);
      const t = c.clone().sub(ndc).dot(dir); const p = ndc.clone().add(dir.clone().multiplyScalar(t));
      if (p.distanceTo(c) > r) return;
      // Fine test: raycast this mesh.
      const ray = { origin: ndc, direction: dir };
      const hits = [];
      try { o.raycast({ ray: new (Object.getPrototypeOf(cam).constructor === Object ? Object : ph.rig.camera.constructor)(), camera: cam }, hits); } catch {}
      if (!best || t < best.t) best = { t, o, r };
    });
    const chain = []; for (let o = best?.o; o; o = o.parent) chain.push(o.name || o.type);
    out.push(`${sx},${sy}: ${chain.slice(0, 5).join('<')}`);
  }
  return out.join('\n');
}, process.env.HIT));
if (process.env.OVERVIEW !== '0') {
  await page.evaluate(() => { const r = window.__ph3d.rig; r.zoomBy(0.55); }); await wait(900); await shot('03-over');
  for (let k = 1; k <= 4; k++) { await page.evaluate(() => window.__ph3d.rig.turn(1)); await wait(1400); await shot(`04-turn${k}`); }
  await page.evaluate(() => { const r = window.__ph3d.rig; r.zoomBy(2.2); }); await wait(900); await shot('05-close');
}
console.log('errors', log);
await b.close();
