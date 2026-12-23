// DEV: the woodland played at 360 x 780 with real touches: hold a tree until it falls, break a rock, pick a patch, the birds, out to the
// castle square, in again and out to your land. Prints the bag changes and draw calls. PORT=5893 OUT=<dir> node e2e/tools/woods-play-22dec.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const PORT = process.env.PORT ?? '5893';
const OUT = process.env.OUT ?? 'test-results/woods-play';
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
  const woods = async () => {
    const menu = page.locator('button[aria-label*="Worlds"], button[title*="Worlds"], button:has-text("Worlds")').first();
    if (!(await menu.isVisible().catch(() => false))) await page.locator('button[aria-label*="Menu"], button:has-text("Menu")').first().dispatchEvent('click');
    await page.waitForTimeout(600);
    await menu.dispatchEvent('click');
    await page.waitForTimeout(1200);
    await page.locator('.tm-row[data-pin="woods"]').first().dispatchEvent('click');
    await page.waitForTimeout(5000);
  };
  const say = async (n) => {
    await page.screenshot({ path: `${OUT}/${n}.png` });
    console.log(n, JSON.stringify(await page.evaluate(() => {
      const p = window.__ph3d;
      const info = p.stage.renderer?.info?.render;
      return { room: p.view.room.id, inWoods: p.places.woods()?.inWoods, pos: p.me.pos, materials: p.api.state.players?.[0]?.materials ?? p.api.state.player?.materials, used: Object.keys(p.api.state.woods?.nodes ?? {}), calls: info?.calls, tris: info?.triangles, toasts: [...document.querySelectorAll('.toast')].map((e) => e.textContent) };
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
  await woods();
  await page.evaluate(async () => { for (const t of ['basic_axe', 'basic_pickaxe', 'basic_rod']) await window.__ph3d.api.forge(t); });
  await say('0-in');
  await walk(27, 34.6, 4000);
  await press(28.5, 34.5, 0.5, 9000, [1500, '1-chopping']);
  await say('2-chopped');
  await walk(37.4, 11, 14000);
  await press(36.5, 13.5, 0.3, 200);
  await page.waitForTimeout(3000);
  await press(36.5, 13.5, 0.3, 8000, [1200, '3-mining']);
  await say('4-mined');
  await walk(26.5, 11, 9000);
  await press(27.5, 11.5, 0.2, 900);
  await say('5-picked');
  await walk(11, 26, 14000);
  await say('6-jetty');
  await walk(24.5, 41.4, 12000);
  await say('7-town-road');
  const out = async (re) => {
    const b = page.getByText(re).last();
    if (await b.isVisible().catch(() => false)) await b.tap();
    else console.log('no button', String(re));
    await page.waitForTimeout(6000);
  };
  await out(/castle square/i);
  await say('8-square');
  await woods();
  await say('9-woods-again');
  await walk(49.4, 30.5, 15000);
  await say('10-land-road');
  await out(/your land/i);
  await say('11-land');
} finally { await browser.close(); }
