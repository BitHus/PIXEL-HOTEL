// BIG-BEACH-2 slice 19 Dec: South Beach east coast walk (the rocky shore and the small lighthouse), shots + draw calls / triangles.
// node e2e/tools/beach-big-19dec.mjs <port> <tag> [scenes]   (dev server: npx vite client --port <port> --strictPort)
// Writes docs/art-sheets/beach-big-19dec/<tag>-<scene>-<w>-<n>.png ; scenes: comma list of summer,snow,night (default summer)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5397';
const tag = process.argv[3] ?? 'after';
const only = (process.argv[4] ?? 'summer').split(',');
const out = 'docs/art-sheets/beach-big-19dec';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const errors = [];

async function start(size, scene) {
  const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript((summer) => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    const real = Date.now;
    const day = summer ? Date.UTC(2026, 6, 15, 12) : Date.UTC(2026, 11, 18, 12);
    const shift = day - real();
    Date.now = () => real() + shift;
  }, scene !== 'snow');
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0${scene === 'night' ? '&hour=22' : '&hour=12'}`, { timeout: 240000, waitUntil: 'domcontentloaded' });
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

async function hold(page, key, ms) {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
  await page.waitForTimeout(1600);
}

for (const size of (process.env.SIZES ?? '412x915').split(',').map((v) => v.split('x').map(Number))) {
  for (const scene of only) {
    const { ctx, page } = await start(size, scene);
    let n = 0;
    const shot = async (what) => {
      const file = `${out}/${tag}-${scene}-${size[0]}-${String(n++).padStart(2, '0')}-${what}.png`;
      await page.screenshot({ path: file });
      const info = await page.evaluate(() => {
        const r = window.__ph3d.stage.renderer.info.render;
        return { calls: r.calls, tris: r.triangles };
      });
      console.log(file, JSON.stringify(info));
    };
    try {
      await page.evaluate(() => window.__ph3d.places.square().enter());
      await page.waitForFunction(() => window.__ph3d.places.square().inSquare, null, { timeout: 30000 });
      await page.waitForTimeout(2500);
      await page.evaluate(() => window.__ph3d.places.square().openTownMap());
      await page.waitForTimeout(1200);
      await page.locator('.tw-beach').first().click();
      await page.waitForFunction(() => !!document.querySelector('.shore-bar'), null, { timeout: 60000 });
      await page.waitForTimeout(2000);
      await page.evaluate((night) => window.__ph3d.stage.setNight(night), scene === 'night');
      await hold(page, 'KeyS', 1300);
      await shot('start');
      await hold(page, 'KeyD', 1500);
      await shot('east1');
      await hold(page, 'KeyD', 1600);
      await shot('east2');
      await hold(page, 'KeyD', 1600);
      await shot('east3');
      await hold(page, 'KeyD', 1800);
      await shot('end');
    } catch (e) {
      console.log('fail', scene, size[0], String(e).slice(0, 300));
    }
    await ctx.close();
  }
}
console.log('errors', errors.length, errors.slice(0, 6));
await browser.close();
