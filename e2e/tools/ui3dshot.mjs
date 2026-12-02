// 3D HUD look (ui worker, PLAN-3D-UI): fresh save through the 3D character maker, shots at 360x780 and 1280x800.
// Usage: node e2e/tools/ui3dshot.mjs <port> <outdir> [tag]   (dev server: npm run dev -w client -- --port <port>)
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5199';
const out = process.argv[3] ?? 'test-results/ui3d';
const tag = process.argv[4] ?? 'a';
const url = `http://localhost:${port}/three.html?notitle&e2e`;

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [name, w, h] of [['phone', 360, 780], ['desk', 1280, 800]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: name === 'phone', deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {}); // no Vite HMR reloads while others edit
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
  await page.waitForTimeout(4000);
  const S = (n) => page.screenshot({ path: `${out}/${tag}-${name}-${n}.png` });
  await S('01-tavern');
  await click('#ui .first-ten');
  await S('01b-guide-open');
  await click('#ui .first-ten');
  // The menu (new) or More (old).
  const menu = page.locator('#ui button[aria-label^="Menu"], #ui button[aria-label^="More"]').first();
  if (await menu.count()) {
    await menu.dispatchEvent('click');
    await page.waitForTimeout(500);
    await S('02-menu');
    const settings = page.locator('#ui button[aria-label^="Settings"]').first();
    if (await settings.count()) {
      await settings.dispatchEvent('click');
      await page.waitForTimeout(400);
      await S('03-settings');
    }
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  }
  await click('#ui button[aria-label^="Catalog"]');
  await S('04-catalog');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await click('#ui button[aria-label^="Build"]');
  await S('05-build');
  // Tap a table in build mode: the docked item menu.
  const at = await page.evaluate(() => {
    const g = window.__ph3d;
    const it = g.view.items.find((i) => i.typeId.includes('table')) ?? g.view.items[0];
    const v = it && g.view.topOf(it.uid);
    return v ? g.rig.toScreen(v) : null;
  });
  if (at) {
    if (name === 'phone') await page.touchscreen.tap(at.x, at.y + 6);
    else await page.mouse.click(at.x, at.y + 6);
    await page.waitForTimeout(600);
    await S('06-itemmenu');
  }
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await click('#ui button[aria-label^="Build"]');
  const rects = await page.evaluate(() =>
    [...document.querySelectorAll('#ui button')]
      .filter((b) => b.offsetParent !== null)
      .map((b) => {
        const r = b.getBoundingClientRect();
        return `${(b.getAttribute('aria-label') ?? b.textContent ?? '').slice(0, 24)} ${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)}`;
      }),
  );
  console.log(name, 'buttons:\n ' + rects.join('\n '));
  // The crypt run HUD.
  await page.evaluate(() => { void window.__ph3d.crypt.askEnter(); });
  await page.waitForTimeout(800);
  await click('.confirm-yes');
  await page.waitForTimeout(3500);
  await S('07-crypt');
  const runBtns = await page.evaluate(() =>
    [...document.querySelectorAll('.run3d-corner button')]
      .filter((b) => b.offsetParent !== null)
      .map((b) => `${b.getAttribute('aria-label')} ${Math.round(b.getBoundingClientRect().x)},${Math.round(b.getBoundingClientRect().y)}`),
  );
  console.log(name, 'run corner:', runBtns.join(' | '));
  console.log(name, 'errors:', errors.length, errors.slice(0, 5).join(' | '));
  await ctx.close();
}
await browser.close();
