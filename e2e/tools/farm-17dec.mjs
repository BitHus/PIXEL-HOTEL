// FARM 17 DEC shots: a new game, seeds in the bag, into the land, a 3 x 3 patch of crops planted next to the avatar, staged growth
// (sprout / small / ripe by moving plantedAt back), a walk through the patch, a stage turning over and a harvest. Before / after sheet.
// node e2e/tools/farm-17dec.mjs <port> <outdir> <prefix> [w] [h]   (dev server: npx vite --port <port> --strictPort in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5341';
const out = process.argv[3] ?? 'docs/art-sheets/farm-17dec';
const prefix = process.argv[4] ?? 'before';
const W = Number(process.argv[5] ?? 412);
const H = Number(process.argv[6] ?? 915);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&square=0&stage=0&hour=11`);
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
const S = async (n, wait = 500) => {
  await page.waitForTimeout(wait);
  await page.screenshot({ path: `${out}/${prefix}-${W}-${n}.png` });
  console.log('shot', n);
};
await page.evaluate(async () => {
  const { api } = window.__ph3d;
  await api.grantGuide(0, { turnip_seed: 12, potato_seed: 6, carrot_seed: 6, pumpkin_seed: 4, beet_seed: 4 });
});
await page.evaluate(() => window.__ph3d.realm.enter());
await page.waitForTimeout(9000);
// A 3 x 4 patch of free grass / dirt tops near the avatar.
const goal = await page.evaluate(() => {
  const r = window.__ph3d.realm.e2e;
  const f = r.cell;
  const top = (x, z) => {
    for (let y = f.y + 2; y >= f.y - 3; y--) {
      const k = r.kindAt(x, y, z);
      if (k !== 'air') return r.kindAt(x, y + 1, z) === 'air' && (k === 'grass' || k === 'dirt') ? y : null;
    }
    return null;
  };
  let best = null;
  for (let dz = -10; dz <= 10; dz++)
    for (let dx = -10; dx <= 10; dx++) {
      const x = f.x + dx, z = f.z + dz;
      const ys = [];
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) ys.push(top(x + i, z + j));
      if (ys.some((y) => y === null || y !== ys[0])) continue;
      const d = Math.hypot(dx, dz);
      if (!best || d < best.d) best = { x, y: ys[0], z, d };
    }
  return best;
});
console.log('goal', JSON.stringify(goal));
if (!goal) {
  console.log('no patch');
  await browser.close();
  process.exit(1);
}
await page.evaluate((g) => Promise.race([window.__ph3d.realm.e2e.walkNear(g.x + 3, g.y + 1, g.z + 3), new Promise((ok) => setTimeout(ok, 9000))]), goal);
await page.waitForTimeout(1200);
const seeds = ['turnip_seed', 'carrot_seed', 'potato_seed'];
const planted = await page.evaluate(
  async ({ g, seeds }) => {
    const { api } = window.__ph3d;
    let n = 0;
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) {
        const r = await api.realmPlant({ x: g.x + i, y: g.y, z: g.z + j }, seeds[j]);
        if (r && !('error' in r && r.error)) n++;
      }
    await window.__ph3d.realm.e2e.resync();
    return n;
  },
  { g: goal, seeds },
);
console.log('planted', planted);
// Stage them: column 0 sprout (just planted), column 1 small, column 2 ripe (move plantedAt / readyAt back).
const stage = (fracs) =>
  page.evaluate(
    ({ g, fracs }) => {
      const realm = window.__ph3d.realm.e2e.realm;
      const now = Date.now();
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 3; j++) {
          const p = realm.plants[`${g.x + i},${g.y},${g.z + j}`];
          if (!p) continue;
          const total = p.readyAt - p.plantedAt;
          const f = fracs[i];
          p.plantedAt = now - total * f;
          p.readyAt = p.plantedAt + total;
        }
    },
    { g: goal, fracs },
  );
await stage([0.05, 0.6, 1.2]);
await S('01-patch-stages', 1600);
// All ripe.
await stage([1.1, 1.2, 1.3]);
await S('02-patch-ripe', 1600);
// A close crop around the patch (the plants are small at the play zoom).
const C = async (n, count = 1, gap = 0) => {
  const m = await page.evaluate((g) => window.__ph3d.realm.e2e.screenOf(g.x + 1, g.y, g.z + 1, [0, 1, 0]), goal);
  for (let i = 0; i < count; i++) {
    await page.screenshot({ path: `${out}/${prefix}-${W}-${n}${count > 1 ? `-${i}` : ''}.png`, clip: { x: Math.max(0, m.x - 150), y: Math.max(0, m.y - 170), width: 300, height: 260 } });
    if (gap) await page.waitForTimeout(gap);
  }
  console.log('crop', n);
};
await C('02c-patch-ripe-close');
// A stage turning over in view: column 0 from just below 'small' to past it (watch 0.3 s later).
await stage([0.49, 0.49, 0.49]);
await page.waitForTimeout(1400);
await stage([0.505, 0.505, 0.505]);
await C('03-stage-turn', 8, 120);
// Ripe turning over in view.
await stage([0.995, 0.995, 0.995]);
await page.waitForTimeout(1400);
await stage([1.002, 1.002, 1.002]);
await C('04-ripe-turn', 10, 120);
// Walk through the patch (brush): along the middle row.
await stage([0.7, 0.7, 0.7]);
await page.waitForTimeout(1200);
await page.evaluate((g) => Promise.race([window.__ph3d.realm.e2e.walkNear(g.x + 4, g.y + 1, g.z + 1), new Promise((ok) => setTimeout(ok, 6000))]), goal);
await page.waitForTimeout(800);
const sways = [];
const poll = setInterval(() => page.evaluate(() => window.__ph3d.realm.e2e.plants()).then((p) => sways.push(p.swaying), () => {}), 100);
page.evaluate((g) => window.__ph3d.realm.e2e.walkNear(g.x - 1, g.y + 1, g.z + 1), goal);
await page.waitForTimeout(300);
await C('05-walk-through', 8, 150);
await page.waitForTimeout(1500);
clearInterval(poll);
console.log('swaying plants over the walk', JSON.stringify(sways), 'after', JSON.stringify(await page.evaluate(() => window.__ph3d.realm.e2e.plants())));
// Harvest the ripe middle column by punches through the API path the tap takes (realmHit).
await stage([1.2, 1.2, 1.2]);
await page.waitForTimeout(1300);
console.log('errors', JSON.stringify(errors.slice(0, 10)));
await browser.close();
