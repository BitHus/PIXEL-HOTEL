// L2e TOWN PARK slice 1: before / after shots of the lakeside (old lake ?park=0, the park ?park=1) at 412x915 day + night, draw calls and
// triangles per shot, and the WALK: square -> town map west road -> park -> south gate -> square. Real flow through the game's own hooks.
// node e2e/tools/park-s1.mjs <port>   (dev server: npx vite --port <port> --strictPort in client/). Writes docs/art-sheets/park-s1/.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5346';
const out = 'docs/art-sheets/park-s1';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const stats = {};
const errors = [];
const log = (...a) => console.log(...a);

async function measure(page) {
  return page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => {
    const ph = window.__ph3d;
    const r = ph.stage.renderer;
    r.render(ph.stage.scene, ph.rig.camera);
    ok({ calls: r.info.render.calls, tris: r.info.render.triangles });
  })));
}

async function start(query) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 200)));
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript(() => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    let a = 11;
    Math.random = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  });
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0&${query}`);
  await page.waitForTimeout(4000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.click().catch(() => {});
    await page.waitForTimeout(900);
  }
  await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
  await page.waitForTimeout(3000);
  return { ctx, page };
}

async function shots(page, tag, hideUi = true) {
  if (hideUi) await page.addStyleTag({ content: '#ui > *:not(canvas){visibility:hidden !important}' });
  for (const night of [false, true]) {
    await page.evaluate((n) => window.__ph3d.stage.setNight(n), night);
    await page.waitForTimeout(1800);
    const k = `${tag}-${night ? 'night' : 'day'}`;
    stats[k] = await measure(page);
    await page.screenshot({ path: `${out}/${k}.png` });
    log(k, JSON.stringify(stats[k]));
  }
  await page.evaluate(() => window.__ph3d.stage.setNight(false));
}

// BEFORE: the old lake (park off).
{
  const { ctx, page } = await start('park=0');
  await page.evaluate(() => window.__ph3d.places.openKind('lakeside'));
  await page.waitForTimeout(5000);
  await shots(page, 'before-lake');
  await ctx.close();
}

// AFTER: the walk square -> park -> square, then the park shots.
{
  const { ctx, page } = await start('park=1');
  await page.evaluate(() => window.__ph3d.places.square().enter());
  await page.waitForFunction(() => window.__ph3d.places.square().inSquare, null, { timeout: 20000 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.__ph3d.places.square().openTownMap());
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/after-townmap.png` });
  const btn = page.locator('[data-exit="west"]');
  log('west exit disabled:', await btn.isDisabled());
  await btn.click();
  const t0 = Date.now();
  await page.waitForFunction(() => window.__ph3d.view.room.kind === 'lakeside' && !window.__ph3d.places.square().inSquare, null, { timeout: 60000 });
  log('walked into the park in', Date.now() - t0, 'ms');
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `${out}/after-park-arrive-ui.png` });
  // Back through the south gate (a real walk onto the gate cells).
  const back = await page.evaluate(async () => {
    const ph = window.__ph3d;
    const room = ph.view.room;
    const gx = room.w / 2;
    const gy = room.h - 16;
    const path = await ph.api.walk({ x: gx, y: gy });
    if (!path) return 'no path';
    ph.me.follow(path, null, true);
    return path.length;
  });
  log('walk to gate', back);
  await page.waitForFunction(() => window.__ph3d.places.square().inSquare, null, { timeout: 30000 });
  await page.waitForTimeout(3000);
  log('back on the square at', JSON.stringify(await page.evaluate(() => window.__ph3d.me.pos)));
  await page.evaluate(() => window.__ph3d.stage.setNight(false));
  await page.waitForTimeout(4000);
  await page.screenshot({ path: `${out}/after-square-west-road.png` });
  // Into the park again by the Travel route (openKind), the shots.
  await page.evaluate(() => window.__ph3d.places.enterPark());
  await page.waitForFunction(() => window.__ph3d.view.room.kind === 'lakeside' && !window.__ph3d.places.square().inSquare, null, { timeout: 30000 });
  await page.waitForTimeout(5000);
  await shots(page, 'after-park');
  // A wider view of the whole park.
  await page.evaluate(() => window.__ph3d.rig?.zoomBy?.(0.7));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/after-park-wide.png` });
  stats['after-park-wide'] = await measure(page);
  await page.evaluate(() => window.__ph3d.stage.setNight(true));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/after-park-wide-night.png` });
  await ctx.close();
}

writeFileSync(`${out}/stats.json`, JSON.stringify({ stats, errors }, null, 2));
log('errors', errors.length, errors.slice(0, 8));
await browser.close();
