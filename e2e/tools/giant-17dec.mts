// FV9 GIANT CROPS shots: a new game, pumpkin seeds, into the land, a 3 x 3 of pumpkins next to the avatar. BEFORE = the ripe 3 x 3 whose
// hash says no (nine plain pumpkins, what every field looked like before); AFTER = plant times whose hash says yes: the merge seen live
// (frames), the giant at rest, the punches (frames) and the burst into drops.
// npx tsx e2e/tools/giant-17dec.mts <port> <outdir> [w] [h]   (dev server: npx vite --port <port> --strictPort in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { giantMerges } from '../../shared/src/realm/giantCrops.ts';

const port = process.argv[2] ?? '5342';
const out = process.argv[3] ?? 'docs/art-sheets/giant-17dec';
const W = Number(process.argv[4] ?? 412);
const H = Number(process.argv[5] ?? 915);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors: string[] = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
await page.addInitScript({ content: 'window.__name = (f) => f;' }); // tsx keeps names with __name inside evaluated functions
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&square=0&stage=0&hour=11`);
await page.waitForTimeout(4000);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.click().catch(() => {});
  await page.waitForTimeout(900);
}
// biome-ignore lint/suspicious/noExplicitAny: the e2e hook
const ph = (): any => (window as any).__ph3d;
await page.waitForFunction(() => !!(window as any).__ph3d, null, { timeout: 90000 });
await page.waitForTimeout(2500);
await page.evaluate(async () => {
  await (window as any).__ph3d.api.grantGuide(0, { pumpkin_seed: 12 });
});
await page.evaluate(() => (window as any).__ph3d.realm.enter());
await page.waitForTimeout(9000);
const goal = await page.evaluate(() => {
  const r = (window as any).__ph3d.realm.e2e;
  const f = r.cell;
  const top = (x: number, z: number): number | null => {
    for (let y = f.y + 2; y >= f.y - 3; y--) {
      const k = r.kindAt(x, y, z);
      if (k !== 'air') return r.kindAt(x, y + 1, z) === 'air' && (k === 'grass' || k === 'dirt') ? y : null;
    }
    return null;
  };
  let best: { x: number; y: number; z: number; d: number } | null = null;
  for (let dz = -10; dz <= 10; dz++)
    for (let dx = -10; dx <= 10; dx++) {
      const x = f.x + dx;
      const z = f.z + dz;
      const ys: (number | null)[] = [];
      for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) ys.push(top(x + i, z + j));
      if (ys.some((y) => y === null || y !== ys[0])) continue;
      const d = Math.hypot(dx, dz);
      if (!best || d < best.d) best = { x, y: ys[0]!, z, d };
    }
  return best;
});
console.log('goal', JSON.stringify(goal));
if (!goal) {
  await browser.close();
  process.exit(1);
}
await page.evaluate((g) => Promise.race([(window as any).__ph3d.realm.e2e.walkNear(g.x + 1, g.y + 1, g.z + 4), new Promise((ok) => setTimeout(ok, 9000))]), goal);
await page.waitForTimeout(1200);
const planted = await page.evaluate(async (g) => {
  const { api } = (window as any).__ph3d;
  let n = 0;
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 3; i++) {
      const r = await api.realmPlant({ x: g.x + i, y: g.y, z: g.z + j }, 'pumpkin_seed');
      if (r?.kind === 'planted') n++;
      else if (r?.kind === 'walk') {
        await (window as any).__ph3d.realm.e2e.walkNear(g.x + i, g.y + 1, g.z + j + 3);
        const again = await api.realmPlant({ x: g.x + i, y: g.y, z: g.z + j }, 'pumpkin_seed');
        if (again?.kind === 'planted') n++;
        else console.log('plant', i, j, JSON.stringify(again));
      } else console.log('plant', i, j, JSON.stringify(r));
    }
  await (window as any).__ph3d.realm.e2e.resync();
  return n;
}, goal);
console.log('planted', planted);
const keys: string[] = [];
for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) keys.push(`${goal.x + i},${goal.y},${goal.z + j}`);
/** Plant times from base (1 ms apart) whose hash gives `want`. */
const timesFor = (want: boolean, from: number): number[] => {
  for (let b = from; ; b += 1) {
    const t = keys.map((_, i) => b + i);
    if (giantMerges('pumpkin_seed', keys, t) === want) return t;
  }
};
/** Sets the nine plant times; ripe at readyIn ms from now (negative = ripe). */
const setTimes = (times: number[], readyIn: number) =>
  page.evaluate(
    ({ keys, times, readyIn }) => {
      const realm = (window as any).__ph3d.realm.e2e.realm;
      const now = Date.now();
      keys.forEach((k: string, i: number) => {
        const p = realm.plants[k];
        if (!p) return;
        p.plantedAt = times[i];
        p.readyAt = now + readyIn;
      });
    },
    { keys, times, readyIn },
  );
const S = async (n: string, wait = 500) => {
  await page.waitForTimeout(wait);
  await page.screenshot({ path: `${out}/${n}-${W}.png` });
  console.log('shot', n);
};
const C = async (n: string, count = 1, gap = 0) => {
  const m = await page.evaluate((g) => (window as any).__ph3d.realm.e2e.screenOf(g.x + 1, g.y, g.z + 1, [0, 1, 0]), goal);
  for (let i = 0; i < count; i++) {
    await page.screenshot({ path: `${out}/${n}${count > 1 ? `-${i}` : ''}-${W}.png`, clip: { x: Math.max(0, m.x - 170), y: Math.max(0, m.y - 230), width: 340, height: 320 } });
    if (gap) await page.waitForTimeout(gap);
  }
  console.log('crop', n);
};
const now0 = Date.now() - 3_600_000;
// BEFORE: ripe, the hash says no: nine plain pumpkins.
await setTimes(timesFor(false, now0), -1000);
await page.waitForTimeout(1500);
await S('before-01-ripe-3x3', 300);
await C('before-02-ripe-3x3-close');
console.log('giants (before)', await page.evaluate(() => (window as any).__ph3d.realm.e2e.giants()));
// AFTER: times the hash says yes, not ripe yet -> ripe while watching = the merge live.
const yes = timesFor(true, now0 + 5000);
await setTimes(yes, 1300);
await page.waitForTimeout(1200);
await C('after-01-merge', 8, 110);
await page.waitForTimeout(1500);
console.log('giants (after)', await page.evaluate(() => (window as any).__ph3d.realm.e2e.giants()));
await S('after-02-giant', 300);
await C('after-03-giant-close');
// Punches through the tap path: walk near, then punch the middle until it bursts.
const kinds: string[] = [];
for (let i = 0; i < 6; i++) {
  const r = await page.evaluate((g) => (window as any).__ph3d.realm.e2e.punch(g.x + 1, g.y, g.z + 1), goal);
  kinds.push(r?.kind ?? 'null');
  if (r?.kind === 'walk') await page.waitForTimeout(2500);
  if (i === 1) await C('after-04-punch', 4, 90);
  else await page.waitForTimeout(320);
  if (r?.kind === 'giant_harvested') {
    await C('after-05-burst', 5, 90);
    break;
  }
}
console.log('punches', JSON.stringify(kinds));
await S('after-06-drops', 600);
console.log('plants left', await page.evaluate(() => Object.keys((window as any).__ph3d.realm.e2e.realm.plants).length));
console.log('errors', JSON.stringify(errors.slice(0, 10)));
await browser.close();
