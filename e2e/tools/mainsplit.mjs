// MAIN SPLIT smoke (coder, 2 Dec): the 3D page after the main.ts split, at phone and desktop size: tavern, the one menu, the bag drawer,
// the realm, the mine entry. Prints console errors and a few states; shots go to <outdir>/<tag>-* (compare before/after, do not commit).
// Usage: PW_CHROME=<chrome> node e2e/tools/mainsplit.mjs <port> <outdir> <tag>   (dev server: npx vite --port <port> in client/)
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5220';
const out = process.argv[3] ?? 'test-results/mainsplit';
const tag = process.argv[4] ?? 'after';
const url = `http://localhost:${port}/three.html?notitle&e2e`;

const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
let total = 0;
for (const [name, w, h] of [['phone', 360, 780], ['desk', 1280, 800]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: name === 'phone', deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(url);
  await page.waitForTimeout(2500);
  const S = (n) => page.screenshot({ path: `${out}/${tag}-${name}-${n}.png` });
  const click = async (sel) => {
    const l = page.locator(sel).first();
    if (await l.count()) await l.dispatchEvent('click');
    await page.waitForTimeout(700);
  };
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  await click('button:has-text("Next: your room")');
  await click('button:has-text("Open my tavern")');
  await page.waitForTimeout(3500);
  await S('0-tavern');
  console.log(name, 'keys', JSON.stringify(await page.evaluate(() => Object.keys(window.__ph3d ?? {}).sort().join(','))));
  // A walk (tap on the floor next to the avatar), so the follow and frame loop run.
  await page.evaluate(async () => {
    const p = window.__ph3d;
    const path = await p.api.walk({ x: p.me.pos.x + 32, y: p.me.pos.y + 32 });
    if (path) p.me.follow(path, null, true);
  });
  await page.waitForTimeout(1500);
  // The one menu.
  await click('#ui .gm3d-btn');
  await S('1-menu');
  console.log(name, 'menu open', await page.evaluate(() => document.querySelector('.gm3d')?.classList.toString()));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  await click('#ui .gm3d-btn');
  // The bag drawer.
  await page.evaluate(() => window.__ph3d.invDrawer.open());
  await page.waitForTimeout(900);
  await S('2-bag');
  console.log(name, 'bag open', await page.evaluate(() => window.__ph3d.invDrawer.isOpen));
  await page.evaluate(() => window.__ph3d.invDrawer.close());
  await page.waitForTimeout(700);
  // The realm (Worlds -> My realm), then back.
  await page.evaluate(() => void window.__ph3d.realm.askEnter());
  await page.waitForTimeout(800);
  await click('.confirm-yes');
  await page.waitForTimeout(2500);
  console.log(name, 'realm active', await page.evaluate(() => window.__ph3d.realm.active));
  await S('3-realm');
  await page.evaluate(() => window.__ph3d.realm.leave());
  await page.waitForTimeout(1500);
  // The mine entry: level 3, ask, confirm.
  await page.evaluate(() => {
    window.__ph3d.api.state.player.level = 3;
    void window.__ph3d.mine.askEnter();
  });
  await page.waitForTimeout(800);
  await S('4-mine-ask');
  await click('.confirm-yes');
  await page.waitForTimeout(3000);
  console.log(name, 'mine active', await page.evaluate(() => window.__ph3d.mine.active));
  await S('5-mine');
  console.log(name, 'console errors:', errors.length, errors.slice(0, 5).join(' | '));
  total += errors.length;
  await ctx.close();
}
console.log('TOTAL console errors:', total);
await browser.close();
