// L2e S3 THE BIG CATCH look check (artist 9 Dec): the park card, the Old One circling the pond, the landing leap, the Reel disc at
// 412x915 and 360x780 (reach + no overlap with the hotbar / bait tray), reduced motion, the square Today board's catch line, and the
// draw calls / triangles of the park with and without the Old One. Flags stay OFF in the code: this page turns it on with ?bigcatch=1.
// The rising / landed views are drawn through the e2e preview (look only: __ph3d.bigCatch.preview(view); nothing is sent).
// node e2e/tools/big-catch.mjs <port> [tag]   (dev server: npx vite --port <port> --strictPort in client/) -> docs/art-sheets/big-catch/
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5368';
const tag = process.argv[3] ?? 'r1';
const out = 'docs/art-sheets/big-catch';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const report = { checks: {}, stats: {}, errors: [] };
const log = (...a) => console.log(...a);
const check = (k, v) => {
  report.checks[k] = v;
  log('CHECK', k, JSON.stringify(v));
};

async function measure(page) {
  return page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => {
    const ph = window.__ph3d;
    const r = ph.stage.renderer;
    r.render(ph.stage.scene, ph.rig.camera);
    ok({ calls: r.info.render.calls, tris: r.info.render.triangles });
  })));
}

async function start(w, h, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, ...(opts.reduced ? { reducedMotion: 'reduce' } : {}) });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => report.errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && report.errors.push(m.text().slice(0, 200)));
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
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0&bigcatch=1${opts.query ? `&${opts.query}` : ''}`);
  await page.waitForTimeout(4000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess').catch(() => {});
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.click().catch(() => {});
    await page.waitForTimeout(900);
  }
  await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
  await page.waitForTimeout(2500);
  return { ctx, page };
}

const toPier = async (page) => {
  await page.evaluate(() => window.__ph3d.api.walk({ x: 10.5 * 32, y: 5.5 * 32 }).then((p) => p && window.__ph3d.me.follow(p, null, false)));
  await page.waitForTimeout(6000);
};

async function toPark(page) {
  await page.evaluate(() => window.__ph3d.places.enterPark());
  await page.waitForFunction(() => window.__ph3d.view.room.kind === 'lakeside' && !window.__ph3d.places.square().inSquare, null, { timeout: 30000 });
  await page.waitForTimeout(5000);
}

const viewOf = (phase, bar = 55) => ({ day: 20431, have: 40, goal: 40, phase, endsAt: phase === 'rising' ? Date.now() + 7 * 60_000 + 12_000 : null, bar, full: 100, myPulls: 7, minPulls: 5, reelers: 4 });
const preview = (page, v) => page.evaluate((v) => window.__ph3d.bigCatch.preview(v), v);
const rect = (page, sel) => page.evaluate((s) => {
  const e = document.querySelector(s);
  if (!e || e.hidden) return null;
  const r = e.getBoundingClientRect();
  if (r.height === 0) return null;
  return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
}, sel);
const overlap = (a, b) => !!a && !!b && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

// ---------- A: 412x915 park: the real (solo) card, then rising / landed through the preview ----------
{
  const { ctx, page } = await start(412, 915);
  await toPark(page);
  check('wired (bigCatch hook, card shown in the park)', await page.evaluate(() => ({ hook: !!window.__ph3d.bigCatch, card: !!document.querySelector('.bc3d-card') })));
  await page.screenshot({ path: `${out}/${tag}-a-filling-412.png` });
  await toPier(page);
  const hide = await page.addStyleTag({ content: '#ui > *:not(canvas){visibility:hidden !important}' });
  report.stats.parkWithout = await measure(page);
  await hide.evaluate((n) => n.remove());
  await preview(page, viewOf('rising', 35));
  await page.waitForTimeout(3500);
  check('Old One shown while rising', await page.evaluate(() => window.__ph3d.bigCatch.oldOne.shown));
  const hide2 = await page.addStyleTag({ content: '#ui > *:not(canvas){visibility:hidden !important}' });
  report.stats.parkWithOldOne = await measure(page);
  // the same frame with the Old One hidden: the exact cost of the fish + wake
  report.stats.sameFrame = await page.evaluate(() => {
    const ph = window.__ph3d;
    const r = ph.stage.renderer;
    const g = ph.bigCatch.oldOne.group;
    r.render(ph.stage.scene, ph.rig.camera);
    const on = { calls: r.info.render.calls, tris: r.info.render.triangles };
    g.visible = false;
    r.render(ph.stage.scene, ph.rig.camera);
    const off = { calls: r.info.render.calls, tris: r.info.render.triangles };
    g.visible = true;
    return { on, off };
  });
  report.stats.oldOneOnly = await page.evaluate(() => {
    let tris = 0;
    let meshes = 0;
    window.__ph3d.bigCatch.oldOne.group.traverse((o) => {
      if (!o.isMesh) return;
      meshes++;
      const g = o.geometry;
      const n = (g.index ? g.index.count : g.attributes.position.count) / 3;
      tris += n * (o.isInstancedMesh ? o.count : 1);
    });
    return { meshes, tris: Math.round(tris) };
  });
  await hide2.evaluate((n) => n.remove());
  await page.screenshot({ path: `${out}/${tag}-b-rising-412.png` });
  for (const [i, wait] of [[1, 2200], [2, 2600], [3, 3000]]) {
    await page.waitForTimeout(wait);
    await page.screenshot({ path: `${out}/${tag}-c-swim-${i}.png` });
  }
  // from the east shore (the fish right in front), wide and close
  await page.evaluate(() => window.__ph3d.api.walk({ x: 16.6 * 32, y: 4.5 * 32 }).then((p) => p && window.__ph3d.me.follow(p, null, false)));
  await page.waitForTimeout(7000);
  for (const i of [1, 2, 3]) {
    await page.screenshot({ path: `${out}/${tag}-c-east-${i}.png` });
    await page.waitForTimeout(1700);
  }
  // the leap seen from the east shore (frames), then it rises again for the pier shots
  await preview(page, viewOf('landed', 100));
  for (const [i, wait] of [[1, 300], [2, 400], [3, 400], [4, 500], [5, 900]]) {
    await page.waitForTimeout(wait);
    await page.screenshot({ path: `${out}/${tag}-f-east-leap-${i}.png` });
  }
  await page.waitForTimeout(2500);
  await preview(page, viewOf('rising', 35));
  await toPier(page);
  // close on the pond (zoom in), and the pull dragging it in
  await page.evaluate(() => window.__ph3d.rig.zoomBy(1.6));
  await preview(page, viewOf('rising', 92));
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${out}/${tag}-d-close-pulled.png` });
  await page.evaluate(() => window.__ph3d.stage.setNight(true));
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}/${tag}-e-night.png` });
  await page.evaluate(() => window.__ph3d.stage.setNight(false));
  await page.waitForTimeout(1500);
  // the landing moment: the leap, frame by frame, then the cheer card
  await preview(page, viewOf('landed', 100));
  for (const [i, wait] of [[1, 350], [2, 450], [3, 450], [4, 700]]) {
    await page.waitForTimeout(wait);
    await page.screenshot({ path: `${out}/${tag}-f-leap-${i}.png` });
  }
  await page.waitForTimeout(2500);
  check('Old One gone after the landing', await page.evaluate(() => !window.__ph3d.bigCatch.oldOne.shown));
  await page.screenshot({ path: `${out}/${tag}-g-landed-card.png` });
  await preview(page, viewOf('gone', 0));
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/${tag}-h-gone-card.png` });
  // leaving the park hides the card; the square Today board carries the catch line
  await preview(page, null);
  await page.evaluate(() => window.__ph3d.places.leavePark()?.());
  await page.waitForFunction(() => window.__ph3d.places.square().inSquare, null, { timeout: 30000 });
  await page.waitForTimeout(2500);
  check('card hidden off the park', await page.evaluate(() => !document.querySelector('.bc3d-card')));
  await page.evaluate(() => window.__ph3d.places.square().openToday());
  await page.waitForTimeout(1500);
  check('Today board catch line', await page.evaluate(() => {
    const p = document.querySelector('.square-today-panel');
    const t = p?.textContent ?? '';
    const i = t.indexOf('fish landed today');
    return i < 0 ? `no catch line: ${t.slice(0, 160)}` : t.slice(Math.max(0, i - 40), i + 20);
  }));
  await page.screenshot({ path: `${out}/${tag}-i-today-board.png` });
  await ctx.close();
}

