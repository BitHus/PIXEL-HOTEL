// FV5 SEED POUCH + HOLD TO PLANT + FV6 FIELD CARD shots (ui 7 Dec): a new game with seeds in the bag, into the land, the pouch on the
// grass, a pouch tap takes a seed, a held finger slides along a row and plants it, then a punch on a young plant shows the field card.
// node e2e/tools/farm-fv5.mjs <port> <outdir> <w> <h>   (dev server: npx vite --port <port> --strictPort in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5304';
const out = process.argv[3] ?? 'docs/art-sheets/farm-fv5';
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
  await api.grantGuide(0, { turnip_seed: 12, potato_seed: 6, carrot_seed: 4, dirt_seed: 5, beet_seed: 2 });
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

// Tap the first pouch slot: the seed goes in the hand (orange ring).
await page.locator('#ui .seed-pouch .seed-pouch-slot').first().dispatchEvent('click');
await page.waitForTimeout(500);
console.log('picked', JSON.stringify(await pouch()), await page.evaluate(() => window.__ph3d.realm.e2e.tool));
await S('02-seed-in-hand', 200);

// A row of free grass / dirt tops in reach beside the avatar (x + 1..3, same z), then press on the first and slide over the rest.
const row = await page.evaluate(() => {
  const r = window.__ph3d.realm.e2e;
  const f = r.cell;
  const free = (x, z) => {
    for (let y = f.y + 1; y >= f.y - 2; y--) {
      const k = r.kindAt(x, y, z);
      if (k !== 'air' && r.kindAt(x, y + 1, z) === 'air') return (k === 'grass' || k === 'dirt') && !r.realm.plants[`${x},${y},${z}`] ? y : null;
    }
    return null;
  };
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const cells = [];
    for (let i = 1; i <= 3; i++) {
      const x = f.x + dx * i + (dz !== 0 ? 1 : 0);
      const z = f.z + dz * i + (dx !== 0 ? 1 : 0);
      const y = free(x, z);
      if (y === null) break;
      cells.push({ x, y, z, s: r.screenOf(x, y, z, [0, 1, 0]) });
    }
    if (cells.length >= 3) return cells;
  }
  return null;
});
console.log('row', JSON.stringify(row));
if (row) {
  const [a, ...rest] = row;
  await page.mouse.move(a.s.x, a.s.y);
  await page.mouse.down();
  await page.waitForTimeout(400);
  for (const c of rest) {
    for (let k = 1; k <= 6; k++) {
      const p = { x: a.s.x + ((c.s.x - a.s.x) * k) / 6, y: a.s.y + ((c.s.y - a.s.y) * k) / 6 };
      await page.mouse.move(p.x, p.y);
      await page.waitForTimeout(60);
    }
    await page.waitForTimeout(300);
    a.s = c.s;
  }
  await page.mouse.up();
  await page.waitForTimeout(1200);
  const planted = await page.evaluate((cells) => cells.map((c) => !!window.__ph3d.realm.e2e.realm.plants[`${c.x},${c.y},${c.z}`]), row);
  console.log('planted row', JSON.stringify(planted), JSON.stringify(await pouch()), await page.evaluate(() => window.__ph3d.inventory.inventory.materials.turnip_seed), await page.evaluate(async () => (await window.__ph3d.api.getInventory()).materials.turnip_seed));
  await S('03-row-planted', 300);
  // Fist again (tap the ringed pouch slot = put away), then a tap on the first young plant: the field card.
  await page.locator('#ui .seed-pouch .seed-pouch-slot.on').first().dispatchEvent('click');
  await page.waitForTimeout(400);
  const s = await page.evaluate((c) => window.__ph3d.realm.e2e.screenOf(c.x, c.y, c.z, [0, 1, 0]), row[0]);
  await page.mouse.click(s.x, s.y);
  await page.waitForTimeout(900);
  const card = await page.evaluate(() => {
    const c = document.querySelector('#ui .field-card');
    if (!c || c.hidden) return null;
    const r = c.getBoundingClientRect();
    return { text: c.textContent, top: Math.round(r.top), left: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height) };
  });
  console.log('card', JSON.stringify(card));
  await S('04-field-card', 100);
}
// THE FARM ROOM: soil beds; stand on one (pouch), hold a seed on the next bed cell and slide along the bed (a planted row).
await page.evaluate(() => window.__ph3d.realm.leave());
await page.waitForTimeout(3000);
await page.evaluate(() => window.__ph3d.places.openKind('farm'));
await page.waitForTimeout(6000);
const bed = await page.evaluate(async () => {
  const { view, api, me } = window.__ph3d;
  const room = view.room;
  const soil = new Set(Object.entries(room.floorCells ?? {}).filter(([, s]) => s === 'soil').map(([k]) => k));
  for (const k of soil) {
    const [c, r] = k.split(',').map(Number);
    const run = [0, 1, 2, 3].every((i) => soil.has(`${c + i},${r}`) && !room.plants?.[`${c + i},${r}`]);
    if (!run) continue;
    const path = await api.walk({ x: c * 32 + 16, y: r * 32 + 16 });
    if (path) me.follow(path, null, false);
    return { c, r, n: soil.size };
  }
  return { n: soil.size };
});
console.log('farm bed', JSON.stringify(bed));
await page.waitForTimeout(3500);
await page.evaluate(() => window.__ph3d.inventory.refresh());
await page.waitForTimeout(600);
console.log('farm pouch', JSON.stringify(await pouch()), await page.evaluate(() => window.__ph3d.blocks.onField()));
await S('05-farm-pouch', 200);
if (bed.c !== undefined) {
  const slot = page.locator('#ui .seed-pouch .seed-pouch-slot:not(.on)').first();
  if (await slot.count()) await slot.dispatchEvent('click');
  await page.waitForTimeout(400);
  const scr = await page.evaluate((b) => {
    const cam = window.__ph3d.rig.camera;
    cam.updateMatrixWorld();
    const P = cam.projectionMatrix.elements, V = cam.matrixWorldInverse.elements;
    const mul = (m, v) => [0, 1, 2, 3].map((i) => m[i] * v[0] + m[4 + i] * v[1] + m[8 + i] * v[2] + m[12 + i] * v[3]);
    const rc = document.querySelector('canvas').getBoundingClientRect();
    return [1, 2, 3].map((i) => {
      const p = mul(P, mul(V, [b.c + i + 0.5, 0.05, b.r + 0.5, 1]));
      return { x: rc.left + ((p[0] / p[3] + 1) / 2) * rc.width, y: rc.top + ((1 - p[1] / p[3]) / 2) * rc.height };
    });
  }, bed);
  await page.mouse.move(scr[0].x, scr[0].y);
  await page.mouse.down();
  await page.waitForTimeout(700); // past HOLD_WALK_MS: a hold
  for (const p of scr.slice(1)) {
    await page.mouse.move(p.x, p.y, { steps: 6 });
    await page.waitForTimeout(400);
  }
  await page.mouse.up();
  await page.waitForTimeout(1200);
  const planted = await page.evaluate((b) => [1, 2, 3].map((i) => !!window.__ph3d.view.room.plants?.[`${b.c + i},${b.r}`]), bed);
  console.log('farm row planted', JSON.stringify(planted));
  await S('06-farm-row', 200);
}
console.log('errors', JSON.stringify(errors.slice(0, 10)));
await browser.close();
