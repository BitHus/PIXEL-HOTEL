// REALM WATER 3D (coder, 3 Dec): headless at 412 x 915, ?world=one. The water mesh is on screen, the forged bucket shows in the hotbar's
// last empty slot, a real tap on the pond scoops (marker full), a hole is dug and a real tap pours into it (water3d redraws), refusals
// toast, and a real tap on the pond with the empty hand walks to the bank and casts. 4 shots joined into one sheet.
// Usage: node e2e/tools/realmwater.mjs <port> <out.png>   (dev server: npx vite --port <port> in client/)
import { chromium } from 'playwright';
import sharp from 'sharp';

const port = process.argv[2] ?? '5391';
const outPng = process.argv[3] ?? 'realm-water.png';
const url = `http://localhost:${port}/three.html?notitle&e2e&world=one`;
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
let failed = 0;
const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${extra ? `: ${extra}` : ''}`);
  if (!ok) failed++;
};
const W = 412;
const H = 915;
const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
const toasts = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
await page.goto(url);
await page.waitForTimeout(2500);
const click = async (sel) => {
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
  await page.waitForTimeout(700);
};
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
await click('button:has-text("Next: your room")');
await click('button:has-text("Open my tavern")');
await page.waitForTimeout(3000);
await click('button:has-text("Thanks")');
// The bucket is forged (gear), as the Workshop would: straight into the state for the check.
await page.evaluate(() => {
  const a = window.__ph3d.api;
  a.state = { ...a.state, player: { ...a.state.player, gear: [...a.state.player.gear, 'bucket'] } };
});
// Toasts: every text that shows (the lane removes them later).
await page.exposeFunction('__toast', (t) => toasts.push(t));
await page.evaluate(() => {
  new MutationObserver((ms) => {
    for (const m of ms) for (const n of m.addedNodes) if (n instanceof HTMLElement && /toast/.test(n.className)) window.__toast(n.textContent ?? '');
  }).observe(document.body, { childList: true, subtree: true });
});
await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
await page.waitForTimeout(5000);
check('realm active', await page.evaluate(() => window.__ph3d.realm.active));

/** Water columns (top cells) of the client grid, nearest the feet first. */
const waterTops = () =>
  page.evaluate(() => {
    const r = window.__ph3d.realm.e2e;
    const g = r.grid;
    const f = r.feet;
    const out = [];
    for (let z = g.z0; z < g.z0 + g.size; z++)
      for (let x = g.x0; x < g.x0 + g.size; x++)
        for (let y = g.h - 2; y > 0; y--)
          if (g.cells[(y * g.d + z) * g.w + x] === 255) {
            if (g.cells[((y + 1) * g.d + z) * g.w + x] !== 255) out.push({ x, y, z, d: Math.hypot(x + 0.5 - f.x, z + 0.5 - f.z) });
            break;
          }
    return out.sort((a, b) => a.d - b.d);
  });
const tap = async (p) => {
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.waitForTimeout(50);
  await page.mouse.up();
};
/** A real tap on the bucket slot (the hotbar listens to pointer presses). */
/** Turns the camera a quarter at a time (up to 3) until every cell in `cells` is seen from the front (picked through its top). */
const clearView = async (cells) => {
  for (let k = 0; k < 4; k++) {
    let all = true;
    let low = 0;
    for (const c of cells) {
      const p = await screenOf(c);
      if (!p.found) all = false;
      low = Math.max(low, p.y);
    }
    // The tavern and the shaft house are not in the pick grid: their doors must sit higher on screen (further back) than the water.
    const doors = await page.evaluate(() => {
      const r = window.__ph3d.realm.e2e;
      return r.portal ? [r.screenOf(r.portal.x, r.portal.y, r.portal.z, [0, 0, 0])] : [];
    });
    if (all && doors.every((d) => d.y < low - 120)) return true;
    await page.evaluate(() => window.__ph3d.realm.turn(1));
    await page.waitForTimeout(1200);
  }
  return false;
};
const tapSlot = async () => {
  const bx = await page.locator('.hotbar-slot.tool-slot').first().boundingBox();
  if (bx) await tap({ x: bx.x + bx.width / 2, y: bx.y + bx.height / 2 });
  await page.waitForTimeout(150);
};
/** A screen point whose pick (the same ray a press uses) is cell c through face n; the face middle when none is found. */
const screenOf = (c, n = [0, 1, 0]) =>
  page.evaluate(([c, n]) => {
    const r = window.__ph3d.realm.e2e;
    const base = r.screenOf(c.x, c.y, c.z, n);
    for (let rad = 0; rad <= 30; rad += 3)
      for (let dy = -rad; dy <= rad; dy += 3)
        for (let dx = -rad; dx <= rad; dx += 3) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
          const sx = base.x + dx;
          const sy = base.y + dy;
          if (sx < 24 || sy < 90 || sx > innerWidth - 24 || sy > innerHeight - 140) continue; // on screen, clear of the top bar and hotbar
          const q = r.pick(base.x + dx, base.y + dy);
          if (q && q.x === c.x && q.y === c.y && q.z === c.z && q.n[0] === n[0] && q.n[1] === n[1] && q.n[2] === n[2]) return { x: base.x + dx, y: base.y + dy, found: true };
        }
    return { ...base, found: false };
  }, [c, n]);
/** Looks at a cell: the camera eases there by walking the avatar next to it is not needed; the pond is in view once zoomed out. */
await page.evaluate(() => window.__ph3d.realm.zoom(0.75));
await page.waitForTimeout(1200);

const tops = await waterTops();
const ws = await page.evaluate(() => window.__ph3d.realm.e2e.water());
check('water mesh drawn', ws.meshes > 0 && ws.quads >= tops.length, JSON.stringify({ ...ws, columns: tops.length }));
check('bucket owned in the realm', ws.bucket.owned === true, JSON.stringify(ws.bucket));
const slot = await page.evaluate(() => {
  const s = document.querySelector('.hotbar-slot.tool-slot');
  return s ? { index: s.dataset.index, full: s.classList.contains('tool-full'), img: !s.querySelector('img')?.hidden } : null;
});
check('bucket shows in the hotbar (last empty slot)', slot !== null && slot.img, JSON.stringify(slot));
const shots = [];
const S = async (n) => {
  const p = `${outPng}.${n}.png`;
  await page.screenshot({ path: p });
  shots.push(p);
};
let pondCell = tops[0];
// Day light for the sheet, then walk to the pond's bank (the realm's tap-walk) so it is in the picture.
await page.evaluate(() => window.__ph3d.stage.setNight?.(false));
const pondMid = tops.reduce((a, c) => ({ x: a.x + c.x / tops.length, z: a.z + c.z / tops.length }), { x: 0, z: 0 });
// The west bank (the tavern stands east of the pond: from there the camera looks over the water at it, not over its roof).
const west = Math.min(...tops.map((t) => t.x)) - 2;
console.log('walk', await page.evaluate((c) => Promise.race([window.__ph3d.realm.e2e.walkNear(c.x, c.y + 1, c.z), new Promise((ok) => setTimeout(() => ok('timeout'), 8000))]), { x: west, y: pondCell.y, z: Math.round(pondMid.z) }));
await page.waitForTimeout(3500);
await page.evaluate(() => window.__ph3d.realm.zoom(1.25));
await page.waitForTimeout(1500);
pondCell = (await waterTops())[0];
console.log('pond cell', JSON.stringify(pondCell), 'clear view', await clearView(tops.slice(0, 6)));
await S('1-water');

// 1. Bucket in hand: tap the slot.
await tapSlot();
await page.waitForTimeout(400);
check('bucket in hand', await page.evaluate(() => window.__ph3d.realm.bucketInHand));
// 2. Scoop: a real tap on the nearest water (walks closer when far, then scoops).
await tap(await screenOf(pondCell));
await page.waitForTimeout(4000);
let b = await page.evaluate(() => window.__ph3d.realm.e2e.water().bucket);
check('a tap on the pond scoops (bucket full)', b.water === 1, JSON.stringify(b));
check('the slot marker shows full', await page.evaluate(() => document.querySelector('.hotbar-slot.tool-slot')?.classList.contains('tool-full') === true));
await S('2-scoop');

// 3. A hole on flat ground near the feet: put the bucket away, punch the top block (hold), then pour into it.
const hole = await page.evaluate((tops) => {
  const r = window.__ph3d.realm.e2e;
  const trees = r.trees().list;
  const farFromPond = (x, z) => tops.every((t) => Math.max(Math.abs(t.x - x), Math.abs(t.z - z)) > 4) && trees.every((t) => Math.max(Math.abs(t.x - x), Math.abs(t.z - z)) > 2);
  const g = r.grid;
  const f = r.cell;
  const solid = (xx, yy, zz) => !['air', 'water', 'lava'].includes(r.kindAt(xx, yy, zz));
  const ok = (x, y, z) =>
    x > g.x0 + 1 && z > g.z0 + 1 && x < g.x0 + g.size - 2 && z < g.z0 + g.size - 2 &&
    solid(x, y, z) && r.kindAt(x, y + 1, z) === 'air' && r.kindAt(x - 1, y + 1, z) === 'air' && solid(x - 1, y, z) &&
    solid(x + 1, y, z) && solid(x - 1, y, z) && solid(x, y, z + 1) && solid(x, y, z - 1) && solid(x, y - 1, z) &&
    [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]].every(([dx, dz]) => r.kindAt(x + dx, y, z + dz) !== 'water' && r.kindAt(x + dx, y + 1, z + dz) === 'air');
  const out = [];
  for (let dz = -9; dz <= 9; dz++) for (let dx = -9; dx <= 9; dx++) if (farFromPond(f.x + dx, f.z + dz) && ok(f.x + dx, f.y - 1, f.z + dz)) out.push({ x: f.x + dx, y: f.y - 1, z: f.z + dz, d: Math.abs(dx) + Math.abs(dz) });
  out.sort((a, b) => a.d - b.d);
  return out[0] ?? null;
}, tops);
if (hole) console.log('to the hole', await page.evaluate((c) => Promise.race([window.__ph3d.realm.e2e.walkNear(c.x - 1, c.y + 1, c.z), new Promise((ok) => setTimeout(() => ok('timeout'), 8000))]), hole));
await page.waitForTimeout(1500);
check('a flat cell to dig', hole !== null, JSON.stringify(hole));
if (hole) {
  await tapSlot(); // put the bucket away: the fist punches
  await page.waitForTimeout(300);
  const p = await screenOf(hole);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(250);
    if ((await page.evaluate((c) => window.__ph3d.realm.e2e.kindAt(c.x, c.y, c.z), hole)) === 'air') break;
  }
  await page.mouse.up();
  const dug = await page.evaluate((c) => window.__ph3d.realm.e2e.kindAt(c.x, c.y, c.z), hole);
  check('the hole is dug', dug === 'air', dug);
  await tapSlot(); // bucket back in hand
  await page.waitForTimeout(300);
  const before = (await page.evaluate(() => window.__ph3d.realm.e2e.water())).quads;
  // Tap the hole's floor (the top face of the block under it): the water goes into the hole.
  // A face that looks into the hole: its floor, or one of its four walls (a 1-wide hole is mostly hidden by its rim).
  let floorAt = null;
  for (const [c, n] of [
    [{ x: hole.x, y: hole.y - 1, z: hole.z }, [0, 1, 0]],
    [{ x: hole.x + 1, y: hole.y, z: hole.z }, [-1, 0, 0]],
    [{ x: hole.x - 1, y: hole.y, z: hole.z }, [1, 0, 0]],
    [{ x: hole.x, y: hole.y, z: hole.z + 1 }, [0, 0, -1]],
    [{ x: hole.x, y: hole.y, z: hole.z - 1 }, [0, 0, 1]],
  ]) {
    const p = await screenOf(c, n);
    if (p.found) {
      floorAt = p;
      break;
    }
  }
  check('a face into the hole is on screen', floorAt !== null);
  floorAt ??= await screenOf({ x: hole.x, y: hole.y - 1, z: hole.z });
  await tap(floorAt);
  await page.waitForTimeout(2500);
  const after = await page.evaluate((c) => ({ kind: window.__ph3d.realm.e2e.kindAt(c.x, c.y, c.z), w: window.__ph3d.realm.e2e.water(), saved: window.__ph3d.api.state.realm.water ?? [] }), hole);
  check('a tap pours into the hole', after.kind === 'water' && after.w.bucket.water === 0 && after.saved.includes(`${hole.x},${hole.y},${hole.z}`), JSON.stringify({ kind: after.kind, bucket: after.w.bucket, saved: after.saved }));
  check('the water mesh redrew', after.w.quads > before, `${before} -> ${after.w.quads}`);
  await page.waitForTimeout(600);
  await S('3-pour');
  // Refusals: an empty bucket on dry ground tries to scoop: "There is no water there."
  const n0 = toasts.length;
  await tap(await screenOf({ x: hole.x + 1, y: hole.y, z: hole.z }));
  await page.waitForTimeout(1200);
  check('a refusal toasts friendly words', toasts.slice(n0).some((t) => /no water there/i.test(t)), JSON.stringify(toasts.slice(n0)));
  // Punching the block that holds the water in is refused with words.
}

// 4. Empty hand, a tap on the pond: realmFish walks to the bank, then the lake's cast flow runs (bobber out, a session).
await tapSlot(); // put the bucket away
await page.waitForTimeout(300);
if (hole) {
  // The poured puddle is one column: a cast there is refused with words.
  const n0 = toasts.length;
  await tap(await screenOf(hole));
  await page.waitForTimeout(1500);
  check('a cast at a 1-column puddle says too small', toasts.slice(n0).some((t) => /too small/i.test(t)), JSON.stringify(toasts.slice(n0)));
}
const t2 = pondCell;
const n1 = toasts.length;
// Back toward the pond (a tap on far water walks to its bank by itself; the pond only has to be on screen to be tapped).
await page.evaluate((c) => Promise.race([window.__ph3d.realm.e2e.walkNear(c.x, c.y + 1, c.z), new Promise((ok) => setTimeout(ok, 8000))]), { x: west, y: pondCell.y, z: Math.round(pondMid.z) + 3 });
await page.waitForTimeout(3500); // the camera eases after the walk
let castAt = await screenOf(t2);
for (const t of tops) {
  if (castAt.found) break;
  castAt = await screenOf(t);
}
check('the pond is on screen to tap', castAt.found);
await page.evaluate(() => {
  const a = window.__ph3d.api;
  const f = a.realmFish.bind(a);
  window.__fishLog = [];
  a.realmFish = async (c) => {
    const r = await f(c);
    window.__fishLog.push({ c, kind: r.kind, problem: r.problem, len: r.path?.length });
    return r;
  };
});
await tap(castAt);
await page.waitForTimeout(5000);
const fishing = await page.evaluate(() => ({ pond: window.__ph3d.lake?.pond.fishing ?? null, session: window.__ph3d.api.fish?.phase ?? null }));
check('a tap on the pond casts (fishing any water)', fishing.pond === true && fishing.session !== null, JSON.stringify({ fishing, toasts: toasts.slice(n1), log: await page.evaluate(() => window.__fishLog), pick: await page.evaluate((p) => window.__ph3d.realm.e2e.pick(p.x, p.y), castAt), tool: await page.evaluate(() => window.__ph3d.realm.e2e.tool), at: castAt, el: await page.evaluate((p) => { const e = document.elementFromPoint(p.x, p.y); return e ? `${e.tagName}.${e.className}` : null; }, castAt) }));
await S('4-cast');
check('0 console errors', errors.length === 0, errors.join(' | ').slice(0, 600));
await ctx.close();
await browser.close();

const gap = 16;
const SW = Math.round(W * 0.75);
const SH = Math.round(H * 0.75);
const tiles = await Promise.all(shots.map((p) => sharp(p).resize(SW, SH).png().toBuffer()));
await sharp({ create: { width: (SW + gap) * tiles.length + gap, height: SH + gap * 2, channels: 4, background: '#1a1420' } })
  .composite(tiles.map((input, i) => ({ input, left: gap + i * (SW + gap), top: gap })))
  .png()
  .toFile(outPng);
console.log(`sheet ${outPng}; toasts ${JSON.stringify(toasts)}; FAILS ${failed}`);
process.exit(failed ? 1 : 0);
