// CAVES LOOK 22 DEC (artist): before / after shots of the mine (depth 1 and 4, standing beside ore) and the crypt (all five moods from
// one spot) at 360 x 780 and 1280 x 800, with draw calls and triangles per shot (stats.json). The seeds are fixed, so two runs of this
// tool show the same floors. Usage: node e2e/tools/caves-look-22dec.mjs <port> <outdir>   (dev server: vite --port <port> in client/)
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5467';
const out = process.argv[3] ?? 'docs/art-sheets/caves-look-22dec/after';
mkdirSync(out, { recursive: true });
const SIZES = [{ w: 360, h: 780, touch: true }, { w: 1280, h: 800, touch: false }];
// floorMoodOf(seed, floor) = this mood (as in crypt-moods.mjs).
const MOODS = { old_crypt: [1002, 1], drowned_ossuary: [1015, 1], glowcap_hollow: [1000, 1], frost_vault: [1017, 1], bone_hall: [1000, 3] };
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const stats = {};
const errors = [];

async function open(size) {
  const ctx = await browser.newContext({ viewport: { width: size.w, height: size.h }, hasTouch: size.touch, isMobile: size.touch, deviceScaleFactor: 1 });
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
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&square=0&stage=0`);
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
  return page;
}

async function shot(page, name, wait = 1800) {
  await page.waitForTimeout(wait);
  stats[name] = await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => {
    const i = window.__ph3d.stage.renderer.info.render;
    ok({ calls: i.calls, tris: i.triangles });
  })));
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log('shot', name, JSON.stringify(stats[name]));
}
const click = async (page, sel) => {
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
  await page.waitForTimeout(700);
};

async function mine(size, depth, seed) {
  const page = await open(size);
  await page.evaluate((s) => {
    const a = window.__ph3d.api;
    a.state.player.level = 3;
    a.state.player.mineDeepest = 8;
    const real = a.rng;
    let once = true;
    Object.defineProperty(a, 'rng', { configurable: true, writable: true, value: () => (once ? ((once = false), (s - 0.5) / (2 ** 31 - 1)) : real()) });
    void window.__ph3d.mine.askEnter();
  }, seed);
  await page.waitForTimeout(800);
  await click(page, '.confirm-take, button:has-text("Take it")');
  await click(page, `.mine-lift-btn[data-depth="${depth}"]`);
  await click(page, '.confirm-yes');
  await page.waitForTimeout(3000);
  const tag = `mine-d${depth}-${size.w}`;
  await shot(page, `${tag}-entry`);
  console.log('hud', tag, JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.mine3d-top > *')].filter((e) => !e.hidden && e.offsetHeight > 0).map((e) => e.textContent))));
  // Beside the ore: the free cell with the most ore cells within 3 blocks.
  const spot = await page.evaluate(() => {
    const r = window.__ph3d.api.state.run;
    if (!r?.dig) return null;
    const cols = r.map.cols, rows = r.map.rows, k = r.dig.kinds;
    const ore = (c) => /copper|iron|mithril|gold|crystal|diamond|coal/.test(k[c] ?? '');
    let best = null;
    for (let rr = 2; rr < rows - 2; rr++) for (let c = 2; c < cols - 2; c++) {
      if (k[rr * cols + c] || r.map.blocks[rr * cols + c] !== 'floor') continue;
      let n = 0;
      for (let dr = -3; dr <= 3; dr++) for (let dc = -3; dc <= 3; dc++) if (ore((rr + dr) * cols + c + dc)) n++;
      if (!best || n > best.n) best = { c, r: rr, n };
    }
    if (best) { r.player.x = best.c * 32 + 16; r.player.y = best.r * 32 + 16; r.player.path = []; }
    if (best) {
      best.near = {};
      for (let dr = -3; dr <= 3; dr++) for (let dc = -3; dc <= 3; dc++) {
        const id = k[(best.r + dr) * cols + best.c + dc];
        if (id && id !== 'bedrock') best.near[id] = (best.near[id] ?? 0) + 1;
      }
    }
    return best;
  });
  console.log('ore spot', tag, JSON.stringify(spot));
  await shot(page, `${tag}-ore`, 2500);
  await page.context().close();
}

async function crypt(size) {
  const page = await open(size);
  await page.evaluate(() => void window.__ph3d.crypt.askEnter());
  await page.waitForTimeout(900);
  for (let i = 0; i < 2; i++) {
    await click(page, '.confirm-yes');
  }
  await page.waitForTimeout(2500);
  const spot = await page.evaluate(() => {
    const run = window.__ph3d.api.state.run;
    run.enemies.length = 0;
    run.player.hp = run.player.maxHp = 999;
    const m = run.map;
    const pc = Math.floor(run.player.x / 32), pr = Math.floor(run.player.y / 32);
    const fl = [];
    for (let r = 0; r < m.rows; r++) for (let c = 0; c < m.cols; c++) if (m.blocks[r * m.cols + c] === 'floor') fl.push({ c, r, d: Math.abs(c - pc) + Math.abs(r - pr) });
    fl.sort((a, b) => a.d - b.d);
    return fl.find((f) => f.d >= 5) ?? fl[0];
  });
  for (const [id, [seed, floor]] of Object.entries(MOODS)) {
    await page.evaluate(([s, f, c, r]) => {
      const st = window.__ph3d.api.state;
      st.run = { ...st.run, daily: undefined, seed: s, floor: f, map: { ...st.run.map, seed: st.run.map.seed + 1 }, player: { ...st.run.player, x: c * 32 + 16, y: r * 32 + 16 } };
    }, [seed, floor, spot.c, spot.r]);
    await shot(page, `crypt-${id}-${size.w}`, 2500);
  }
  await page.context().close();
}

const only = process.argv[4] ?? 'all';
for (const size of SIZES) {
  if (only !== 'crypt') {
    await mine(size, 1, 1011);
    await mine(size, 4, 1011);
  }
  if (only !== 'mine') await crypt(size);
}
writeFileSync(`${out}/stats.json`, JSON.stringify(stats, null, 1));
console.log('errors', errors.length, errors.slice(0, 6).join(' | ').slice(0, 800));
await browser.close();
