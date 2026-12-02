// W7 SHAFT HOUSE (coder, 2 Dec): ?world=one, tavern back door -> realm; the hut stands on the shaft plot; draw-call delta; walk into the mine
// door at level 1 = the lock text; walk into the crypt door = the crypt question, Cancel keeps you on the land, Enter starts the crypt.
// Usage: node e2e/tools/w7shaft.mjs <port> <outdir> <w> <h>   (dev server: npx vite --port <port> in client/)
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5214';
const out = process.argv[3] ?? '.';
const W = Number(process.argv[4] ?? 360);
const H = Number(process.argv[5] ?? 780);
const tag = `${W}x${H}`;
const url = `http://localhost:${port}/three.html?notitle&e2e&world=one`;
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
let failed = 0;
const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'OK  ' : 'FAIL'} [${tag}] ${name}${extra ? `: ${extra}` : ''}`);
  if (!ok) failed++;
};
const touch = W < 700;
const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: touch, deviceScaleFactor: 1 });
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
// Close a welcome / guide card if one is up.
await click('button:has-text("Thanks")');

await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
await page.waitForTimeout(2500);
check('realm active', await page.evaluate(() => window.__ph3d.realm.active));
const plan = await page.evaluate(() => window.__shaft?.plan ?? null);
check('shaft house built', !!plan, JSON.stringify(plan && { face: plan.mineFace, crypt: plan.cryptFace, mine: plan.mineDoor, cryptDoor: plan.cryptDoor }));
const calls = async (vis) => {
  await page.evaluate((v) => {
    window.__shaft.mesh.visible = v;
  }, vis);
  await page.waitForTimeout(400);
  return page.evaluate(() => window.__ph3d.realm.stats().calls);
};
const on = await calls(true);
const off = await calls(false);
await calls(true);
check('draw-call delta', on - off <= 4, `${off} -> ${on} (+${on - off})`);
await page.evaluate(() => window.__ph3d.realm.zoom(0.6));
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/w7-${tag}-spawn.png` });

// Walk: a tap on the standable block of a cell (the realm's tap walk), then wait.
const walkTo = async (c, wait = 5000) => {
  const p = await page.evaluate((c) => window.__ph3d.realm.e2e.screenOf(c.x, c.y - 1, c.z, [0, 1, 0]), c);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.waitForTimeout(60);
  await page.mouse.up();
  await page.waitForTimeout(wait);
};
const F = { south: [0, 1], east: [1, 0], west: [-1, 0], north: [0, -1] };
const outside = (d, f, k) => ({ x: d.x + F[f][0] * k, y: d.y, z: d.z + F[f][1] * k });
// In front of the mine door (2 cells out), screenshot, then into the door: level 1 = the lock text.
await walkTo(outside(plan.mineDoor, plan.mineFace, 2));
await page.screenshot({ path: `${out}/w7-${tag}-mine-front.png` });
await walkTo(plan.mineDoor, 2500);
const toastText = await page.evaluate(() => [...document.querySelectorAll('.toast')].map((t) => t.textContent).join(' | '));
check('mine door at level 1 = lock text', /Opens at level 3/.test(toastText), toastText);
check('still in the realm', await page.evaluate(() => window.__ph3d.realm.active));
// The crypt door: out in front, then in: the crypt question.
await walkTo(outside(plan.cryptDoor, plan.cryptFace, 2));
await page.screenshot({ path: `${out}/w7-${tag}-crypt-front.png` });
await walkTo(plan.cryptDoor, 2500);
const asked = await page.locator('text=The crypt').count();
check('crypt door asks', asked > 0);
await page.screenshot({ path: `${out}/w7-${tag}-crypt-ask.png` });
await click('button:has-text("Cancel")');
check('cancel keeps the land', await page.evaluate(() => window.__ph3d.realm.active && !window.__ph3d.crypt.active));
// Out and in again, then Enter.
await walkTo(outside(plan.cryptDoor, plan.cryptFace, 2), 3000);
await walkTo(plan.cryptDoor, 2500);
await click('button:has-text("Enter")');
await page.waitForTimeout(3000);
check('enter -> crypt run, realm left', await page.evaluate(() => window.__ph3d.crypt.active && !window.__ph3d.realm.active));
await page.screenshot({ path: `${out}/w7-${tag}-crypt-in.png` });
check('0 console errors', errors.length === 0, errors.join(' | ').slice(0, 400));
await browser.close();
process.exit(failed ? 1 : 0);
