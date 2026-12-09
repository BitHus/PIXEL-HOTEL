// SQ10 THE CASTLE GREAT HALL (docs/PLAN-SQUARE-POLISH.md SQ10): end to end by REAL TOUCH taps at phone sizes. From the square's arrival
// it walks up Castle walk to the castle gate (taps on the farthest point of the way that is on screen), steps through, measures the hall
// (renderer.info, UI hidden), then taps the steward (Quests), the board (notice board), the errand post, the herald, a bench (sit) and
// walks out by the door back onto the square. Also a staged new save: the portcullis is down and the gate says so.
// node e2e/tools/great-hall.mjs <port> [tag]   (dev server: npx vite --port <port> --strictPort in client/). Writes docs/art-sheets/great-hall/.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5373';
const tag = process.argv[3] ?? 'after';
const out = 'docs/art-sheets/great-hall';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const stats = {};
const errors = [];
const results = {};
const log = (...a) => console.log(...a);

async function measure(page) {
  return page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => {
    const ph = window.__ph3d;
    const r = ph.stage.renderer;
    r.info.autoReset = false;
    r.info.reset();
    r.render(ph.stage.scene, ph.rig.camera);
    const main = { calls: r.info.render.calls, tris: r.info.render.triangles };
    r.info.autoReset = true;
    ok(main);
  })));
}

