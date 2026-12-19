// FARM 19 DEC C look check (copy of farm-fv5.mjs, land part only): plant a row of turnips on the land, tap a young one: the field card
// with its 'For the tavern' line. node e2e/tools/farm-19dec-c.mjs <port> <outdir> <w> <h>   (dev server: npx vite --port <port> --strictPort in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5304';
const out = process.argv[3] ?? 'docs/art-sheets/farm-19dec-c';
const W = Number(process.argv[4] ?? 412);
const H = Number(process.argv[5] ?? 915);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&square=0`);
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
const S = async (n, wait = 700) => {
  await page.waitForTimeout(wait);
  await page.screenshot({ path: `${out}/${W}-${n}.png` });
  console.log('shot', n);
};
const pouch = () =>
  page.evaluate(() => {
    const t = document.querySelector('#ui .seed-pouch');
    if (!t) return 'none';
    const r = t.getBoundingClientRect();
    const hb = document.querySelector('#ui .hotbar')?.getBoundingClientRect();
    const slots = [...t.querySelectorAll('.seed-pouch-slot')].map((b) => {
      const s = b.getBoundingClientRect();
      return `${b.dataset.seed}:${Math.round(s.width)}x${Math.round(s.height)}${b.classList.contains('on') ? ':on' : ''}`;
    });
    return { shown: getComputedStyle(t).display !== 'none' && r.width > 0, top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), hotbarTop: hb ? Math.round(hb.top) : null, slots };
  });

await page.evaluate(async () => {
  const { api } = window.__ph3d;
  await api.grantGuide(0, { turnip_seed: 4, barley_seed: 4 });
});
await page.evaluate(() => window.__ph3d.realm.enter());
await page.waitForTimeout(9000);
await page.evaluate(() => window.__ph3d.inventory.refresh());
await page.waitForTimeout(800);
console.log('arrival (cobble path: no pouch)', JSON.stringify(await pouch()));
await S('00-land-path-nopouch', 300);
// Walk onto open grass: the nearest grass top with 4 grass tops east of it.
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
      const ys = [0, 1, 2, 3, 4].map((i) => top(x + i, z)).concat([top(x, z + 1), top(x + 1, z + 1), top(x + 2, z + 1), top(x + 3, z + 1)]);
      if (ys.some((y) => y === null || y !== ys[0])) continue;
      const d = Math.hypot(dx, dz);
      if (!best || d < best.d) best = { x, y: ys[0], z, d };
    }
  return best;
});
console.log('goal', JSON.stringify(goal));
if (goal) {
  await page.evaluate((g) => Promise.race([window.__ph3d.realm.e2e.walkNear(g.x, g.y + 1, g.z), new Promise((ok) => setTimeout(ok, 9000))]), goal);
  await page.waitForTimeout(1500);
}
const where = await page.evaluate(() => {
  const r = window.__ph3d.realm;
  const c = r.e2e.cell;
  return { cell: c, under: r.e2e.kindAt(c.x, c.y - 1, c.z), onField: r.onField() };
});
console.log('arrive', JSON.stringify(where), JSON.stringify(await pouch()));
await S('01-land-pouch', 300);

// Plant through the API next to the avatar, then a punch on the young plant (the tap path) shows the field card.
for (const seed of ['turnip_seed', 'barley_seed']) {
  const spot = await page.evaluate(async (seed) => {
    const { api } = window.__ph3d;
    const r = window.__ph3d.realm.e2e;
    const f = r.cell;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1]]) {
      const x = f.x + dx, z = f.z + dz;
      for (let y = f.y + 1; y >= f.y - 2; y--) {
        const k = r.kindAt(x, y, z);
        if (k === 'air' || r.kindAt(x, y + 1, z) !== 'air') continue;
        if (r.realm.plants[`${x},${y},${z}`] || r.realm.plants[`${x},${y + 1},${z}`]) break;
        const res = await api.realmPlant({ x, y, z }, seed, false);
        await r.resync();
        return { x, y, z, k, res: res?.kind ?? res };
      }
    }
    return null;
  }, seed);
  console.log('plant', seed, JSON.stringify(spot));
  if (!spot) continue;
  await page.waitForTimeout(800);
  for (const y of [spot.y, spot.y + 1]) {
    await page.evaluate((c) => window.__ph3d.realm.e2e.punch(c.x, c.y, c.z), { ...spot, y });
    await page.waitForTimeout(700);
    const card = await page.evaluate(() => {
      const c = document.querySelector('#ui .field-card');
      if (!c || c.hidden) return null;
      const r = c.getBoundingClientRect();
      return { text: c.textContent, top: Math.round(r.top), left: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height) };
    });
    console.log('card', JSON.stringify(card));
    if (card) {
      await S(`04-field-card-${seed}`, 100);
      break;
    }
  }
}
console.log('errors', JSON.stringify(errors.slice(0, 10)));
await browser.close();
