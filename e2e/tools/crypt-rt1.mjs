// RT1 CRYPT NOT A VOID (FIXLIST M-2): before / after shots of the crypt at 412x915 + draw calls and triangles per shot.
// node e2e/tools/crypt-rt1.mjs <port> <outdir> [tag]   (dev server: npx vite --port <port> in client/; SEED env picks the floor)
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5315';
const out = process.argv[3] ?? 'docs/art-sheets/crypt-rt1';
const tag = process.argv[4] ?? 'shot';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript((seed) => {
  let a = seed >>> 0;
  Math.random = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}, Number(process.env.SEED ?? 7));
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&square=0`);
await page.waitForTimeout(4000);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.click().catch(() => {});
  await page.waitForTimeout(900);
}
await page.waitForTimeout(3000);
await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
await page.evaluate(() => void window.__ph3d.crypt.askEnter());
await page.waitForTimeout(900);
const yes = page.locator('.confirm-yes').first();
if (await yes.count()) await yes.dispatchEvent('click');
await page.waitForTimeout(3000);
await page.evaluate(() => {
  const run = window.__ph3d.api.state.run;
  run.enemies.length = 0;
  run.player.hp = run.player.maxHp = 999;
});
const stats = {};
const S = async (n, wait = 1200) => {
  await page.waitForTimeout(wait);
  // renderer.info resets every render: read it right after a frame.
  stats[n] = await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => {
    const ph = window.__ph3d;
    const i = ph.stage.renderer.info.render;
    const all = { calls: i.calls, tris: i.triangles };
    // The same frame without the RT1 parts (ground + dim rock: materials tagged 'rt1-fade'): the honest before / after on ONE map.
    const rt1 = [];
    ph.crypt.scene.traverse((o) => o.material?.customProgramCacheKey?.() === 'rt1-fade' && o.visible && rt1.push(o));
    if (!rt1.length) return ok(all);
    for (const o of rt1) o.visible = false;
    ph.stage.renderer.render(ph.crypt.scene, ph.crypt.camera);
    const wo = { calls: i.calls, tris: i.triangles };
    for (const o of rt1) o.visible = true;
    ok({ ...all, withoutRt1: wo });
  })));
  await page.screenshot({ path: `${out}/${tag}-${n}.png` });
  console.log('shot', n, JSON.stringify(stats[n]));
};
await S('01-start', 1500);
// Walk along the floor: put the player on floor cells farther and farther from the start (explores a corridor or the next room).
const spots = await page.evaluate(() => {
  const run = window.__ph3d.api.state.run;
  const m = run.map;
  const pc = Math.floor(run.player.x / 32), pr = Math.floor(run.player.y / 32);
  const fl = [];
  for (let r = 0; r < m.rows; r++) for (let c = 0; c < m.cols; c++) if (m.blocks[r * m.cols + c] === 'floor') fl.push({ c, r, d: Math.abs(c - pc) + Math.abs(r - pr) });
  fl.sort((a, b) => a.d - b.d);
  const pick = (d) => fl.find((f) => f.d >= d);
  return [pick(6), pick(12)].filter(Boolean);
});
let k = 2;
for (const s of spots) {
  await page.evaluate(([c, r]) => {
    const p = window.__ph3d.api.state.run.player;
    p.x = c * 32 + 16;
    p.y = r * 32 + 16;
  }, [s.c, s.r]);
  await S(`0${k++}-walk`, 1500);
}
await page.evaluate(() => window.__ph3d.rig.zoomBy?.(0.6));
await S('04-wide', 1200);
writeFileSync(`${out}/${tag}-stats.json`, JSON.stringify(stats, null, 1));
console.log('errors', errors.slice(0, 4).join(' | ').slice(0, 400));
await browser.close();