async function start(query, w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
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
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&${query}`);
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
  await page.evaluate(() => window.__ph3d.places.square().enter());
  await page.waitForFunction(() => window.__ph3d.places.square().inSquare, null, { timeout: 20000 });
  await page.waitForTimeout(3500);
  return { ctx, page };
}

/** Screen point of a room point (px) at height y (units), or null when off screen / under the HUD bands. */
async function screenOf(page, p, y = 0) {
  return page.evaluate(({ p, y }) => {
    const ph = window.__ph3d;
    const v = new (ph.rig.camera.position.constructor)(p.x / 32, y, p.y / 32).project(ph.rig.camera);
    const sx = ((v.x + 1) / 2) * innerWidth;
    const sy = ((1 - v.y) / 2) * innerHeight;
    if (v.z > 1 || sx < 20 || sx > innerWidth - 20 || sy < 110 || sy > innerHeight - 130) return null;
    return { x: sx, y: sy };
  }, { p, y });
}

const me = (page) => page.evaluate(() => ({ ...window.__ph3d.me.pos }));
/** The title of the side panel on screen now, or null. */
const panelOpen = (page) => page.evaluate(() => [...document.querySelectorAll('.panel')].find((e) => !e.hidden && e.getClientRects().length > 0 && !e.classList.contains('panel-leaving'))?.querySelector('.panel-title')?.textContent ?? null);

/** Walks by real taps toward a room point: taps the farthest on-screen point of the straight line, until near it or `done`. */
async function tapWalk(page, to, done, tries = 12) {
  for (let i = 0; i < tries; i++) {
    if (await done()) return true;
    const from = await me(page);
    let pt = null;
    for (let k = 1; k >= 0.1 && !pt; k -= 0.1) pt = await screenOf(page, { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k });
    if (!pt) return false;
    await page.touchscreen.tap(pt.x, pt.y);
    await page.waitForTimeout(2600);
  }
  return done();
}

async function tapAt(page, p, y, wait = 4200) {
  const pt = await screenOf(page, p, y);
  if (!pt) return false;
  await page.touchscreen.tap(pt.x, pt.y);
  await page.waitForTimeout(wait);
  return true;
}

for (const [w, h] of [[412, 915], [360, 780]]) {
  const key = `${w}`;
  const { ctx, page } = await start('stage=0', w, h);
  const gateMid = { x: 24 * 32, y: 16 };
  // Walk up Castle walk by real taps until the hall opens.
  const inHall = () => page.evaluate(() => window.__ph3d.places.castle()?.inHall ?? false);
  results[`${key}-walkedIn`] = await tapWalk(page, gateMid, inHall, 14);
  await page.waitForTimeout(2500);
  log(key, 'walked in', results[`${key}-walkedIn`]);
  if (!results[`${key}-walkedIn`]) {
    await page.screenshot({ path: `${out}/${tag}-stuck-${key}.png` });
    await ctx.close();
    continue;
  }
  await page.screenshot({ path: `${out}/${tag}-arrival-${key}.png` });
  await page.addStyleTag({ content: '#ui > *:not(canvas){visibility:hidden !important}' });
  await page.waitForTimeout(600);
  stats[`${key}-arrival`] = await measure(page);
  await page.screenshot({ path: `${out}/${tag}-arrival-clean-${key}.png` });
  // Whole hall view (zoomed out).
  await page.evaluate(() => window.__ph3d.rig.zoomBy(0.6));
  await page.waitForTimeout(1200);
  stats[`${key}-wide`] = await measure(page);
  await page.screenshot({ path: `${out}/${tag}-wide-${key}.png` });
  await page.evaluate(() => window.__ph3d.rig.zoomBy(1 / 0.6));
  await page.addStyleTag({ content: '#ui > *:not(canvas){visibility:visible !important}' });
  await page.waitForTimeout(800);
  log(key, 'stats', JSON.stringify(stats));

  // The steward: tap her (figure at col 0.5, row 4), she walks you to her desk and Quests opens.
  const cell = (c, r) => ({ x: c * 32 + 16, y: r * 32 + 16 });
  for (const [name, at, y, panel, front] of [
    ['steward', cell(0.5, 4), 1.0, /quest/i, cell(1, 6)],
    ['board', { x: 14 * 32 + 8, y: 20 }, 1.1, /notice|board|today/i, cell(14, 1)],
    ['errand', cell(16, 0), 1.0, /errand/i, cell(16, 1)],
    ['herald', cell(16.5, 4), 1.0, null, cell(16, 6)],
  ]) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    // Come closer first when the thing is off screen.
    // Walk to the thing's front by floor taps first (the camera follows), then tap the thing itself.
    await tapWalk(page, front, async () => { const m = await me(page); return Math.hypot(m.x - front.x, m.y - front.y) < 40; }, 8);
    const tapped = await tapAt(page, at, y, 5200);
    const open = await panelOpen(page);
    results[`${key}-${name}`] = { tapped, panel: open, ok: panel ? panel.test(open ?? '') : tapped };
    await page.screenshot({ path: `${out}/${tag}-${name}-${key}.png` });
    log(key, name, JSON.stringify(results[`${key}-${name}`]));
  }
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  // A bench at the long tables: tap it, the avatar sits.
  // The first bench seat that is on screen (cells of the benches' seat rows).
  let bench = null;
  for (const [c, r] of [[11, 7], [7, 7], [11, 5], [5, 5], [13, 9], [5, 9], [11, 3], [5, 3]]) if (!bench && (await screenOf(page, { x: c * 32, y: r * 32 + 16 }, 0.4))) bench = { x: c * 32, y: r * 32 + 16 };
  if (bench) await tapAt(page, bench, 0.4, 5000);
  results[`${key}-sit`] = await page.evaluate(() => window.__ph3d.me.c.seated);
  await page.screenshot({ path: `${out}/${tag}-sit-${key}.png` });
  log(key, 'sit', results[`${key}-sit`]);
  // Out by the door: walk onto the door zone (bottom middle) by taps.
  const door = await page.evaluate(() => window.__ph3d.places.castle().exitMid());
  const onSquare = () => page.evaluate(() => window.__ph3d.places.square().inSquare);
  results[`${key}-walkedOut`] = await tapWalk(page, door, onSquare, 8);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}/${tag}-back-on-square-${key}.png` });
  log(key, 'walked out', results[`${key}-walkedOut`]);
  await ctx.close();
}

// A brand-new staged save: the portcullis is down, the gate says so, the hall stays shut.
{
  const { ctx, page } = await start('stage=1', 412, 915);
  await page.evaluate(() => window.__ph3d.places.square().enter());
  await page.waitForTimeout(3000);
  const inHall = () => page.evaluate(() => window.__ph3d.places.castle()?.inHall ?? false);
  await tapWalk(page, { x: 24 * 32, y: 16 }, async () => (await me(page)).y < 40, 14);
  await page.waitForTimeout(2000);
  results['staged-inHall'] = await inHall();
  await page.screenshot({ path: `${out}/${tag}-staged-gate-412.png` });
  log('staged in hall', results['staged-inHall']);
  await ctx.close();
}

writeFileSync(`${out}/${tag}-report.json`, JSON.stringify({ stats, results, errors }, null, 2));
log('errors', errors.length, errors.slice(0, 5));
await browser.close();
