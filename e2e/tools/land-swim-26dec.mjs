// SWIM 26 DEC: poured water, then a tap swims into the pond, four camera angles, out again by keys (360 x 780).
// node e2e/tools/land-swim-26dec.mjs <port> <outDir> [summer|winter] [hour] [pour,pond]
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
  a.commit({ ...a.state, player: { ...p, materials: { ...p.materials, ice_crystal: 9, grass: 9, dirt: 9, sand: 9 }, gear: [...p.gear, 'bucket', 'rod'] }, realm: S.newRealm(7, undefined, 2) });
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

const V = page.viewportSize();
const ev = (f, x) => page.evaluate(f, x);
const st = () => ev(() => { const e = window.__ph3d.realm.e2e; const f = e.feet; return { x: +f.x.toFixed(2), y: +f.y.toFixed(2), z: +f.z.toFixed(2), cell: e.cell, fishing: !!window.__ph3d.api.fish }; });
const four = async (n) => { for (const yaw of [0, 90, 180, 270]) { await page.screenshot({ path: `${out}/${n}-${yaw}.png` }); await page.keyboard.down('c'); await wait(900); await page.keyboard.up('c'); await wait(700); } };
if (!only || only.includes('pour')) {
  await ev((s) => window.__ph3d.realm.e2e.walkNear(...s), SPOTS.door ?? SPOTS.slope).catch(() => {});
  console.log('dig', await digAndPlace());
  console.log('pour', await ev(async () => {
    const ph = window.__ph3d, a = ph.api, e = ph.realm.e2e, c = e.cell, log = [];
    const top = (x, z) => { let y = 23; while (y > 0 && ['', 'air', 'water'].includes(e.kindAt(x, y, z))) y--; return y; };
    for (const [dx, dz] of [[2, 1], [2, 1], [3, 1], [2, 0]]) { a.commit({ ...a.state, realm: { ...a.state.realm, bucket: 1 } }); const x = c.x + dx, z = c.z + dz; const r = await a.realmBucket({ x, y: top(x, z), z, n: [0, 1, 0] }); log.push(r.kind + (r.problem ?? '')); }
    for (const [dx, dz, id] of [[-1, 2, 'grass'], [0, 2, 'dirt'], [1, 2, 'sand'], [1, -1, 'grass'], [1, -2, 'grass']]) { const x = c.x + dx, z = c.z + dz; const r = await a.realmPlace({ x, y: top(x, z), z, n: [0, 1, 0] }, id); log.push(id + ' ' + r.kind + (r.problem ?? '')); }
    await e.resync?.(); return log.join(' / ');
  }));
  await wait(2500); await four('pour');
  // into the one-block ditch and out again, by keys
  const c0 = (await st()).cell;
  console.log('ditch swim', JSON.stringify(await ev(async (c) => { const r = await window.__ph3d.api.realmWalk({ x: c.x + 2, y: c.y - 1, z: c.z }); return r; }, c0)));
}
if (!only || only.includes('pond')) {
  const s = SPOTS.pond ?? SPOTS.river;
  await Promise.race([ev((q) => window.__ph3d.realm.e2e.walkNear(...q), s), wait(40000)]); await wait(1500);
  // nearest water columns, from close by to further in
  const w = await ev(() => { const e = window.__ph3d.realm.e2e, c = e.cell, o = []; for (let r = 1; r < 9; r++) for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) if (Math.max(Math.abs(dx), Math.abs(dz)) === r) for (let y = c.y; y > c.y - 3; y--) if (e.kindAt(c.x + dx, y, c.z + dz) === 'water' && e.kindAt(c.x + dx, y + 1, c.z + dz) !== 'water') { const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => e.kindAt(c.x + dx + a, y, c.z + dz + b) === 'water').length; o.push({ x: c.x + dx, y, z: c.z + dz, r, n }); } return o; });
  const goal = w.find((q) => q.r >= 3 && q.n === 4) ?? w.find((q) => q.n >= 3) ?? w[0];
  console.log('start', JSON.stringify(await st()), 'goal', JSON.stringify(goal));
  const tapAt = async (g) => { const p = await ev((q) => window.__ph3d.realm.e2e.screenOf(q.x, q.y, q.z, [0, 1, 0]), g); console.log('tap', JSON.stringify(p), 'inside', p.x > 0 && p.x < V.width && p.y > 0 && p.y < V.height); await page.touchscreen.tap(p.x, p.y); };
  await tapAt(goal);
  for (let i = 0; i < 6; i++) { await wait(650); await page.screenshot({ path: `${out}/film-${i}.png` }); console.log(JSON.stringify(await st())); }
  await wait(1500); await four('swim');
  // from the bank, across by keys: the speed in the water
  await ev((q) => window.__ph3d.realm.e2e.walkNear(...q), s); await wait(800);
  for (const k of ['a', 's']) { const p0 = await st(); await page.keyboard.down(k); const L = []; for (let i = 0; i < 8; i++) { await wait(250); L.push(await st()); if (L.length === 5) await page.screenshot({ path: `${out}/go-${k}.png` }); } await page.keyboard.up(k); console.log('cross', k, JSON.stringify(L.map((q) => [q.x, q.y, q.z]))); }
  await page.screenshot({ path: `${out}/go-x.png` });
  // the rod in the hand: from the water a tap walks out to the bank and casts
  const g2 = goal; const p9 = await ev((q) => window.__ph3d.realm.e2e.screenOf(q.x, q.y, q.z, [0, 1, 0]), g2);
  await ev((q) => window.__ph3d.realm.e2e.walkNear(...q), s); await wait(600);
  console.log('rod', JSON.stringify(await ev(() => { const a = window.__ph3d.api; const g = a.state.player.gear; const m = window.__ph3d.me?.c; return { gear: g, me: !!m, held: m?.heldBagTool ?? null }; })));
  await ev(async (q) => { const a = window.__ph3d.api; await a.realmWalk({ x: q.x, y: q.y, z: q.z }); window.R = await a.realmFish({ x: q.x, y: q.y, z: q.z }); }, g2);
  console.log('fish from the water', JSON.stringify(await ev(() => window.R)));
  // speed and out: the keys, each direction, until it is out
  for (const k of ['w', 'a', 's', 'd']) { const p0 = await st(); await page.keyboard.down(k); await wait(1000); const p1 = await st(); await wait(2500); await page.keyboard.up(k); await wait(300); const p2 = await st(); console.log('key', k, Math.hypot(p1.x - p0.x, p1.z - p0.z).toFixed(2), 'blocks/s', JSON.stringify([p0.cell, p1.cell, p2.cell])); }
  await page.screenshot({ path: `${out}/out-0.png` });
}
console.log('errors', errors.length, errors.slice(0, 3).join('|')); await b.close();
