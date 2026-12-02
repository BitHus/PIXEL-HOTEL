// W6 POND (coder, 2 Dec): ?world=one, enter the realm by the tavern back door, look at the pond, walk to its bank, a tap on the
// water never puts the avatar in it, then the lakePlay3d pond hook casts from the bank (driven by hand: the realm does not wire it yet).
// Usage: PW_CHROME=<chrome> node e2e/tools/w6pond.mjs <port> <outdir>   (dev server: npx vite --port <port> in client/)
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5231';
const out = process.argv[3] ?? '/tmp';
const url = `http://localhost:${port}/three.html?notitle&e2e&world=one`;
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
let failed = 0;
const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${extra ? `: ${extra}` : ''}`);
  if (!ok) failed++;
};
const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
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
await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
await page.waitForTimeout(2500);
check('realm active', await page.evaluate(() => window.__ph3d.realm.active));
// The pond: every water column (kindAt 'water').
const pond = await page.evaluate(() => {
  const e = window.__ph3d.realm.e2e;
  const g = e.grid;
  const cells = [];
  for (let z = g.z0; z < g.z0 + g.size; z++) for (let x = g.x0; x < g.x0 + g.size; x++) for (let y = 4; y < 14; y++) if (e.kindAt(x, y, z) === 'water') cells.push({ x, y, z });
  return cells;
});
check('a 4 x 4 pond of water cells', pond.length === 16, `${pond.length}`);
const level = pond[0].y;
const minX = Math.min(...pond.map((c) => c.x));
const midZ = pond[5].z;
// The bank cell west of the pond: walk there (tap its top).
const bank = { x: minX - 1, z: midZ };
const bankTop = await page.evaluate((b) => {
  const e = window.__ph3d.realm.e2e;
  for (let y = 20; y > 0; y--) if (e.kindAt(b.x, y, b.z) !== 'air' && e.kindAt(b.x, y, b.z) !== 'water') return y;
  return -1;
}, bank);
await page.screenshot({ path: `${out}/w6-01-arrive.png` });
const tapAt = async (p) => {
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.waitForTimeout(60);
  await page.mouse.up();
};
// Walk toward the bank with the keys (camera-relative: steer by where the bank is on screen against the avatar), then tap it.
for (let i = 0; i < 40; i++) {
  const s = await page.evaluate((b) => {
    const e = window.__ph3d.realm.e2e;
    const f = e.feet;
    return { t: e.screenOf(b.x, b.y, b.z, [0, 1, 0]), a: e.screenOf(Math.floor(f.x), f.y - 1, Math.floor(f.z), [0, 1, 0]), d: Math.hypot(f.x - b.x - 0.5, f.z - b.z - 0.5) };
  }, { ...bank, y: bankTop });
  if (s.d < 2.5) break;
  const dx = s.t.x - s.a.x;
  const dy = s.t.y - s.a.y;
  const keys = [];
  if (Math.abs(dx) > 20) keys.push(dx < 0 ? 'a' : 'd');
  if (Math.abs(dy) > 20) keys.push(dy < 0 ? 'w' : 's');
  for (const k of keys) await page.keyboard.down(k);
  await page.waitForTimeout(250);
  for (const k of keys) await page.keyboard.up(k);
}
await page.waitForTimeout(400);
const pb = await page.evaluate((b) => window.__ph3d.realm.e2e.screenOf(b.x, b.y, b.z, [0, 1, 0]), { ...bank, y: bankTop });
await tapAt(pb);
await page.waitForTimeout(2500);
const feet = await page.evaluate(() => window.__ph3d.realm.e2e.cell);
check('walked onto the bank', !!feet && feet.x === bank.x && feet.z === bank.z, JSON.stringify(feet));
await page.screenshot({ path: `${out}/w6-02-bank.png` });
// A tap on the water: the avatar never ends up on a water column.
const w = pond.find((c) => c.x === minX + 2 && c.z === midZ);
const pw = await page.evaluate((c) => window.__ph3d.realm.e2e.screenOf(c.x, c.y, c.z, [0, 1, 0]), w);
await tapAt(pw);
await page.waitForTimeout(2500);
const after = await page.evaluate(() => window.__ph3d.realm.e2e.cell);
check('never in the water after a tap on it', !pond.some((c) => c.x === after.x && c.z === after.z), JSON.stringify(after));
const stats = await page.evaluate(() => window.__ph3d.realm.stats());
console.log('draw calls', JSON.stringify(stats));
// The lakePlay3d pond hook, driven by hand (walk = the API walk; update ticked by rAF here).
const hook = await page.evaluate(async (c) => {
  const ph = window.__ph3d;
  const e = ph.realm.e2e;
  const scene = e.front?.parent ?? null;
  if (!scene) return 'no scene';
  ph.lake.pond.tap({ scene, grid: e.grid, from: e.cell, water: { x: c.x, z: c.z }, walk: async (to) => !!(await ph.api.realmWalk(to))?.reached });
  let last = performance.now();
  const tick = (now) => {
    ph.lake.pond.update((now - last) / 1000, now / 1000);
    last = now;
    window.__pondRaf = requestAnimationFrame(tick);
  };
  window.__pondRaf = requestAnimationFrame(tick);
  await new Promise((r) => setTimeout(r, 1500));
  return ph.lake.pond.fishing ? 'fishing' : 'not fishing';
}, w);
check('pond hook: a line is out from the bank', hook === 'fishing', hook);
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/w6-03-cast.png` });
await page.evaluate(() => {
  window.__ph3d.lake.pond.stop();
  cancelAnimationFrame(window.__pondRaf);
});
console.log('water level', level, 'bank', JSON.stringify(bank), 'top', bankTop);
check('0 console errors', errors.length === 0, errors.join(' | ').slice(0, 400));
await browser.close();
process.exit(failed ? 1 : 0);
