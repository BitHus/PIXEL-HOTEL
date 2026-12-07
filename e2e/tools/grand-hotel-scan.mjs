// GRAND HOTEL 7 DEC: lists every visible mesh in the lobby / landing that is tall and thin or does not touch the floor (pole hunt).
// node e2e/tools/grand-hotel-scan.mjs <port> [lobby|landing1]
import { chromium } from 'playwright';
const port = process.argv[2] ?? '5319';
const where = process.argv[3] ?? 'lobby';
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
await page.waitForTimeout(3500);
if (where === 'landing1') {
  await page.evaluate(() => { const me = window.__ph3d.me; me.c.walk([{ x: 96, y: 16 }]); me.c.pos = { x: 96, y: 16 }; });
  await page.waitForTimeout(1500);
  const b = page.locator('.hotel-lift button:has-text("Lantern")').first();
  if (await b.count()) await b.dispatchEvent('click');
  await page.waitForTimeout(3500);
}
const res = await page.evaluate(async () => {
  window.__all = false;
  const g = window.__ph3d;
  const THREE = await import('/node_modules/three/build/three.module.js').catch(() => null);
  const scene = g.stage.scene;
  const out = [];
  const name = (o) => { const p = []; for (let x = o; x && p.length < 6; x = x.parent) p.push(x.name || x.userData?.typeId || x.type); return p.join('<'); };
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh && !o.isInstancedMesh) return;
    let vis = true; for (let x = o; x; x = x.parent) if (!x.visible) vis = false;
    if (!vis || !o.geometry) return;
    o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
    const sx = b.max.x - b.min.x, sy = b.max.y - b.min.y, sz = b.max.z - b.min.z;
    const thin = sy > 0.6 && Math.max(sx, sz) < 0.35;
    const floating = b.min.y > 0.5 && sy > 0.4 && Math.max(sx, sz) < 0.5;
    if (thin || floating || window.__all) out.push(`${thin ? 'THIN' : ''}${floating ? 'FLOAT' : ''} ${name(o)} min(${b.min.x.toFixed(2)},${b.min.y.toFixed(2)},${b.min.z.toFixed(2)}) size(${sx.toFixed(2)},${sy.toFixed(2)},${sz.toFixed(2)}) inst=${o.isInstancedMesh ? o.count : 0} mat=${(o.material?.name || o.material?.type)}`);
  });
  return { room: g.view.room.id, out };
});
console.log('room', res.room);
console.log(res.out.join('\n'));
await browser.close();
