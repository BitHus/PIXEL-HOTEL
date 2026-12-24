// DEV: the park (pond and wood in one) played at 360 x 780 with real touches: a bench, the pond, a log by the fire, a berry bush, a rock, the
// river, a tree, out by the town gate, in by the map, out by the land road. PORT=5893 OUT=<dir> node e2e/tools/park-play-24dec.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const PORT = process.env.PORT ?? '5893';
const OUT = process.env.OUT ?? 'test-results/park-play';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  const page = await (await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1.5 })).newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  page.on('console', (m) => m.type() === 'error' && console.log('console', m.text().slice(0, 300)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://127.0.0.1:${PORT}/three.html?notitle&e2e&stage=0&hour=${process.env.HOUR ?? 12}`);
  const start = page.locator('button:has-text("Open my tavern")').first();
  await start.waitFor({ timeout: 90000 });
  await page.locator('input[type="text"], input:not([type])').first().fill('Tess');
  await start.dispatchEvent('click');
  await page.waitForFunction(() => window.__ph3d?.places, null, { timeout: 90000 });
  await page.waitForTimeout(4000);
  const park = async () => {
    const menu = page.locator('button[aria-label*="Worlds"], button[title*="Worlds"], button:has-text("Worlds")').first();
    if (!(await menu.isVisible().catch(() => false))) await page.locator('button[aria-label*="Menu"], button:has-text("Menu")').first().dispatchEvent('click');
    await page.waitForTimeout(600);
    await menu.dispatchEvent('click');
    await page.waitForTimeout(1200);
    const world = page.getByText('World', { exact: true }).first(); // on the square the map opens on the town
    if (await world.isVisible().catch(() => false)) await world.dispatchEvent('click');
    await page.waitForTimeout(800);
    await page.locator('.tm-row[data-pin="lakeside"]').first().dispatchEvent('click');
    await page.waitForTimeout(5000);
  };
  const say = async (n) => {
    await page.screenshot({ path: `${OUT}/${n}.png` });
    console.log(n, JSON.stringify(await page.evaluate(() => {
      const p = window.__ph3d;
      const info = p.stage.renderer?.info?.render;
      return { room: p.view.room.id, kind: p.view.room.kind, square: p.places.square()?.inSquare, realm: p.realm.active, seated: p.me.c.seated, fishing: p.lake.fishing, line: p.lake.fishDebug()?.phase, toast: document.querySelector('.toast:not([hidden])')?.textContent, pos: p.me.pos, materials: p.api.state.players?.[0]?.materials ?? p.api.state.player?.materials, used: Object.keys(p.api.state.woods?.nodes ?? {}), calls: info?.calls, tris: info?.triangles, toasts: [...document.querySelectorAll('.toast')].map((e) => e.textContent) };
    })));
  };
  const walk = async (x, y, ms = 9000) => {
    await page.evaluate(async ([a, b]) => {
      const p = window.__ph3d;
      const path = await p.api.walk({ x: a * 32, y: b * 32 });
      if (path) p.me.follow(path, null, false);
    }, [x, y]);
    await page.waitForTimeout(ms);
  };
  const cdp = await page.context().newCDPSession(page);
  const press = async (x, z, h, ms, shotAt) => {
    const q = await page.evaluate(([a, b, c]) => { const v = window.__ph3d.rig.toScreen(window.__ph3d.me.c.root.position.clone().set(a, c, b)); return { x: v.x, y: v.y }; }, [x, z, h]);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [q] });
    if (shotAt) await page.waitForTimeout(shotAt[0]), await page.screenshot({ path: `${OUT}/${shotAt[1]}.png` });
    await page.waitForTimeout(ms - (shotAt?.[0] ?? 0));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(1200);
  };
  const tap = async (x, z, h = 0.05, ms = 2500) => { await press(x, z, h, 60); await page.waitForTimeout(ms); };
  const out = async (re) => {
    const b = page.getByText(re).last();
    if (await b.isVisible().catch(() => false)) await b.tap();
    else console.log('no button', String(re));
    await page.waitForTimeout(6000);
  };
  // In by the square's west road.
  await page.evaluate(() => window.__ph3d.places.enterPark());
  await page.waitForTimeout(5000);
  await page.evaluate(async () => { for (const t of ['basic_axe', 'basic_pickaxe', 'basic_rod']) await window.__ph3d.api.forge(t); });
  await say('0-in');
  await walk(28.5, 13.4, 5000);
  await tap(27.8, 16.5, 0.4, 5000);
  await say('1-bench');
  await walk(15.5, 9.5, 9000);
  await tap(12.5, 6.5, -0.1, 4000);
  await say('2-pond-fishing');
  await walk(12.5, 23, 9000);
  await tap(10.5, 23.6, 0.3, 5000);
  await say('3-log-by-the-fire');
  await walk(26.5, 23, 9000);
  await press(27.5, 23.5, 0.2, 900);
  await say('4-picked');
  await walk(37.4, 23, 9000);
  await press(36.5, 25.5, 0.3, 200);
  await page.waitForTimeout(3000);
  await press(36.5, 25.5, 0.3, 8000, [1200, '5-mining']);
  await say('5-mined');
  await walk(11, 38, 16000);
  await tap(9.5, 33.5, -0.2, 4000);
  await say('6-river-fishing');
  await walk(27, 46.6, 12000);
  await press(28.5, 46.5, 0.5, 9000, [1500, '7-chopping']);
  await say('7-chopped');
  await walk(37.4, 7.5, 18000);
  await say('8-town-gate');
  await out(/back to the square/i);
  await say('9-square');
  await park();
  await say('10-park-by-the-map');
  await walk(49.4, 42.5, 18000);
  await say('11-land-road');
  await out(/your land/i);
  await say('12-land');
  await park();
  await say('13-park-from-the-land');
} finally { await browser.close(); }
