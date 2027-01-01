// WHAT CAN I HIT (1 Jan): the answers of the mine and the crypt at 360x780, by real taps: the marked rock, the too-hard ore, what only stands
// there, a pot that breaks, a barrel that does not, a blow into the air. Each tap = a strip of pictures.
//   node e2e/tools/mine-crypt-clear-01jan.mjs <port> <outdir> [mine|crypt] ; DEPTH=7 SEED=1010 PC=1
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port, out, only = 'mine'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const pc = !!process.env.PC;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: pc ? { width: 1280, height: 800 } : { width: 360, height: 780 }, hasTouch: !pc, isMobile: !pc, deviceScaleFactor: 1.5, serviceWorkers: 'block' });
await ctx.routeWebSocket(/.*/, (ws) => ws.close());
await ctx.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('PAGE ERROR', String(e).slice(0, 300)));
page.on('console', (m) => m.text().startsWith('HAND') && console.log(m.text()));
const wait = (ms) => page.waitForTimeout(ms);
await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0`, { timeout: 120000 });
const name = page.getByLabel('Display name');
await Promise.race([name.waitFor({ timeout: 90000 }), page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 })]).catch(() => {});
if (await name.count()) await name.fill('Robin');
const click = async (sel) => { const l = page.locator(sel).first(); if (await l.count()) await l.dispatchEvent('click'); await wait(900); };
await click('button:has-text("Next: your room")');
await click('button:has-text("Open my tavern")');
await page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 });
await wait(2500);
await page.evaluate(async ({ seed, only, root }) => {
  const a = window.__ph3d.api;
  a.state.player.level = 6;
  a.state.player.mineDeepest = 12;
  if (only === 'mine') Object.defineProperty(a, 'rng', { configurable: true, writable: true, value: () => seed / (2 ** 31 - 1) });
  if (only === 'mine') void window.__ph3d.mine.askEnter();
  else {
    const { BASIC_TOOL } = await import('/@fs/' + root + '/shared/src/toolNeed.ts');
    await a.forge(BASIC_TOOL.weapon);
    a.state.player.equipped = { ...(a.state.player.equipped ?? {}), hand: 'weapon' };
    console.log('HAND', JSON.stringify(a.state.player.equipped), JSON.stringify(a.state.player.gear));
    void window.__ph3d.crypt.askEnter();
  }
}, { seed: Number(process.env.SEED ?? 1010) + 0.5, only, root: process.cwd().replaceAll('\\', '/') });
await wait(900);
await click('button:has-text("Take it")');
if (only === 'mine') await click(`.mine-lift-btn[data-depth="${process.env.DEPTH ?? 1}"]`);
if (only === 'crypt') await page.screenshot({ path: `${out}/crypt-door.png` });
for (let i = 0; i < 3; i++) await click(only === 'mine' ? '.confirm-yes, .confirm-take' : '[data-run="random"], .confirm-yes');
await page.waitForFunction((o) => window.__ph3d[o].active && window.__ph3d[o].run, only, { timeout: 30000 }).catch(async (e) => { await page.screenshot({ path: `${out}/${only}-stuck.png` }); await browser.close(); throw e; });
await wait(5500);

/** World cell position to the screen, through the place's own camera. */
const at = (c, r, y = 0.35) => page.evaluate(({ o, c, r, y }) => {
  const cam = window.__ph3d[o].camera;
  const v = cam.position.clone().set(c + 0.5, y, r + 0.5).project(cam);
  return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
}, { o: only, c, r, y });
const tap = (p) => (pc ? page.mouse.click(p.x, p.y) : page.touchscreen.tap(p.x, p.y));
const shot = (n) => page.screenshot({ path: `${out}/${only}-${n}.png` });
const toastText = () => page.evaluate(() => [...document.querySelectorAll('[class*="toast"]')].map((e) => e.textContent?.trim().slice(0, 90)).filter(Boolean).slice(0, 3));
const strip = async (n, p, times = [60, 120, 160, 250]) => {
  await tap(p);
  for (const [i, ms] of times.entries()) { await wait(ms); await shot(`${n}-${i}`); }
  console.log(n, JSON.stringify(await toastText()), JSON.stringify(await page.evaluate((o) => { const r = window.__ph3d[o].run; return { x: +(r.player.x / 32).toFixed(2), y: +(r.player.y / 32).toFixed(2) }; }, only)));
  await wait(1600);
};
/** Puts the doll on an open cell (test only). */
const stand = async (c, r) => { await page.evaluate(({ o, c, r }) => { const p = window.__ph3d[o].run.player; p.x = (c + 0.5) * 32; p.y = (r + 0.5) * 32; p.path = []; window.__ph3d[o].run.enemies.forEach((e) => { e.x = 40; e.y = 40; }); }, { o: only, c, r }); await wait(1600); };
const beside = (cell) => page.evaluate(({ o, cell }) => {
  const r = window.__ph3d[o].run, { cols } = r.map;
  const shut = new Set((r.map.decor ?? []).filter((d) => d.solid).map((d) => d.r * cols + d.c));
  const ok = (k) => r.map.blocks[k] === 'floor' && !(r.dig?.kinds[k]) && !shut.has(k) && !(r.smash?.items ?? []).some((b) => Math.floor(b.y / 32) * cols + Math.floor(b.x / 32) === k);
  const k = [cols, 1, -1, -cols].map((d) => cell + d).find(ok);
  return k === undefined ? null : { c: k % cols, r: Math.floor(k / cols) };
}, { o: only, cell });

await shot('0-arrive');
if (only === 'mine') {
  const info = await page.evaluate(() => { const r = window.__ph3d.mine.run; const n = {}; r.dig.kinds.forEach((k) => k && (n[k] = (n[k] ?? 0) + 1)); return { cols: r.map.cols, n, special: r.dig.special, shaft: r.dig.shaft, types: r.map.caveTypes }; });
  console.log(JSON.stringify(info));
  for (const kind of (process.env.KINDS ?? 'stone,copper,mithril').split(',')) {
    const cell = await page.evaluate((k) => { const r = window.__ph3d.mine.run, { cols } = r.map; const open = (c) => r.map.blocks[c] === 'floor' && !r.dig.kinds[c]; return r.dig.kinds.findIndex((x, i) => x === k && open(i + cols)); }, kind);
    if (cell < 0) { console.log('no', kind); continue; }
    const b = await beside(cell);
    await stand(b.c, b.r);
    await shot(`near-${kind}`);
    await strip(`tap-${kind}`, await at(cell % info.cols, Math.floor(cell / info.cols)), [60, 120, 160, 250, 400, 600, 900]);
  }
  // WALL=x,y,x,y: two taps on a wall piece: the first walks up to it, the second is in reach (screen points).
  if (process.env.WALL) {
    const [x, y, x2, y2] = process.env.WALL.split(',').map(Number);
    await stand(18, 7);
    await strip('walk-wall', { x, y }, [60]);
    await strip('tap-wall', { x: x2, y: y2 }, [60, 120, 160, 250, 400]);
  }
} else {
  const info = await page.evaluate(() => { const r = window.__ph3d.crypt.run; return { cols: r.map.cols, decor: (r.map.decor ?? []).map((d) => [d.kind, d.c, d.r, d.solid]), smash: r.smash?.items.map((b) => [b.id, b.kind, b.x / 32, b.y / 32]), chests: r.chests }; });
  console.log(JSON.stringify(info));
  for (const [id, kind, x, y] of info.smash ?? []) {
    if (!['crate', 'urn', 'skulls'].includes(kind) || globalThis[`did${kind}`]) continue;
    globalThis[`did${kind}`] = 1;
    const b = await beside(Math.floor(y) * info.cols + Math.floor(x));
    if (!b) continue;
    await stand(b.c, b.r);
    await shot(`near-${kind}`);
    await strip(`tap-${kind}`, await at(Math.floor(x), Math.floor(y), 0.25));
    void id;
  }
  const seen = new Set();
  for (const [kind, c, r, solid] of info.decor) {
    if (!solid || seen.has(kind) || seen.size >= Number(process.env.SOLIDS ?? 3)) continue;
    seen.add(kind);
    const b = await beside(r * info.cols + c);
    if (!b) continue;
    await stand(b.c, b.r);
    await shot(`near-solid-${kind}`);
    await strip(`tap-solid-${kind}`, await at(c, r, 0.4));
  }
  const btn = await page.locator('.fb3d-crypt .fb3d-attack').boundingBox();
  const hit = { x: btn.x + btn.width / 2, y: btn.y + btn.height / 2 };
  // The Hit button beside a pot, and a foe beside you (put there, test only).
  const pot = await page.evaluate(() => { const b = window.__ph3d.crypt.run.smash.items[0]; return b && [Math.floor(b.x / 32), Math.floor(b.y / 32), window.__ph3d.crypt.run.smash.items.length]; });
  if (pot) {
    const b = await beside(pot[1] * info.cols + pot[0]);
    await stand(b.c, b.r);
    await strip('hit-pot', hit);
    console.log('pots', pot[2], '->', await page.evaluate(() => window.__ph3d.crypt.run.smash.items.length));
  }
  await strip('air', hit);
  const foe = await page.evaluate(() => { const r = window.__ph3d.crypt.run, e = r.enemies.find((x) => x.kind !== 'bone_king'); if (e) { e.x = r.player.x + 34; e.y = r.player.y; } return e?.kind; });
  await wait(500);
  await shot(`near-foe-${foe}`);
}
await browser.close();
