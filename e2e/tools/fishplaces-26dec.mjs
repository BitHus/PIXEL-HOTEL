// FISHING 26 DEC: what the film (fishfilm-25dec.mjs) does not show, with real touches: the pond from four sides, a too early and a missed tap, and a
// line on your own land. node e2e/tools/fishplaces-26dec.mjs <port> <outdir> [only=yaw,early,miss,land]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '4871', out = 'tools/out/fishplaces', only = 'yaw,early,miss,land'] = process.argv.slice(2);
const want = new Set(only.split(','));
mkdirSync(out, { recursive: true });
const [W, H] = [360, 780];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, serviceWorkers: 'block', locale: 'en-US' });
await ctx.routeWebSocket(/.*/, (ws) => ws.close());
await ctx.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
const wait = (ms) => page.waitForTimeout(ms);
const shot = (name) => page.screenshot({ path: `${out}/${name}.png` });
const cdp = await ctx.newCDPSession(page);
let isDown = false;
const down = async (p) => { if (isDown) return; isDown = true; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 1, x: p.x, y: p.y }] }); };
const up = async () => { if (!isDown) return; isDown = false; await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
const tap = async (p) => { await down(p); await wait(60); await up(); };
const dbg = () => page.evaluate(() => window.__ph3d.lake.fishDebug());
const phase = async (name, ms = 20000) => page.waitForFunction((n) => (window.__ph3d.lake.fishDebug()?.phase ?? 'none') === n, name, { timeout: ms, polling: 'raf' }).then(() => true, () => false);
const texts = () => page.evaluate(() => [...document.querySelectorAll('.toast:not([hidden]), .fish-say:not(.off), .catch-show')].map((t) => t.textContent.slice(0, 90)).filter(Boolean));
const panel = () => page.evaluate(() => { const e = document.querySelector('.fish-reel'); return e.hidden ? 'away' : e.classList.contains('up') ? 'up' : 'sliding'; });

/** Holds with the thumb on the water (not on the panel) until the fight is over. */
async function fight(name) {
  const thumb = { x: W / 2, y: H * 0.3 };
  let mid = false;
  const t0 = Date.now();
  for (;;) {
    const s = await dbg();
    if (!s) break;
    if (s.phase === 'reel') {
      if (!mid && Date.now() - t0 > 1300) { mid = true; await shot(`${name}-reel`); }
      if ((s.tension ?? 0) < 0.6 && s.boxPos + s.boxVel * 0.15 < s.fishPos) await down(thumb); else await up();
    }
    await wait(40);
  }
  await up();
  await wait(1900);
  await shot(`${name}-catch`);
  return texts();
}
async function hookAndFight(name) {
  if (!(await phase('bite'))) return 'no bite';
  await wait(400);
  await shot(`${name}-bite`);
  await tap({ x: W / 2, y: H * 0.3 });
  if (!(await phase('reel', 3000))) return 'not hooked';
  return fight(name);
}

await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0&hour=12&weather=clear`, { timeout: 120000 });
const nameBox = page.getByLabel('Display name');
await Promise.race([nameBox.waitFor({ timeout: 90000 }), page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 })]).catch(() => {});
if (await nameBox.count()) {
  await nameBox.fill('Robin');
  for (const t of ['Next: your room', 'Open my tavern']) if (await page.getByText(t).count()) { await page.getByText(t).first().click().catch(() => {}); await wait(900); }
}
await page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 });
await wait(2500);
const rod = () => page.evaluate(() => { const a = window.__ph3d.api; if (!a.state.player.gear.includes('basic_rod')) a.state = { ...a.state, player: { ...a.state.player, gear: [...a.state.player.gear, 'basic_rod'] } }; });
await rod();

if (want.has('yaw') || want.has('early') || want.has('miss')) {
  await page.evaluate(() => window.__ph3d.places.enterPark());
  await wait(4500);
  await page.evaluate(async () => { const { api, me } = window.__ph3d; const p = await api.walk({ x: 272, y: 48 }); if (p) me.follow(p, null, false); });
  await wait(500);
  await page.waitForFunction(() => !window.__ph3d.me.c.walking, null, { timeout: 20000 });
  await wait(1200);
}
/** Casts at the first open pond point the finger can reach (no stroller, duck or hedge under it). */
async function cast() {
  for (let round = 0; round < 3; round++) for (const [x, y] of [[330, 120], [300, 112], [360, 110], [300, 128], [400, 100]]) {
    const p = await page.evaluate(([x, y]) => { const { rig, me } = window.__ph3d; const v = me.c.root.position.clone(); v.set(x / 32, -0.14, y / 32); return rig.toScreen(v); }, [x, y]);
    if (p.x < 20 || p.x > W - 20 || p.y < 90 || p.y > H - 60) continue;
    await tap(p);
    await wait(250);
    const under = await page.evaluate(() => ({ line: window.__ph3d.lake.fishing, pos: { ...window.__ph3d.me.pos } }));
    if (process.env.WHY) { await shot('why'); console.log('  tap', x, y, JSON.stringify(p), JSON.stringify(under), JSON.stringify(await texts())); }
    if (await phase('wait', 6000)) return { tap: [x, y], bobber: await wait(1500).then(dbg).then((d) => d && [Math.round(d.x * 32), Math.round(d.z * 32)]) };
  }
  return null;
}
const settle = async () => { await page.evaluate(() => { window.__ph3d.lake.walkedAway(); }); await wait(1600); };

if (want.has('yaw')) for (const q of [0, 1, 2, 3]) {
  if (q) { await page.evaluate(() => window.__ph3d.rig.turn(1)); await wait(1500); }
  console.log('yaw', q * 90, 'cast', JSON.stringify(await cast()), 'end', JSON.stringify(await hookAndFight(`yaw${q * 90}`)));
  await settle();
}
if (want.has('early')) {
  await cast();
  const before = await panel();
  await tap({ x: W / 2, y: H * 0.3 });
  await wait(500);
  await shot('early');
  console.log('early: panel', before, '->', await panel(), 'phase', (await dbg())?.phase ?? 'none', JSON.stringify(await texts()));
  await wait(1500);
  console.log('early, then again:', JSON.stringify(await cast()));
  await settle();
}
if (want.has('miss')) {
  await cast();
  await phase('bite');
  await wait(300);
  const at = await panel();
  await phase('none', 6000);
  await wait(450);
  await shot('miss');
  console.log('miss: panel', at, '->', await panel(), JSON.stringify(await texts()));
  await wait(1500);
  console.log('miss, then again:', JSON.stringify(await cast()));
  await settle();
}
if (want.has('land')) {
  await page.evaluate(() => window.__ph3d.realm.enter());
  await page.waitForFunction(() => window.__ph3d.realm.active, null, { timeout: 30000 });
  await wait(4000);
  await rod();
  // From 180 on: there the home pond is in the picture from the road; after that cast you stand on its bank.
  for (const q of [2, 3, 0, 1]) {
    for (let i = q === 2 ? 2 : 1; i > 0; i--) { await page.evaluate(() => window.__ph3d.realm.turn(1)); await wait(1200); }
    let r = null;
    const seen = await page.evaluate(() => {
      const e = window.__ph3d.realm.e2e, g = e.grid, f = e.feet, list = [];
      for (let z = g.z0; z < g.z0 + g.size; z++) for (let x = g.x0; x < g.x0 + g.size; x++) for (let y = 30; y > 0; y--) { const k = e.kindAt(x, y, z); if (k === 'air') continue; if (k === 'water') list.push({ x, y, z, d: Math.hypot(x + 0.5 - f.x, z + 0.5 - f.z) }); break; }
      return { feet: { ...f }, n: list.length, near: list.sort((a, b) => a.d - b.d).slice(0, 60).map((c) => ({ ...c, s: e.screenOf(c.x, c.y, c.z, [0, 1, 0]) })) };
    });
    if (q === 2) console.log('land: feet', JSON.stringify(seen.feet), 'water columns', seen.n, 'nearest', JSON.stringify(seen.near[0]));
    for (const c of seen.near.filter((c) => c.s && c.s.x > 30 && c.s.x < W - 30 && c.s.y > 110 && c.s.y < H - 160).sort((a, b) => Math.abs(a.d - 3.5) - Math.abs(b.d - 3.5)).slice(0, 5)) {
      await tap(c.s);
      if (await phase('wait', 9000)) { r = c; break; }
      console.log('  no line at', c.x, c.z, JSON.stringify(await texts()));
    }
    await wait(1500);
    const d = await dbg();
    await shot(`land${q * 90}-wait`);
    if (r) {
      const at = () => page.evaluate(() => { const f = window.__ph3d.realm.e2e.feet; return [f.x, f.y, f.z].map((v) => +v.toFixed(2)).join(); });
      const was = await at();
      if (process.env.KEYS) { await page.keyboard.press('e'); await wait(200); }
      console.log('  hud buttons', await page.evaluate(() => getComputedStyle(document.querySelector('.rl3d')).visibility), 'feet', was, '->', await at());
    }
    console.log('land', q * 90, 'cast', r && [r.x, r.z], 'bobber', d && [+d.x.toFixed(1), +d.z.toFixed(1)], 'end', r ? JSON.stringify(await hookAndFight(`land${q * 90}`)) : 'none');
    await page.evaluate(() => window.__ph3d.lake.pond.stop());
    await wait(1500);
  }
}
console.log('errors', JSON.stringify(errors));
await browser.close();
