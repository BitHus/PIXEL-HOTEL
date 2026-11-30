// Slice 6 + Room panel look (ui worker, temporary): menu with the Room tile, Room panel (tavern, farm), Paint soil, mine + crypt run HUD.
import { chromium } from 'playwright';
const port = process.argv[2] ?? '5231';
const out = process.argv[3] ?? 'test-results/ui3d';
const url = `http://localhost:${port}/three.html?notitle&e2e`;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [name, w, h] of [['phone', 360, 780], ['desk', 1280, 800]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: name === 'phone', deviceScaleFactor: 1 });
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
  await page.waitForTimeout(4000);
  const S = (n) => page.screenshot({ path: `${out}/s6-${name}-${n}.png` });
  {
    const at = await page.evaluate(() => {
      const g = window.__ph3d;
      const it = g.view.items.find((i) => i.typeId === 'stove');
      const v = it && g.view.topOf(it.uid);
      return v ? g.rig.toScreen(v.clone().setY(0)) : null;
    });
    if (at) {
      if (name === 'phone') await page.touchscreen.tap(at.x, at.y + 22);
      else await page.mouse.click(at.x, at.y + 18);
      await page.waitForTimeout(3500);
      const open = await page.evaluate(() => [...document.querySelectorAll('.panel-frame')].filter((p) => p.offsetParent !== null).map((p) => p.querySelector('.panel-title')?.textContent ?? p.className).join(','));
      console.log(name, 'stove near-miss at', JSON.stringify(at), 'open panel:', open);
      await S('00b-stove-nearmiss');
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
    }
  }
  if (name === 'desk') {
    const g0 = await page.evaluate(() => window.__ph3d.rig.ground());
    await page.mouse.move(600, 400);
    await page.mouse.down({ button: 'right' });
    await page.mouse.move(700, 400, { steps: 8 });
    await page.mouse.move(820, 400, { steps: 8 });
    await page.mouse.up({ button: 'right' });
    await page.waitForTimeout(1500);
    const g1 = await page.evaluate(() => window.__ph3d.rig.ground());
    await S('00-turned');
    await page.keyboard.press('c');
    await page.waitForTimeout(1200);
    const g2 = await page.evaluate(() => window.__ph3d.rig.ground());
    console.log('turn', JSON.stringify(g0), JSON.stringify(g1), JSON.stringify(g2), 'walking', await page.evaluate(() => window.__ph3d.me.c.walking));
  }
  await click('#ui button[aria-label^="Menu"]');
  await S('01-menu');
  await click('#ui button[aria-label^="Room"]');
  await page.waitForTimeout(500);
  await S('02-room-tavern');
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__ph3d.places.openKind('farm'));
  await page.waitForTimeout(2500);
  await click('#ui button[aria-label^="Menu"]');
  await click('#ui button[aria-label^="Room"]');
  await page.waitForTimeout(500);
  await S('03-room-farm');
  await click('#ui button:has-text("Paint soil"), #ui button:has-text("Paint")');
  await page.waitForTimeout(800);
  await S('04-paint-on');
  // Drag a rectangle in the middle of the screen.
  const cx = w / 2, cy = h / 2;
  await page.mouse.move(cx - 40, cy - 20);
  await page.mouse.down();
  await page.mouse.move(cx + 10, cy + 10, { steps: 6 });
  await page.mouse.move(cx + 40, cy + 30, { steps: 6 });
  await page.waitForTimeout(200);
  await S('05-paint-drag');
  await page.mouse.up();
  await page.waitForTimeout(900);
  await S('06-paint-done');
  const painted = await page.evaluate(() => Object.keys(window.__ph3d.view.room.floorCells ?? {}).length);
  console.log(name, 'floorCells keys', painted, 'paint active', await page.evaluate(() => window.__ph3d.paint.active));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  // The mine (debug: level up first if needed).
  await page.evaluate(async () => {
    const g = window.__ph3d;
    await g.places.openKind('shop');
  });
  await page.waitForTimeout(2000);
  console.log(name, 'mine start', await page.evaluate(async () => { const g = window.__ph3d; g.api.state.player.level = 5; const r = await g.api.mineStart(); if (r) await g.mine.enter(r, false); return !!r; }));
  await page.waitForTimeout(3500);
  await S('07-mine');
  console.log(name, 'mine active', await page.evaluate(() => window.__ph3d.mine.active));
  const vis = await page.evaluate(() =>
    [...document.querySelectorAll('.run-bar .run-gold, .run3d-corner button')].filter((b) => b.offsetParent !== null).map((b) => `${b.className}|${b.getAttribute('aria-label') ?? b.textContent} ${Math.round(b.getBoundingClientRect().width)}x${Math.round(b.getBoundingClientRect().height)}`),
  );
  console.log(name, 'run hud', vis.join(' ; '));
  console.log(name, 'errors:', errors.length, errors.slice(0, 5).join(' | '));
  await ctx.close();
}
await browser.close();
