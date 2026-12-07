// TESTER 7 DEC MED-1: a wall torch placed from the bag must show its ghost inside the free view (not under the Worlds disc).
// node e2e/tools/wall-ghost-med1.mjs [port=5310] [W=412] [H=915] -> docs/art-sheets/wall-ghost-med1/<W>-*.png + the ghost box per moment
import { chromium } from 'playwright';
import { mkdirSync } from 'fs';
import { fileURLToPath } from 'url';
const port = process.argv[2] || '5310';
const W = +process.argv[3] || 412, H = +process.argv[4] || 915;
const OUT = fileURLToPath(new URL('../../docs/art-sheets/wall-ghost-med1', import.meta.url));
mkdirSync(OUT, { recursive: true });
const KEY = 'ph3d:pixel-hotel.save.v54';
const URL0 = `http://localhost:${port}/three.html?e2e`;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const mk = async () => {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  return { ctx, page: await ctx.newPage() };
};
const boot = async (page, q = "") => {
  await page.goto(URL0 + q);
  await page.waitForTimeout(4000);
  if (await page.getByLabel('Display name').count()) {
    await page.getByLabel('Display name').fill('Tess');
    await page.getByText('Next: your room').click();
    await page.getByText('Open my tavern').click();
  }
  await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 60000 });
  await page.waitForTimeout(5000);
};
// 1: a new game, then a wall torch in the bag.
let { ctx, page } = await mk();
await boot(page);
const save = JSON.parse(await page.evaluate((k) => localStorage.getItem(k), KEY));
await ctx.close();
const uid = Math.max(0, ...save.state.items.map((i) => i.uid)) + 1;
save.state.items.push({ uid, typeId: 'wall_torch', ownerId: save.state.items[0]?.ownerId ?? 1, roomId: null, x: 0, y: 0, facing: 'down', onItemUid: null });
({ ctx, page } = await mk());
await page.addInitScript(([k, p]) => {
  if (!sessionStorage.getItem('seeded')) {
    localStorage.setItem(k, p);
    sessionStorage.setItem('seeded', '1');
  }
}, [KEY, JSON.stringify(save)]);
await boot(page, "&square=0");
// 2: into the tavern, the camera near the front (as a player who walked down), then place the torch from the bag.
// (square=0: the game opens in the tavern)
await page.waitForTimeout(8000);
const box = () =>
  page.evaluate(() => {
    const p = window.__ph3d.build.placer;
    const o = p.object;
    if (!o) return 'none';
    // The screen box of the ghost (as build3d screenRectOf): every mesh bounding-box corner projected.
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    o.updateMatrixWorld(true);
    o.traverse((c) => {
      if (!c.geometry) return;
      c.geometry.computeBoundingBox();
      const bb = c.geometry.boundingBox;
      for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) {
        const v = o.position.clone().set(x, y, z).applyMatrix4(c.matrixWorld);
        const s = window.__ph3d.rig.toScreen(v);
        x0 = Math.min(x0, s.x); y0 = Math.min(y0, s.y); x1 = Math.max(x1, s.x); y1 = Math.max(y1, s.y);
      }
    });
    return `ghost box x ${Math.round(x0)}..${Math.round(x1)} y ${Math.round(y0)}..${Math.round(y1)} (view ${innerWidth}x${innerHeight}) valid=${p.valid}`;
  });
await page.evaluate(() => { const r = window.__ph3d.view.room; window.__ph3d.rig.jumpTo({ x: r.w / 64, z: r.h / 32 - 1.5 }); window.__ph3d.rig.zoomBy(1.4); window.__ph3d.rig.zoomBy(1.4); });
await page.waitForTimeout(800);
await page.screenshot({ path: `${OUT}/${W}-0-before.png`, scale: 'css' });
const ok = await page.evaluate(() => window.__ph3d.build.startPlacing('wall_torch'));
console.log('startPlacing', ok, 'at once:', await box());
await page.screenshot({ path: `${OUT}/${W}-1-start.png`, scale: 'css' });
await page.waitForTimeout(1600);
console.log('after 1.6 s:', await box());
await page.screenshot({ path: `${OUT}/${W}-2-settled.png`, scale: 'css' });
if (process.env.MED1_DEBUG) {
  console.log(await page.evaluate(() => { const p = window.__ph3d.build.placer; return JSON.stringify({ c: p.center, side: p.side, room: [window.__ph3d.view.room.w, window.__ph3d.view.room.h] }); }));
  await page.evaluate(() => window.__ph3d.rig.pan(0, 200));
  await page.waitForTimeout(300);
  console.log("after pan 0,200:", await box());
  console.log(await page.evaluate(() => { const o = window.__ph3d.build.placer.object; const out = []; o.traverse((c) => { if (c.geometry) { c.geometry.computeBoundingBox(); const b = c.geometry.boundingBox; out.push(c.name + ":" + c.type + ":" + [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z].map((v) => v.toFixed(2)).join("x") + " vis=" + c.visible); } }); return out.join(" ; "); }));
}
await b.close();
