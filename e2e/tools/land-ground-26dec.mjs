// LAND GROUND 26 DEC: snow, grass, path, water, a dug pit and ice crystals of one fixed island (seed 7), four camera angles, 360 x 780.
// node e2e/tools/land-ground-26dec.mjs <port> <outDir> [summer|winter] [hour] [spots a,b,..] [perf]   (dev server: npx vite --port <port> --strictPort in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const [port = '4879', out = 'out', season = 'winter', hour = '11', only = '', perf = ''] = process.argv.slice(2);
const SPOTS = { door: null, river: [51, 9, 20], pond: [43, 9, 51], slope: [66, 10, 40], coast: [11, 9, 45] };
const args = ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist', ...(perf ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [])];
const b = await chromium.launch({ args });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
page.on('console', (m) => { if (m.type() === 'error' && /shader|webgl|THREE/i.test(m.text())) errors.push(m.text().slice(0, 1500)); });
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
const wait = (ms) => page.waitForTimeout(ms);
mkdirSync(out, { recursive: true });
await page.goto(`http://127.0.0.1:${port}/three.html?notitle&e2e&stage=0&square=0&weather=clear&hour=${hour}${season === 'winter' ? '&season=midwinter' : ''}`, { timeout: 240000, waitUntil: 'domcontentloaded' });
const open = page.locator('button:has-text("Open my tavern")').first();
await open.waitFor({ timeout: 120000 });
await page.locator('input[type="text"], input:not([type])').first().fill('Tess').catch(() => {});
await open.dispatchEvent('click');
await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
await wait(4000);
if (season === 'summer') await page.evaluate(() => { window.__ph3d.api.getSeason = async () => null; });
await page.evaluate(async (root) => {
  const S = await import(`/@fs/${root}/shared/src/index.ts`);
  const a = window.__ph3d.api;
  const p = a.state.player;
  a.commit({ ...a.state, player: { ...p, materials: { ...p.materials, ice_crystal: 9, grass: 9 } }, realm: S.newRealm(7, undefined, 2) });
  a.realmGrid = null;
}, process.cwd().replaceAll('\\', '/'));
for (let i = 0; i < 4 && !(await page.evaluate(() => !!window.__ph3d.realm.active)); i++) { await page.evaluate(() => window.__ph3d.realm.enter()).catch(() => {}); await wait(6000); }
await page.evaluate(() => window.__ph3d.realm.e2e.arrivalSkip?.());
await wait(3000);
await page.addStyleTag({ content: '#ui > *:not(canvas){visibility:hidden!important}' });
/** A pit of 3 cells (one two deep) and three placed ice crystals beside the player, through the game's own rules. */
const digAndPlace = () => page.evaluate(async () => {
  const ph = window.__ph3d, a = ph.api, e = ph.realm.e2e, c = e.cell, log = [];
  const top = (x, z) => { let y = 23; while (y > 0 && ['air', 'water'].includes(e.kindAt(x, y, z))) y--; return y; };
  for (const [dx, dz, deep] of [[2, 0, 1], [2, 1, 2], [3, 1, 1], [-2, 2, 1]]) for (let d = 0; d < deep; d++) {
    const x = c.x + dx, z = c.z + dz, y = top(x, z) - d;
    for (let i = 0; i < 14; i++) { const r = await a.realmHit({ x, y, z }).catch((err) => ({ kind: String(err).slice(0, 80) })); await new Promise((ok) => setTimeout(ok, 220)); if (r?.kind !== 'hit') { log.push(r?.kind ?? 'null'); if (r?.kind === 'broken') break; } }
  }
  for (const [dx, dz] of [[-2, 0], [0, 3], [-1, -3]]) { const x = c.x + dx, z = c.z + dz; log.push((await a.realmPlace({ x, y: top(x, z), z, n: [0, 1, 0] }, 'ice_crystal'))?.kind); }
  await e.resync?.();
  return log.join(' ');
});
const MEASURE = () => new Promise((res) => {
  const d = []; let last = 0; const t0 = performance.now();
  const tick = (now) => { if (last) d.push(now - last); last = now; if (now - t0 < 5000) return requestAnimationFrame(tick); d.sort((p, q) => p - q); const s = window.__ph3d.realm.stats(); res({ p50: +d[d.length >> 1].toFixed(2), p95: +d[Math.floor(d.length * 0.95)].toFixed(2), calls: s.calls, triangles: s.triangles, worker: s.chunk?.workerMs, water: window.__ph3d.realm.e2e.water().buildMs }); };
  requestAnimationFrame(tick);
});
const cdp = await ctx.newCDPSession(page);
for (const [name, at] of Object.entries(SPOTS)) {
  if (only && !only.split(',').includes(name)) continue;
  if (at) await page.evaluate((s) => Promise.race([window.__ph3d.realm.e2e.walkNear(...s), new Promise((ok) => setTimeout(ok, 45000))]), at);
  await wait(1200);
  if (name === 'slope' || name === 'door') console.log('dig', await digAndPlace());
  await wait(1200);
  if (perf) {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await wait(1500);
    for (let i = 0; i < 2; i++) console.log('perf', name, season, JSON.stringify(await page.evaluate(MEASURE)));
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    continue;
  }
  for (const yaw of [0, 90, 180, 270]) {
    await page.screenshot({ path: `${out}/${name}-${yaw}.png` });
    await page.keyboard.down('c'); await wait(900); await page.keyboard.up('c'); await wait(700);
  }
  console.log(name, JSON.stringify(await page.evaluate(() => { const r = window.__ph3d.realm, s = r.stats(); return { cell: r.e2e.cell, calls: s.calls, triangles: s.triangles, ms: s.chunk.workerMs }; })));
}
console.log('errors', errors.length, errors.slice(0, 3).join(' | '));
await b.close();
