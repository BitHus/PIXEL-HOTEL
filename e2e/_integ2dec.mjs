// INTEGRATION 2 Dec (coder): ?world=one at 360x780: tavern (no errors), realm via the back door, walk (footsteps: realm.walking),
// a real tap on the pond water casts (lake.pond.fishing), the shaft-house crypt door asks, 0 console errors.
// Usage: node e2e/_integ2dec.mjs <port> <outdir>   (dev server: npx vite --port <port> in client/)
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5241';
const out = process.argv[3] ?? '.';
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
await click('button:has-text("Thanks")');
check('tavern: 0 errors so far', errors.length === 0, errors.join(' | ').slice(0, 300));
await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
await page.waitForTimeout(2500);
check('realm active', await page.evaluate(() => window.__ph3d.realm.active));
const tapAt = async (p) => {
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.waitForTimeout(60);
  await page.mouse.up();
};
// Walk with the keys and sample realm.walking + the surface under the feet.
await page.keyboard.down('s');
await page.waitForTimeout(400);
const walk = await page.evaluate(() => ({ walking: window.__ph3d.realm.walking, under: window.__ph3d.realm.blockUnderFeet() }));
await page.keyboard.up('s');
check('realm.walking while the keys move', walk.walking === true, JSON.stringify(walk));
await page.waitForTimeout(400);
check('realm.walking false when stopped', (await page.evaluate(() => window.__ph3d.realm.walking)) === false);
// The pond: tap a water cell for real.
const pond = await page.evaluate(() => {
  const e = window.__ph3d.realm.e2e;
  const g = e.grid;
  const cells = [];
  for (let z = g.z0; z < g.z0 + g.size; z++) for (let x = g.x0; x < g.x0 + g.size; x++) for (let y = 1; y < 20; y++) if (e.kindAt(x, y, z) === 'water') cells.push({ x, y, z });
  return cells;
});
check('pond found', pond.length > 0, `${pond.length}`);
await page.evaluate(() => window.__ph3d.realm.zoom(0.6));
await page.waitForTimeout(600);
let fishing = false;
// Walk a few steps toward the pond first (screen-left), so a water column is on screen.
await page.keyboard.down('a');
await page.waitForTimeout(900);
await page.keyboard.up('a');
await page.waitForTimeout(400);
for (const c of pond) {
  const p = await page.evaluate((c) => window.__ph3d.realm.e2e.screenOf(c.x, c.y, c.z, [0, 1, 0]), c);
  console.log('water screen', JSON.stringify(p), 'feet', JSON.stringify(await page.evaluate(() => window.__ph3d.realm.e2e.cell)));
  if (p.x < 30 || p.y < 90 || p.x > 330 || p.y > 640) continue;
  const hit = await page.evaluate((p) => window.__ph3d.realm.e2e.pick(p.x, p.y), p);
  console.log('tap water', JSON.stringify(c), 'pick', JSON.stringify(hit));
  await tapAt(p);
  await page.waitForTimeout(400);
  fishing = await page.evaluate(() => window.__ph3d.lake.pond.fishing);
  if (fishing) break;
}
check('a tap on the water casts (pond.fishing)', fishing);
await page.waitForTimeout(6000);
await page.screenshot({ path: `${out}/integ-pond.png` });
const still = await page.evaluate(() => ({ fishing: window.__ph3d.lake.pond.fishing, cell: window.__ph3d.realm.e2e.cell }));
console.log('after 6 s', JSON.stringify(still));
check('never in the water', !pond.some((c) => c.x === still.cell.x && c.z === still.cell.z), JSON.stringify(still.cell));
// The stick / keys bring the line in.
await page.keyboard.down('w');
await page.waitForTimeout(300);
await page.keyboard.up('w');
check('walking away stops the line', (await page.evaluate(() => window.__ph3d.lake.pond.fishing)) === false);
// The shaft house crypt door.
const plan = await page.evaluate(() => window.__shaft?.plan ?? null);
check('shaft house built', !!plan);
if (plan) {
  const F = { south: [0, 1], east: [1, 0], west: [-1, 0], north: [0, -1] };
  const outside = (d, f, k) => ({ x: d.x + F[f][0] * k, y: d.y, z: d.z + F[f][1] * k });
  const walkTo = async (c, wait = 5000) => {
    const p = await page.evaluate((c) => window.__ph3d.realm.e2e.screenOf(c.x, c.y - 1, c.z, [0, 1, 0]), c);
    await tapAt(p);
    await page.waitForTimeout(wait);
    console.log('walk', JSON.stringify(c), 'tap', JSON.stringify(p), 'now', JSON.stringify(await page.evaluate(() => window.__ph3d.realm.e2e.cell)));
  };
  // From the pond the hut is far: two hops (the tap must land on screen).
  await walkTo(outside(plan.cryptDoor, plan.cryptFace, 2), 9000);
  await walkTo(outside(plan.cryptDoor, plan.cryptFace, 2), 4000);
  await walkTo(plan.cryptDoor, 3000);
  check('crypt door asks', (await page.locator('text=The crypt').count()) > 0);
  await page.screenshot({ path: `${out}/integ-crypt-ask.png` });
  await click('button:has-text("Cancel")');
  check('cancel keeps the land', await page.evaluate(() => window.__ph3d.realm.active));
}
check('0 console errors', errors.length === 0, errors.join(' | ').slice(0, 400));
await browser.close();
process.exit(failed ? 1 : 0);
