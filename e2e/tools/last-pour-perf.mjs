// DEV: what The Last Pour costs: build time of the model, triangles and draws of the crypt, frame times with the processor 4x slower.
// Usage: PORT=5877 node e2e/tools/last-pour-perf.mjs   (a PC card draws the pixels: this is not a phone)
import { chromium } from 'playwright';
const { PORT = '5877' } = process.env;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, deviceScaleFactor: 2 })).newPage();
await page.addInitScript(() => { let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; });
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://127.0.0.1:${PORT}/three.html?notitle&e2e&stage=0`, { timeout: 120000 });
const name = page.locator('input[type="text"], input:not([type])').first();
await name.waitFor({ timeout: 120000 }).catch(() => {});
if (await name.count()) await name.fill('Tess');
for (const t of ['Next: your room', 'Open my tavern']) { const b = page.locator(`button:has-text("${t}")`).first(); if (await b.count()) await b.dispatchEvent('click'); await page.waitForTimeout(900); }
await page.waitForFunction(() => window.__ph3d?.surprise, null, { timeout: 90000 });
const cdp = await page.context().newCDPSession(page);
// The first of a look is finished (models/finish.ts), the next ones reuse its meshes.
const build = (finish) => page.evaluate(async (finish) => {
  const { createMob } = await import('/src/three/mobs/createMob.ts');
  const out = [];
  for (let i = 0; i < 6; i++) { const a = performance.now(); createMob('last_pour', { standout: true, finish }).dispose(); out.push(+(performance.now() - a).toFixed(1)); }
  return out;
}, finish);
console.log('build ms', await build('oak'), await build('patina'));
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
console.log('build ms, 4x slower', await build('claret'), await build('reserve'));
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
await page.evaluate(async () => {
  const { bossLookOf } = await import('/src/three/crypt/bossLook.ts');
  let seed = 1;
  while (bossLookOf({ seed }).kind === 'bone_king' || bossLookOf({ seed }).finish !== 'oak') seed++;
  const { api, crypt } = window.__ph3d;
  const run = await api.dungeonStart();
  delete run.runes; delete run.packs;
  run.seed = seed;
  run.player.maxHp = run.player.hp = 400;
  run.enemies = [{ ...run.enemies[0], id: 901, kind: 'bone_king', x: run.player.x - 36, y: run.player.y - 36, hp: 60, maxHp: 60, windupMs: 0, cooldownMs: 1e9, path: [], repathMs: 0 }];
  run.traps = undefined;
  api.state = { ...api.state, run };
  await crypt.enter(run, false);
});
await page.waitForTimeout(6500);
if (process.env.OUT) await page.screenshot({ path: process.env.OUT });
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
for (let n = 0; n < 3; n++) console.log('frames, 4x slower', await page.evaluate(() => new Promise((done) => {
  const f = [];
  let last = 0;
  const tick = (t) => {
    if (last) f.push(t - last);
    last = t;
    if (f.length < 240) return requestAnimationFrame(tick);
    f.sort((a, b) => a - b);
    done({ mean: +(f.reduce((a, b) => a + b) / f.length).toFixed(2), p50: +f[120].toFixed(1), p95: +f[228].toFixed(1) });
  };
  requestAnimationFrame(tick);
})));
console.log('info', await page.evaluate(() => { const g = window.__ph3d; const r = g.renderer ?? g.stage?.renderer ?? g.view?.renderer; return r ? { ...r.info.render } : Object.keys(g).slice(0, 60); }));
await browser.close();
