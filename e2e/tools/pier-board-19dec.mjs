// F-C PIER BOARD look check (coder 19 Dec, from weigh-talk-19dec.mjs): enter the town park at 412x915 and 360x780, screenshot the arrival
// view (the board beside the pier), count the draw calls with the board shown / hidden, tap the board, screenshot the toast.
// node e2e/tools/pier-board-19dec.mjs <port> <outdir>   (dev server: npx vite --port <port> --strictPort in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5391';
const out = process.argv[3] ?? 'pier-board-shots';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const errors = [];

async function run(w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0`);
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
  await page.evaluate(() => window.__ph3d.places.enterPark());
  await page.waitForFunction(() => window.__ph3d.view.room.kind === 'lakeside' && !window.__ph3d.places.square().inSquare, null, { timeout: 30000 });
  await page.waitForTimeout(6000);
  await page.screenshot({ path: `${out}/pier-board-arrival-${w}.png` });
  const info = await page.evaluate(async () => {
    const ph = window.__ph3d;
    let b = null;
    ph.stage.scene.traverse((o) => { if (o.name === 'pier-board') b = o; });
    if (!b) return null;
    const r = ph.stage.renderer;
    const calls = async () => { await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))); return r.info.render.calls; };
    const on = await calls();
    b.visible = false;
    const off = await calls();
    b.visible = true;
    const v = b.getWorldPosition(b.position.clone());
    v.y += 0.75;
    v.project(ph.rig.camera);
    const el = r.domElement;
    return { on, off, x: Math.round(((v.x + 1) / 2) * el.clientWidth), y: Math.round(((1 - v.y) / 2) * el.clientHeight) };
  });
  console.log(w, 'board', JSON.stringify(info));
  if (info) {
    await page.touchscreen.tap(info.x, info.y);
    await page.waitForTimeout(1200);
    const toast = await page.evaluate(() => [...document.querySelectorAll('.toast, [class*="toast"]')].map((e) => e.textContent?.trim()).filter(Boolean));
    console.log(w, 'toast', JSON.stringify(toast));
    await page.screenshot({ path: `${out}/pier-board-tap-${w}.png` });
  }
  await ctx.close();
}

await run(412, 915);
await run(360, 780);
console.log('page errors', errors.length, errors.slice(0, 3));
await browser.close();
