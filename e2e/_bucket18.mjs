// BUCKET 18 DEC (coder): one short look at the bucket on a gen 2 land at 412x915: dig a short closed trench, pour one bucket at its end
// (the runoff fills the trench), tap the running water with the empty bucket (refused in plain words), scoop the source (the stream
// drains). Usage: node e2e/_bucket18.mjs <port>  (dev server: cd client && npx vite --port <port> --strictPort). Shots: r-bucket-shots/.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const port = process.argv[2];
const out = 'r-bucket-shots';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, hasTouch: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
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
const res = { gen: await page.evaluate(() => window.__ph3d.realm.e2e.grid?.gen) };
const water = () => page.evaluate(() => window.__ph3d.realm.e2e.water());
const toasts = () => page.evaluate(() => [...document.querySelectorAll('.toast')].map((t) => t.textContent.trim()).filter(Boolean));
// A 1 x 4 trench in the top soil next to the avatar, its ring solid (a closed basin), dug by API hits.
res.trench = await page.evaluate(async () => {
  const api = window.__ph3d.api;
  const r = window.__ph3d.realm.e2e;
  const g = r.grid;
  const c = r.cell;
  const y = c.y - 1;
  const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const at = (x, yy, z) => g.cells[(yy * g.d + z) * g.w + x];
  const solid = (x, yy, z) => at(x, yy, z) !== 0 && at(x, yy, z) !== 255;
  for (const dz of [2, -2, 3, -3])
    for (const dx of [-2, -1, 0, -3]) {
      const z = c.z + dz;
      const cells = [0, 1, 2, 3].map((i) => [c.x + dx + i, z]);
      if (!cells.every(([x, zz]) => solid(x, y, zz) && solid(x, y - 1, zz) && at(x, y + 1, zz) === 0)) continue;
      let ring = true;
      for (let zz = z - 1; zz <= z + 1; zz++) for (let xx = c.x + dx - 1; xx <= c.x + dx + 4; xx++) if (!solid(xx, y, zz)) ring = false;
      if (!ring) continue;
      for (const [x, zz] of cells) {
        let h = null;
        for (let i = 0; i < 14; i++) {
          h = await api.realmHit({ x, y, z: zz }, true);
          if (h.kind === 'broken' || (h.kind === 'refused' && h.problem !== 'cooldown')) break;
          await sleep(300);
        }
        if (h?.kind !== 'broken') return { failed: h };
      }
      await r.resync();
      return { x0: c.x + dx, y, z };
    }
  return null;
});
await page.waitForTimeout(1200);
if (res.trench && !res.trench.failed) {
  const t = res.trench;
  await page.evaluate(() => window.__ph3d.realm.select('@bucket'));
  await page.waitForTimeout(300);
  res.inHandEmpty = (await water()).held;
  // Fill at the nearest natural water (the W6 pond by the tavern): the bucket fills, the water stays.
  res.fill = await page.evaluate(async () => {
    const r = window.__ph3d.realm.e2e;
    const g = r.grid;
    const c = r.cell;
    let best = null;
    for (let z = c.z - 12; z <= c.z + 12; z++)
      for (let x = c.x - 12; x <= c.x + 12; x++)
        for (let y = g.h - 2; y > 0; y--) {
          const id = g.cells[(y * g.d + z) * g.w + x];
          if (id === 0) continue;
          if (id === 255) { const d = Math.hypot(x - c.x, z - c.z); if (!best || d < best.d) best = { x, y, z, d }; }
          break;
        }
    if (!best) return null;
    r.waterTap(best.x, best.y, best.z);
    await new Promise((ok) => setTimeout(ok, 6000));
    return { at: best, kind: r.kindAt(best.x, best.y, best.z), water: r.water() };
  });
  res.inHandFull = (await water()).held;
  await page.screenshot({ path: `${out}/1-trench-bucket-full.png` });
  // Pour on the trench floor at its west end.
  await page.evaluate((tt) => window.__ph3d.realm.e2e.waterTap(tt.x0, tt.y - 1, tt.z), t);
  await page.waitForTimeout(2200);
  res.afterPour = { ...(await water()), saved: await page.evaluate(() => window.__ph3d.api.state.realm.water ?? []), toasts: await toasts() };
  await page.screenshot({ path: `${out}/2-poured-runoff.png` });
  // The empty bucket on the running water (the trench's east end): refused in words.
  await page.evaluate((tt) => window.__ph3d.realm.e2e.waterTap(tt.x0 + 3, tt.y - 1, tt.z), t);
  await page.waitForTimeout(800);
  res.runoffTap = await toasts();
  // Scoop the source: the stream drains.
  await page.evaluate((tt) => window.__ph3d.realm.e2e.waterTap(tt.x0, tt.y, tt.z), t);
  await page.waitForTimeout(1500);
  res.afterScoop = { ...(await water()), saved: await page.evaluate(() => window.__ph3d.api.state.realm.water ?? []), toasts: await toasts() };
  await page.screenshot({ path: `${out}/3-scooped-drained.png` });
  // Face the camera (a short S walk) to see the bucket in the hand: full, then empty after one more pour.
  await page.keyboard.down('s');
  await page.waitForTimeout(250);
  await page.keyboard.up('s');
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/4-hand-full.png` });
  await page.evaluate(() => window.__ph3d.api.state.realm.bucket = 0);
  await page.evaluate(() => window.__ph3d.realm.select(null));
  await page.waitForTimeout(200);
  res.putAway = (await water()).held;
  await page.screenshot({ path: `${out}/5-hand-put-away.png` });
}
res.errors = errors.slice(0, 5);
console.log(JSON.stringify(res, null, 1));
await browser.close();
