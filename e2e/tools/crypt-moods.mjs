// RT4 CRYPT FLOOR MOODS + 3.2b NEW MONSTERS: one shot per mood at 412x915 (the same floor drawn in each mood: the run seed and floor
// are set so floorMoodOf picks it; the map stays) + draw calls and triangles per shot, then a ?mobs=1 shot with a Wickling and a
// pawing Tomb Ram (its red lane). node e2e/tools/crypt-moods.mjs <port> [outdir]   (dev server: npx vite --port <port> in client/)
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5377';
const out = process.argv[3] ?? 'docs/art-sheets/crypt-moods';
mkdirSync(out, { recursive: true });
// floorMoodOf(seed, floor) = this mood (found with tsx; the moods are data, so re-run the finder if floorMoods.json changes).
const MOODS = { old_crypt: [1002, 1], drowned_ossuary: [1015, 1], glowcap_hollow: [1000, 1], frost_vault: [1017, 1], bone_hall: [1000, 3] };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const stats = {};
const errors = [];

async function open(query) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript(() => {
    let a = 7;
    Math.random = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  });
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&square=0&stage=0${query}`);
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
  for (let i = 0; i < 2; i++) {
    const yes = page.locator('.confirm-yes').first();
    if (await yes.count()) await yes.dispatchEvent('click');
    await page.waitForTimeout(800);
  }
  await page.waitForTimeout(2500);
  return page;
}

async function shot(page, name, wait = 1500) {
  await page.waitForTimeout(wait);
  stats[name] = await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => {
    const i = window.__ph3d.stage.renderer.info.render;
    ok({ calls: i.calls, tris: i.triangles });
  })));
  await page.screenshot({ path: `${out}/${name}.png` });
  if (name.startsWith('mobs')) {
    const st = await page.evaluate(() => {
      const r = window.__ph3d.api.state.run;
      return { p: [Math.round(r.player.x), Math.round(r.player.y)], mobs: r.mobs, e: r.enemies.map((e) => ({ k: e.kind, x: Math.round(e.x), y: Math.round(e.y), w: e.windupMs, aim: !!e.aim, ch: e.charge ?? null, dz: e.dazedMs ?? 0 })) };
    });
    console.log('state', JSON.stringify(st));
  }
  console.log('shot', name, JSON.stringify(stats[name]));
}

const page = await open('');
await page.evaluate(() => {
  const run = window.__ph3d.api.state.run;
  run.enemies.length = 0;
  run.player.hp = run.player.maxHp = 999;
});
// Walk a few blocks into the floor so props, fires and puddles show.
const spot = await page.evaluate(() => {
  const run = window.__ph3d.api.state.run;
  const m = run.map;
  const pc = Math.floor(run.player.x / 32), pr = Math.floor(run.player.y / 32);
  const fl = [];
  for (let r = 0; r < m.rows; r++) for (let c = 0; c < m.cols; c++) if (m.blocks[r * m.cols + c] === 'floor') fl.push({ c, r, d: Math.abs(c - pc) + Math.abs(r - pr) });
  fl.sort((a, b) => a.d - b.d);
  return fl.find((f) => f.d >= 5) ?? fl[0];
});
for (const [id, [seed, floor]] of Object.entries(MOODS)) {
  // Same map, new seed + floor: the crypt view sees a changed map seed and redraws the floor in the new mood.
  await page.evaluate(([s, f, c, r]) => {
    const st = window.__ph3d.api.state;
    st.run = { ...st.run, seed: s, floor: f, map: { ...st.run.map, seed: st.run.map.seed + 1 }, player: { ...st.run.player, x: c * 32 + 16, y: r * 32 + 16 } };
  }, [seed, floor, spot.c, spot.r]);
  await shot(page, `mood-${id}`, 2500);
}
await page.context().close();

// 3.2b: a run with ?mobs=1, a Wickling next to the player and a Tomb Ram four blocks away (it paws: the red lane shows).
const mp = await open('&mobs=1');
await mp.evaluate(() => {
  const run = window.__ph3d.api.state.run;
  run.player.hp = run.player.maxHp = 999;
  const m = run.map;
  let pc = Math.floor(run.player.x / 32), pr = Math.floor(run.player.y / 32);
  const solid = new Set((m.decor ?? []).filter((d) => d.solid).map((d) => d.r * m.cols + d.c));
  const floor = (c, r) => m.blocks[r * m.cols + c] === 'floor' && !solid.has(r * m.cols + c);
  // The ram on a clear straight line (every block between is open floor): it paws at once.
  let ram = null;
  for (const [dc, dr] of [[4, 0], [-4, 0], [0, 4], [0, -4], [3, 0], [-3, 0], [0, 3], [0, -3]]) {
    const n = Math.max(Math.abs(dc), Math.abs(dr));
    let ok = true;
    for (let k = 1; k <= n + 1; k++) if (!floor(pc + (dc / n) * k, pr + (dr / n) * k)) ok = false;
    if (ok) { ram = [pc + dc, pr + dr]; break; }
  }
  // None from the start: move the player to the first floor block with five open blocks to the east.
  if (!ram) {
    outer: for (let r = 1; r < m.rows - 1; r++) for (let c = 1; c < m.cols - 6; c++) {
      let ok = true;
      for (let k = 0; k <= 5; k++) if (!floor(c + k, r) || !floor(c + k, r + 1)) ok = false;
      if (ok) { pc = c; pr = r; ram = [c + 4, r]; break outer; }
    }
    run.player.x = pc * 32 + 16;
    run.player.y = pr * 32 + 16;
  }
  let wick = null;
  for (const [dc, dr] of [[2, 1], [-2, 1], [1, 2], [-1, -2], [2, -1], [-2, -1]]) if (floor(pc + dc, pr + dr)) { wick = [pc + dc, pr + dr]; break; }
  const mk = (id, kind, hp, at) => ({ id, kind, mimic: false, hp, maxHp: hp, x: at[0] * 32 + 16, y: at[1] * 32 + 16, windupMs: 0, cooldownMs: 0, path: [], repathMs: 0 });
  run.mobs = true;
  run.enemies = [ram && mk(901, 'tomb_ram', 999, ram), wick && mk(902, 'wickling', 3, wick)].filter(Boolean);
});
await shot(mp, 'mobs-wickling-ram-paw', 450);
await shot(mp, 'mobs-after-charge', 1600);
writeFileSync(`${out}/stats.json`, JSON.stringify(stats, null, 1));
console.log('errors', errors.slice(0, 6).join(' | ').slice(0, 600));
await browser.close();
