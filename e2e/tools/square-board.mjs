// JOB 9 THE SQUARE BOARD (docs/PLAN-NEXT-8DEC.md 3 job 9): cost of the castle square at its first view (draw calls / triangles, day) and,
// with `after`, shots of the Today board and its panel at 412x915 and 360x780: everything open (?stage=0) and a brand-new staged save.
// node e2e/tools/square-board.mjs <port> <before|after>   (dev server: npx vite --port <port> --strictPort in client/).
// Writes docs/art-sheets/square-board/.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5361';
const tag = process.argv[3] ?? 'before';
const out = 'docs/art-sheets/square-board';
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
  await page.waitForTimeout(4500);
  return { ctx, page };
}

// The first view on the square (arrival by the arch), day, UI hidden: the cost and the look.
{
  const { ctx, page } = await start('stage=0', 412, 915);
  await page.addStyleTag({ content: '#ui > *:not(canvas){visibility:hidden !important}' });
  await page.waitForTimeout(600);
  stats[`${tag}-arrival-412`] = await measure(page);
  await page.screenshot({ path: `${out}/${tag}-arrival-412.png` });
  log(tag, 'arrival-412', JSON.stringify(stats[`${tag}-arrival-412`]));
  await ctx.close();
}

if (tag === 'after') {
  for (const [w, h] of [[412, 915], [360, 780]]) {
    // Everything open: walk to the board by a real tap on it (its screen point), then the panel.
    {
      const { ctx, page } = await start('stage=0', w, h);
      const pt = await page.evaluate(() => {
        const v = window.__ph3d.places.square().todayBoardAt().project(window.__ph3d.rig.camera);
        if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return null;
        return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
      });
      log('board on screen at', JSON.stringify(pt));
      if (pt) await page.touchscreen.tap(pt.x, pt.y);
      await page.waitForTimeout(5500);
      await page.screenshot({ path: `${out}/after-near-board-${w}.png` });
      const open = await page.evaluate(() => document.querySelector('.square-today-panel')?.closest('[class]')?.checkVisibility?.() ?? false);
      if (!open) await page.evaluate(() => window.__ph3d.places.square().openToday());
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${out}/after-panel-all-open-${w}.png` });
      stats[`after-panel-all-open-${w}-tapOpened`] = open;
      // The board itself, from where you stand to read it (panel closed, UI hidden).
      await page.keyboard.press('Escape');
      await page.addStyleTag({ content: '#ui > *:not(canvas){visibility:hidden !important}' });
      await page.waitForTimeout(2500);
      await page.screenshot({ path: `${out}/after-board-close-${w}.png` });
      await ctx.close();
    }
    // A brand-new staged save: what a newcomer reads.
    {
      const { ctx, page } = await start('stage=1', w, h);
      await page.evaluate(() => window.__ph3d.places.square().openToday());
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${out}/after-panel-new-player-${w}.png` });
      await ctx.close();
    }
  }
}

writeFileSync(`${out}/${tag}-stats.json`, JSON.stringify({ stats, errors }, null, 2));
log('errors', errors.length, errors.slice(0, 5));
await browser.close();
