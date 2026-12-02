// SH2 SH3 SH10 look: the bag's slot badges, the hotbar row, Sort and the ready dot at four sizes. Usage: node e2e/_sh2sh3shot.mjs <port> <outdir>
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5231';
const out = process.argv[3] ?? '.';
const url = `http://localhost:${port}/three.html?notitle&e2e`;
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [name, w, h] of [['p360', 360, 780], ['p412', 412, 915], ['land', 780, 360], ['desk', 1280, 800]]) {
  const touch = name !== 'desk';
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch });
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
    await page.waitForTimeout(500);
  };
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  await click('button:has-text("Next: your room")');
  await click('button:has-text("Open my tavern")');
  await page.waitForTimeout(3500);
  // Open the bag (first open on this device: nothing is new), then gain things so ribbons show.
  await page.keyboard.press('i');
  await page.waitForTimeout(500);
  await page.keyboard.press('i');
  await page.waitForTimeout(400);
  await page.evaluate(async () => {
    const p = window.__ph3d;
    await p.api.grantGuide(300);
    await p.api.buyCatalog('chair');
    await p.api.buyCatalog('chair');
    await p.inventory.refresh();
  });
  await page.keyboard.press('i');
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/sh-${name}-1-new.png` });
  // Pick the first cell, heart it, assign to a slot.
  await click('.inv3d-grid .inv3d-cell');
  await click('.inv3d-act:has-text("Keep")');
  await page.screenshot({ path: `${out}/sh-${name}-2-heart.png` });
  await click('.inv3d-sort');
  await click('.inv3d-sort');
  await page.screenshot({ path: `${out}/sh-${name}-3-sort.png` });
  console.log(name, 'sort', await page.locator('.inv3d-sort').first().textContent(), 'cells', await page.locator('.inv3d-cell').count(), 'new', await page.locator('.inv3d-new').count(), 'hearts', await page.locator('.inv3d-badge.heart').count(), 'slots', await page.locator('.inv3d-slot').count(), 'dot', await page.evaluate(() => !!document.querySelector('.gm3d-tile > .new-dot:not([hidden])')));
  console.log(name, 'errors', JSON.stringify(errors));
  await ctx.close();
}
await browser.close();
