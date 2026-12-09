// SEED PIPS + SEED TREES 9 DEC: a new game, into the land, then a FULL FARM of 80 block-seed plants (12 kinds, all three stages) written
// straight into the save around the avatar (no rules run: a picture and a cost measure), shots + draw calls / triangles before and after.
// node e2e/tools/seed-trees-9dec.mjs <port> <outdir> <w> <h> [night=0]   (dev server: npx vite --port <port> --strictPort in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5375';
const out = process.argv[3] ?? 'docs/art-sheets/seeds-9dec';
const W = Number(process.argv[4] ?? 412);
const H = Number(process.argv[5] ?? 915);
const NIGHT = process.argv[6] === '1';
const KINDS = Number(process.argv[7] ?? 12);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&square=0&stage=0${NIGHT ? '&hour=23' : ''}`);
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
await page.evaluate(() => window.__ph3d.realm.enter());
await page.waitForTimeout(9000);
await page.evaluate(() => window.__ph3d.realm.e2e.arrivalSkip?.());
await page.waitForTimeout(1500);
const stats = () => page.evaluate(() => window.__ph3d.realm.stats());
const before = await stats();
await page.screenshot({ path: `${out}/${W}-land-before${NIGHT ? '-night' : ''}.png` });

const SEEDS = ['dirt_seed', 'brick_seed', 'mossy_stone_seed', 'planks_seed', 'stone_seed', 'glass_seed', 'lava_glass_seed', 'quartz_seed', 'frost_brick_seed', 'copper_plate_seed', 'cinder_block_seed', 'obsidian_seed'];
const planted = await page.evaluate((SEEDS) => {
  const ph = window.__ph3d;
  const r = ph.realm.e2e;
  const f = r.cell;
  const top = (x, z) => {
    for (let y = f.y + 3; y >= f.y - 4; y--) {
      const k = r.kindAt(x, y, z);
      if (k !== 'air') return r.kindAt(x, y + 1, z) === 'air' && (k === 'grass' || k === 'dirt' || k === 'sand') ? y : null;
    }
    return null;
  };
  const st = ph.api.state;
  const plants = st.realm.plants;
  const now = Date.now();
  let n = 0;
  for (let ring = 2; ring < 14 && n < 80; ring++) {
    for (let dz = -ring; dz <= ring && n < 80; dz++) {
      for (let dx = -ring; dx <= ring && n < 80; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring) continue;
        const x = f.x + dx, z = f.z + dz;
        const y = top(x, z);
        if (y === null) continue;
        const key = `${x},${y},${z}`;
        if (plants[key]) continue;
        const seed = SEEDS[n % SEEDS.length];
        // stage by column band: mostly ripe, some young and sprouts
        const band = (dx + 40) % 5;
        const total = 600000;
        const age = band === 0 ? 30000 : band === 1 ? 360000 : total + 1000;
        plants[key] = { seed, plantedAt: now - age, readyAt: now - age + total };
        n++;
      }
    }
  }
  ph.api.commit?.(st);
  return n;
}, SEEDS.slice(0, KINDS));
await page.evaluate(() => window.__ph3d.realm.e2e.resync());
await page.waitForTimeout(2500);
const after = await stats();
await page.screenshot({ path: `${out}/${W}-land-80-trees-${KINDS}kinds${NIGHT ? '-night' : ''}.png` });
console.log(JSON.stringify({ planted, before: { calls: before.calls, tris: before.triangles }, after: { calls: after.calls, tris: after.triangles } }));
console.log('errors', errors.length, errors.slice(0, 3).join(' | '));
await browser.close();
