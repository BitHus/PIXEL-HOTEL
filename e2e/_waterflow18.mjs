// BIG-LAND-1b WATER FLOW 3D (coder 18 Dec): one short look at a poured bucket on open gen 2 ground: pour on a block next to a step down
// (the stream thins, runs over the step and falls), then scoop it (the stream recedes). Usage: node e2e/_waterflow18.mjs <port> [W H]
// (dev server: cd client && npx vite --port <port> --strictPort). Shots: r-waterflow-shots/<W>-*.png.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const port = process.argv[2];
const W = Number(process.argv[3] ?? 412);
const H = Number(process.argv[4] ?? 915);
const out = 'r-waterflow-shots';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0`);
await page.waitForTimeout(4000);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
  await page.waitForTimeout(700);
}
await page.waitForTimeout(3000);
await page.evaluate(() => {
  const api = window.__ph3d.api;
  if (!api.state.player.gear.includes('bucket')) api.state.player.gear.push('bucket');
  api.state.realm.bucket = 1;
});
await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
await page.waitForTimeout(5000);
await page.evaluate(() => window.__ph3d.realm.select('@bucket'));
await page.waitForTimeout(300);
const water = () => page.evaluate(() => window.__ph3d.realm.e2e.water());
// Fill the bucket at the nearest natural water (as e2e/_bucket18.mjs does).
await page.evaluate(async () => {
  const r = window.__ph3d.realm.e2e;
  const g = r.grid;
  const c = r.cell;
  let best = null;
  for (let z = c.z - 14; z <= c.z + 14; z++)
    for (let x = c.x - 14; x <= c.x + 14; x++)
      for (let y = g.h - 2; y > 0; y--) {
        const id = g.cells[(y * g.d + z) * g.w + x];
        if (id === 0) continue;
        if (id === 255) { const d = Math.hypot(x - c.x, z - c.z); if (!best || d < best.d) best = { x, y, z, d }; }
        break;
      }
  if (!best) return;
  r.waterTap(best.x, best.y, best.z);
  await new Promise((ok) => setTimeout(ok, 6000));
});
// Candidates: the top block of a column 2-4 away whose neighbour column is lower (a step), then any flat top block.
const cands = await page.evaluate(() => {
  const r = window.__ph3d.realm.e2e;
  const g = r.grid;
  const c = r.cell;
  const top = (x, z) => {
    for (let y = g.h - 2; y > 0; y--) {
      const id = g.cells[(y * g.d + z) * g.w + x];
      if (id !== 0) return id === 255 ? -1 : y;
    }
    return -1;
  };
  const steps = [];
  const flat = [];
  for (let dz = -7; dz <= 7; dz++)
    for (let dx = -7; dx <= 7; dx++) {
      const d = Math.abs(dx) + Math.abs(dz);
      if (d < 2) continue;
      const x = c.x + dx;
      const z = c.z + dz;
      const y = top(x, z);
      if (y < 0) continue;
      const low = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const t = top(x + a, z + b); return t >= 0 && t < y; });
      (low ? steps : flat).push({ x, y, z, d });
    }
  steps.sort((a, b) => a.d - b.d);
  flat.sort((a, b) => a.d - b.d);
  return [...steps.slice(0, 10), ...flat.slice(0, 4)];
});
const res = { gen: await page.evaluate(() => window.__ph3d.realm.e2e.grid?.gen), tried: 0 };
let at = null;
for (const c of cands) {
  res.tried++;
  const before = await page.evaluate(() => (window.__ph3d.api.state.realm.water ?? []).length);
  await page.evaluate((cc) => window.__ph3d.realm.e2e.waterTap(cc.x, cc.y, cc.z), c);
  await page.waitForTimeout(2500);
  const after = await page.evaluate(() => (window.__ph3d.api.state.realm.water ?? []).length);
  res.toasts = await page.evaluate(() => [...document.querySelectorAll('.toast')].map((t) => t.textContent.trim()).filter(Boolean));
  if (after > before) {
    at = c;
    break;
  }
}
res.at = at;
if (at) {
  await page.waitForTimeout(1500);
  res.poured = await water();
  await page.screenshot({ path: `${out}/${W}-1-poured.png` });
  // Scoop the source: the stream recedes in steps (a shot mid-way, then dry).
  await page.evaluate((cc) => window.__ph3d.realm.e2e.waterTap(cc.x, cc.y + 1, cc.z), at);
  await page.waitForTimeout(1300);
  res.midRecede = await water();
  await page.screenshot({ path: `${out}/${W}-2-receding.png` });
  await page.waitForTimeout(2000);
  res.dry = await water();
  await page.screenshot({ path: `${out}/${W}-3-dry.png` });
}
res.errors = errors.slice(0, 5);
console.log(JSON.stringify(res, null, 1));
await browser.close();
