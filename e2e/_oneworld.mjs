// ONE WORLD trial (3D coder, 2 Dec): ?world=one, tavern back door -> realm -> the door there -> tavern, headless at 360 x 780.
// Usage: PW_CHROME=<chrome> node e2e/_oneworld.mjs <port> <outdir>   (dev server: npx vite --port <port> in client/)
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5214';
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

check('in the tavern', await page.evaluate(() => window.__ph3d.view.room.kind === 'shop'));
await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
await page.waitForTimeout(2500);
check('back door -> realm active', await page.evaluate(() => window.__ph3d.realm.active));
const portal = await page.evaluate(() => window.__ph3d.realm.e2e.portal);
check('portal door stands in the realm', !!portal, JSON.stringify(portal));
await page.screenshot({ path: `${out}/oneworld-realm.png` });
// Walk to the door: a tap on the standable block under it.
const p = await page.evaluate((c) => window.__ph3d.realm.e2e.screenOf(c.x, c.y - 1, c.z, [0, 1, 0]), portal);
await page.mouse.move(p.x, p.y);
await page.mouse.down();
await page.waitForTimeout(60);
await page.mouse.up();
await page.waitForTimeout(4500);
check('door back -> tavern', await page.evaluate(() => !window.__ph3d.realm.active && window.__ph3d.view.room.kind === 'shop'));
await page.screenshot({ path: `${out}/oneworld-tavern.png` });
check('0 console errors', errors.length === 0, errors.join(' | ').slice(0, 300));
await browser.close();
process.exit(failed ? 1 : 0);
