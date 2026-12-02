// C3 TOY BLOCKS (coder 2 Dec): the realm in the real 3D game, headless (desk size, W walks). Places a song block and a spring cushion in a
// row in front of the avatar (real taps on the block tops with the tool selected), walks over them with W: the song block plays its note
// (toyLog 'step') and the cushion throws the avatar up (toyLog 'bounce', the feet rise well over a plain jump). Then a bell and a lantern
// for the look; punching the bell rings it. Prints OK / FAIL lines and console errors; shots go to <outdir> (look, do not commit).
// Usage: PW_CHROME=<chrome> node e2e/_toyshot.mjs <port> <outdir>   (dev server: npx vite --port <port> in client/)
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5213';
const out = process.argv[3] ?? 'test-results/toys';
const url = `http://localhost:${port}/three.html?notitle&e2e`;

const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
let failed = 0;
const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${extra ? `: ${extra}` : ''}`);
  if (!ok) failed++;
};
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.goto(url);
await page.waitForTimeout(2500);
const S = (n) => page.screenshot({ path: `${out}/${n}.png` });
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
await S('00-start');
// Into the realm (the e2e hook: the HUD route to the land changes with the one-world work).
await page.evaluate(() => window.__ph3d.realm.enter());
await page.waitForTimeout(2500);
check('realm active', await page.evaluate(() => window.__ph3d.realm.active));

// The test grant: the toys in the bag.
await page.evaluate(() => {
  const m = window.__ph3d.api.state.player.materials;
  for (const id of ['song_block', 'spring_cushion', 'call_bell', 'lantern_block']) m[id] = 4;
});
const R = (f, a) => page.evaluate(f, a);
const feet = () => R(() => window.__ph3d.realm.e2e.feet);

// Off the tavern plot (protected): walk toward the camera and to the side first.
const hold = async (key, ms) => {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
  await page.waitForTimeout(400);
};
await hold('KeyS', 1800);
await hold('KeyD', 1200);
/** The ground vector a key walks (camera relative, unit). */
const vecOf = async (key) => {
  const a = await feet();
  await hold(key, 260);
  const b = await feet();
  const n = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  return [(b.x - a.x) / n, (b.z - a.z) / n];
};
const w = await vecOf('KeyW');
const d = await vecOf('KeyD');
// Single keys and pairs whose sum lies along a grid axis (the camera may look at a quarter view: then W + D walks straight).
const combos = [];
for (const [ks, v] of [
  [['KeyW'], w], [['KeyS'], [-w[0], -w[1]]], [['KeyD'], d], [['KeyA'], [-d[0], -d[1]]],
  [['KeyW', 'KeyD'], [w[0] + d[0], w[1] + d[1]]], [['KeyW', 'KeyA'], [w[0] - d[0], w[1] - d[1]]],
  [['KeyS', 'KeyD'], [d[0] - w[0], d[1] - w[1]]], [['KeyS', 'KeyA'], [-w[0] - d[0], -w[1] - d[1]]],
]) {
  const n = Math.hypot(v[0], v[1]);
  if (n < 0.5) continue;
  const ux = v[0] / n;
  const uz = v[1] / n;
  if (Math.abs(ux) > 0.97) combos.push([ks, [Math.sign(ux), 0]]);
  else if (Math.abs(uz) > 0.97) combos.push([ks, [0, Math.sign(uz)]]);
}
const keys = combos;
console.log('axes', JSON.stringify(keys), 'w', w, 'd', d);

/** The top solid y of a column (-1 = none). */
const topY = (x, z) =>
  R(({ x, z }) => {
    const r = window.__ph3d.realm.e2e;
    for (let y = 23; y > 0; y--) if (r.kindAt(x, y, z) !== 'air') return y;
    return -1;
  }, { x, z });
const kindAt = (x, y, z) => R(({ x, y, z }) => window.__ph3d.realm.e2e.kindAt(x, y, z), { x, y, z });

/** Taps the TOP face of the column's top block at (x, z) with `tool`; returns the kind now on top of it. */
const placeOnTop = async (x, z, tool) => {
  await R((t) => window.__ph3d.realm.select(t), tool);
  await page.waitForTimeout(250);
  const y = await topY(x, z);
  const p = await R(({ x, y, z }) => window.__ph3d.realm.e2e.screenOf(x, y, z, [0, 1, 0]), { x, y, z });
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.waitForTimeout(60);
  await page.mouse.up();
  await page.waitForTimeout(900);
  const k = await kindAt(x, y + 1, z);
  if (k !== tool) console.log('  place', tool, 'at', x, y + 1, z, '->', k, '| pick', JSON.stringify(await R((p) => window.__ph3d.realm.e2e.pick(p.x, p.y), p)));
  return k;
};

// A direction with flat grass for 5 cells where the song block and the cushion can go (not the tavern plot, no lava, no water).
let walkKey = null;
let dir = null;
let f = null;
for (let tries = 0; tries < 5 && walkKey === null; tries++) {
 if (tries > 0) {
  const [mk] = keys[tries % keys.length];
  for (const k of mk) await page.keyboard.down(k);
  await page.waitForTimeout(900);
  for (const k of mk) await page.keyboard.up(k);
  await page.waitForTimeout(500);
 }
for (const [key, dv] of keys) {
  f = await R(() => window.__ph3d.realm.e2e.cell);
  let flatRow = true;
  for (let k = 1; k <= 5 && flatRow; k++) {
    const x = f.x + dv[0] * k;
    const z = f.z + dv[1] * k;
    flatRow = (await topY(x, z)) === f.y - 1 && ['grass', 't:dirt', 'dirt'].includes(await kindAt(x, f.y - 1, z));
  }
  if (!flatRow) continue;
  // The far one first: a placed near block would hide the far top from the tap.
  const spring = { x: f.x + dv[0] * 3, z: f.z + dv[1] * 3 };
  if ((await placeOnTop(spring.x, spring.z, 'spring_cushion')) !== 'spring_cushion') continue;
  const song = { x: f.x + dv[0] * 2, z: f.z + dv[1] * 2 };
  check('song block placed', (await placeOnTop(song.x, song.z, 'song_block')) === 'song_block');
  walkKey = key;
  dir = dv;
  break;
}
}
check('spring cushion placed in a flat row', walkKey !== null, String(walkKey));
dir ??= [0, -1];
walkKey ??= ['KeyW'];
await R(() => window.__ph3d.realm.select(null));
await page.waitForTimeout(400);
// Walk W over the song block onto the cushion.
const start = await feet();
const y0 = start.y;
for (const k of walkKey) await page.keyboard.down(k);
let maxY = y0;
for (let i = 0; i < 30; i++) {
  await page.waitForTimeout(50);
  maxY = Math.max(maxY, (await feet()).y);
  if (i === 14) await S('02-bounce');
}
for (const k of walkKey) await page.keyboard.up(k);
for (let i = 0; i < 20; i++) {
  await page.waitForTimeout(60);
  maxY = Math.max(maxY, (await feet()).y);
}
const log = await R(() => window.__ph3d.realm.e2e.toyLog());
const end = await feet();
console.log('toyLog', JSON.stringify(log), 'feet', JSON.stringify(start), '->', JSON.stringify(end), 'max y', maxY.toFixed(2));
check('the song block played on the step', log.some((e) => e.kind === 'step'));
check('the cushion bounced the avatar', log.some((e) => e.kind === 'bounce'));
check('the bounce went higher than a plain jump', maxY - y0 > 2, (maxY - y0).toFixed(2));
await S('03-after');

// The bell and the lantern next to where the walk ended.
f = await R(() => window.__ph3d.realm.e2e.cell);
const side = [dir[1], -dir[0]];
/** Places `tool` on the first spot near the start that takes it (a tree or a plot may stand on one). */
const placeNear = async (tool, spots) => {
  for (const [a, b] of spots) {
    const c = { x: f.x + side[0] * a - dir[0] * b, z: f.z + side[1] * a - dir[1] * b };
    if ((await placeOnTop(c.x, c.z, tool)) === tool) return c;
  }
  return null;
};
const bell = await placeNear('call_bell', [[2, 0], [-2, 0], [2, 1], [-2, 1], [1, 2], [-1, 2], [0, 2]]);
check('call bell placed', bell !== null, JSON.stringify(bell));
const lantern = await placeNear('lantern_block', [[-2, 0], [2, 0], [-2, 1], [2, 1], [-1, 2], [1, 2], [0, 2]]);
check('lantern placed', lantern !== null, JSON.stringify(lantern));
await R(() => window.__ph3d.realm.select(null));
await page.waitForTimeout(400);
const toys = await R(() => window.__ph3d.realm.e2e.toys());
console.log('toys', JSON.stringify(toys));
check('four toy models drawn', toys.length >= 4, String(toys.length));
await S('01-toys-placed');


// Punch the bell (fist; walk back near it first is not needed: a far tap walks closer, then acts).
const bellAt = bell ?? { x: 0, z: 0 };
const by = await R(({ x, z }) => {
  const r = window.__ph3d.realm.e2e;
  for (let y = 23; y > 0; y--) if (r.kindAt(x, y, z) === 'call_bell') return y;
  return -1;
}, bellAt);
const bp = await R(({ x, y, z }) => window.__ph3d.realm.e2e.screenOf(x, y, z, [0, 1, 0]), { x: bellAt.x, y: by, z: bellAt.z });
await page.mouse.move(bp.x, bp.y);
await page.mouse.down();
await page.waitForTimeout(60);
await page.mouse.up();
await page.waitForTimeout(3500);
const log2 = await R(() => window.__ph3d.realm.e2e.toyLog());
check('punching the bell rings it', log2.some((e) => e.kind === 'bell'), JSON.stringify(log2.slice(-3)));
await S('04-bell');
check('no console errors', errors.length === 0, errors.slice(0, 5).join(' | '));
await browser.close();
console.log(failed ? `${failed} FAILED` : 'ALL OK');
process.exit(failed ? 1 : 0);
