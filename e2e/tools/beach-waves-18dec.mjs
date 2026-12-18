// BIG-BEACH-1 waves 18 Dec: frames of South Beach across a wave, a new tide's finds washing up, and the draw calls / triangles.
// node e2e/tools/beach-waves-18dec.mjs <port> [scenes]   (dev server: npx vite client --port <port> --strictPort)
// scenes: comma list of summer,snow,night,still (default all). Writes docs/art-sheets/beach-waves-18dec/<scene>-<w>-<n>.png
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5397';
const only = (process.argv[3] ?? 'summer,snow,night,still').split(',');
const out = 'docs/art-sheets/beach-waves-18dec';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const errors = [];

async function start(size, scene) {
  const ctx = await browser.newContext({
    viewport: { width: size[0], height: size[1] }, hasTouch: true, isMobile: true, deviceScaleFactor: 1,
    reducedMotion: scene === 'still' ? 'reduce' : 'no-preference',
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript((summer) => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    // Put the clock 40 s before a tide turns, so the new finds wash up while we watch.
    const real = Date.now;
    const day = summer ? Date.UTC(2026, 6, 15, 12) : Date.UTC(2026, 11, 18, 12);
    const tide = 20 * 60_000;
    const target = Math.ceil(day / tide) * tide - 40_000;
    const shift = target - real();
    Date.now = () => real() + shift;
  }, scene !== 'snow');
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0${scene === 'night' ? '&hour=22' : ''}`, { timeout: 240000, waitUntil: 'domcontentloaded' });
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

for (const size of (process.env.SIZES ?? '412x915,360x780').split(',').map((v) => v.split('x').map(Number))) {
  for (const scene of only) {
    const { ctx, page } = await start(size, scene);
    try {
      await page.evaluate(() => window.__ph3d.places.square().enter());
      await page.waitForFunction(() => window.__ph3d.places.square().inSquare, null, { timeout: 30000 });
      await page.waitForTimeout(2500);
      await page.evaluate(() => window.__ph3d.places.square().openTownMap());
      await page.waitForTimeout(1200);
      await page.locator('.tw-beach').first().click();
      await page.waitForFunction(() => !!document.querySelector('.shore-bar'), null, { timeout: 60000 });
      await page.waitForTimeout(2000);
      await page.evaluate((n) => window.__ph3d.stage.setNight(n), scene === 'night');
      // Walk down to the water.
      await page.keyboard.down('KeyS');
      await page.waitForTimeout(1500);
      await page.keyboard.up('KeyS');
      await page.waitForTimeout(1500);
      const close = !!process.env.CLOSE;
      if (close) { await page.evaluate(() => window.__ph3d.rig.zoomBy(2)); await page.waitForTimeout(2000); }
      const frames = close ? 8 : size[0] === 412 ? 10 : 4;
      for (let n = 0; n < frames; n++) {
        await page.screenshot({ path: `${out}/${scene}${close ? '-close' : ''}-${size[0]}-${String(n).padStart(2, '0')}.png` });
        const info = await page.evaluate(() => {
          const r = window.__ph3d.stage.renderer.info.render;
          return { calls: r.calls, tris: r.triangles, note: document.querySelector('.shore-note')?.textContent, clock: document.querySelector('.shore-clock')?.textContent, markers: [...document.querySelectorAll('.shore-find')].filter((b) => !b.hidden).length };
        });
        console.log(scene, size[0], n, JSON.stringify(info));
        await page.waitForTimeout(close ? 1000 : size[0] === 412 ? 4000 : 9000);
      }
    } catch (e) {
      console.log('fail', scene, size[0], String(e).slice(0, 300));
    }
    await ctx.close();
  }
}
console.log('errors', errors.length, errors.slice(0, 6));
await browser.close();
