// FIXLIST S-14: what floats in the void around the tavern / hotel (shots zoomed out + a list of small loose meshes outside the room).
// node e2e/tools/void-rocks-4dec.mjs <port> <outdir> [tag] [kind=shop|hotel]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5847';
const out = process.argv[3] ?? 'test-results/void-rocks';
const tag = process.argv[4] ?? 'shot';
const kind = process.argv[5] ?? 'shop';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&square=0`);
await page.waitForTimeout(4000);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.click().catch(() => {});
  await page.waitForTimeout(900);
}
await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
await page.waitForTimeout(2500);
if (kind !== 'shop') {
  await page.evaluate((k) => window.__ph3d.places.openKind(k), kind);
  await page.waitForTimeout(4000);
}
const S = async (n, wait = 900) => {
  await page.waitForTimeout(wait);
  await page.screenshot({ path: `${out}/${tag}-${kind}-${n}.png` });
  console.log('shot', n);
};
await page.evaluate(() => window.__ph3d.rig.zoomBy(0.45));
await S('01-out', 1500);
// Night (the stage's own switch if there is one).
const night = await page.evaluate(() => {
  const st = window.__ph3d.stage;
  if (typeof st.setNight === 'function') { st.setNight(true); return 'setNight'; }
  return Object.keys(st).join(',');
});
console.log('night', night);
await S('02-night', 1500);
await page.evaluate(() => { window.__ph3d.rig.turn(1); window.__ph3d.rig.turn(1); });
await S('03-night-turn', 1500);
await page.evaluate(() => window.__ph3d.rig.zoomBy(2.6));
await S('04-night-near', 1500);
// Small loose meshes: geometry bounding radius < 0.6 with a world position far from the room box.
const list = await page.evaluate(() => {
  const scene = window.__ph3d.stage.scene;
  const out = {};
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    const g = o.geometry;
    const t = g?.type ?? '?';
    const names = [];
    for (let p = o; p && names.length < 4; p = p.parent) if (p.name) names.push(p.name);
    const key = `${t}|${o.isInstancedMesh ? 'inst' + o.count : 'mesh'}|${names.join('<')}|${Array.isArray(o.material) ? 'multi' : o.material?.color?.getHexString?.()}`;
    out[key] = (out[key] ?? 0) + 1;
  });
  return Object.entries(out).filter(([k]) => /hedron|Sphere|Ico|Dodeca|Octa/.test(k));
});
console.log(JSON.stringify(list, null, 1));
console.log('errors', errors.slice(0, 3).join(' | ').slice(0, 300));
await browser.close();