// ---------- B: 360x780 rising: the Reel disc in thumb reach, clear of the hotbar, bait tray and the stick's left zone ----------
{
  const { ctx, page } = await start(360, 780);
  await toPark(page);
  await preview(page, viewOf('rising', 48));
  await page.waitForTimeout(3000);
  const reel = await rect(page, '.bc3d-reel');
  const card = await rect(page, '.bc3d-card');
  const hotbar = await rect(page, '.hotbar');
  const tray = await rect(page, '.bait-tray');
  check('360 rects (reel, card, hotbar, tray)', { reel, card, hotbar, tray });
  check('360 reel clear of hotbar / tray, right half, lower 45%', {
    hotbar: !overlap(reel, hotbar), tray: !overlap(reel, tray), right: !!reel && reel.x > 180, low: !!reel && reel.y > 780 * 0.55,
  });
  await page.screenshot({ path: `${out}/${tag}-j-rising-360.png` });
  // a real touch hold on Reel: the disc presses (pulls are not sent while the view is a preview)
  if (reel) {
    const cx = reel.x + reel.w / 2;
    const cy = reel.y + reel.h / 2;
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy }] });
    await page.waitForTimeout(600);
    check('360 Reel held (class)', await page.evaluate(() => document.querySelector('.bc3d-reel')?.classList.contains('held') ?? false));
    await page.screenshot({ path: `${out}/${tag}-k-reel-held-360.png` });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(300);
  }
  // by the water (bait tray up): walk to the pier end
  await page.evaluate(() => window.__ph3d.api.walk({ x: 10.5 * 32, y: 5.5 * 32 }).then((p) => p && window.__ph3d.me.follow(p, null, false)));
  await page.waitForTimeout(6000);
  const reel2 = await rect(page, '.bc3d-reel');
  const tray2 = await rect(page, '.bait-tray');
  check('360 on the pier: reel vs bait tray', { reel: reel2, tray: tray2, clear: !overlap(reel2, tray2) });
  await page.screenshot({ path: `${out}/${tag}-l-pier-360.png` });
  await ctx.close();
}

// ---------- C: reduced motion (still fish, no rings, no leap) ----------
{
  const { ctx, page } = await start(412, 915, { reduced: true });
  await toPark(page);
  await preview(page, viewOf('rising', 40));
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${out}/${tag}-m-reduced.png` });
  const a = await page.evaluate(() => window.__ph3d.bigCatch.oldOne.group.children[0].position.toArray());
  await page.waitForTimeout(1500);
  const b = await page.evaluate(() => window.__ph3d.bigCatch.oldOne.group.children[0].position.toArray());
  check('reduced motion: the Old One holds still', { a, b, still: a.every((v, i) => Math.abs(v - b[i]) < 1e-6) });
  await ctx.close();
}

writeFileSync(`${out}/report-${tag}.json`, JSON.stringify(report, null, 2));
log('stats', JSON.stringify(report.stats));
log('errors', report.errors.length, report.errors.slice(0, 8));
await browser.close();
