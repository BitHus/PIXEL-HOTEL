// TESTER 19 DEC LIVE H2 probe: a new game buys the candle stand ('lamp') and places it. node e2e/_h2lamp19.mjs port W H outdir
import { chromium } from 'playwright';
const [port = '5291', Ws = '412', Hs = '915', OUT = '.'] = process.argv.slice(2);
const W = +Ws, H = +Hs;
const KEY = 'ph3d:pixel-hotel.save.v56';
const URL0 = `http://localhost:${port}/three.html?e2e`;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const mk = async () => {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  return { ctx, page: await ctx.newPage() };
};
const boot = async (page, q = '') => {
  await page.goto(URL0 + q);
  await page.waitForTimeout(4000);
  if (await page.getByLabel('Display name').count()) {
    await page.getByLabel('Display name').fill('Tess');
    await page.getByText('Open my tavern').click();
  }
  await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 60000 });
  await page.waitForTimeout(5000);
};
let { ctx, page } = await mk();
await boot(page, '&square=0');
console.log('buy', JSON.stringify(await page.evaluate(() => window.__ph3d.api.buyCatalog('lamp'))));
await page.evaluate(() => window.__ph3d.inventory?.refresh?.());
await page.waitForTimeout(4000);
const box = () => page.evaluate(() => {
  const p = window.__ph3d.build.placer; const o = p.object; if (!o) return 'none';
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  o.updateMatrixWorld(true);
  o.traverse((c) => { if (!c.geometry) return; c.geometry.computeBoundingBox(); const bb = c.geometry.boundingBox;
    for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) {
      const v = o.position.clone().set(x, y, z).applyMatrix4(c.matrixWorld); const s = window.__ph3d.rig.toScreen(v);
      x0 = Math.min(x0, s.x); y0 = Math.min(y0, s.y); x1 = Math.max(x1, s.x); y1 = Math.max(y1, s.y); } });
  return `ghost x ${Math.round(x0)}..${Math.round(x1)} y ${Math.round(y0)}..${Math.round(y1)} valid=${p.valid} centre=${JSON.stringify(p.center)} visible=${o.visible}`;
});
await page.screenshot({ path: `${OUT}/${W}-0.png` });
console.log(await page.evaluate(async () => { const s = await window.__ph3d.api.getState?.(); const it = await window.__ph3d.api.getItems?.(); return JSON.stringify((it ?? s?.items ?? []).filter((i) => i.typeId === 'lamp')); }), await page.evaluate(() => Object.keys(window.__ph3d.api).slice(0,0).length));
console.log('start', await page.evaluate(() => window.__ph3d.build.startPlacing('lamp')), await box());
await page.waitForTimeout(1600);
console.log('settled', await box());
await page.screenshot({ path: `${OUT}/${W}-1.png` });
// a tap on free floor in the lower middle
await page.touchscreen.tap(W * 0.5, H * 0.55);
await page.waitForTimeout(800);
console.log('after floor tap', await box(), await page.evaluate(() => document.querySelector('.place-bar .ok')?.disabled));
await page.screenshot({ path: `${OUT}/${W}-2.png` });
await b.close();
