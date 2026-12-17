// Beach style pass 17 Dec: shots of South Beach (snow and summer) next to the square, park and tavern, at 412x915 and 360x780.
// node e2e/tools/beach-style-17dec.mjs <port> <tag> [places]   (dev server: npx vite client --port <port> --strictPort)
// places: comma list of tavern,square,park,beach,beachsummer (default all). Writes docs/art-sheets/beach-style-17dec/<tag>-<place>-<w>.png
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5391';
const tag = process.argv[3] ?? 'before';
const only = (process.argv[4] ?? 'tavern,square,park,beach,beachsummer').split(',');
const out = 'docs/art-sheets/beach-style-17dec';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const errors = [];

async function start(size, summer) {
  const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript((summer) => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    if (summer) {
      const shift = Date.UTC(2026, 6, 15) - Date.now();
      const real = Date.now;
      Date.now = () => real() + shift;
    }
    let a = 11;
    Math.random = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }, summer);
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0`, { timeout: 240000, waitUntil: "domcontentloaded" });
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

async function square(page) {
  await page.evaluate(() => window.__ph3d.places.square().enter());
  await page.waitForFunction(() => window.__ph3d.places.square().inSquare, null, { timeout: 30000 });
  await page.waitForTimeout(3000);
}

for (const size of (process.env.SIZES ?? '412x915,360x780').split(',').map((v) => v.split('x').map(Number))) {
  for (const place of only) {
    const { ctx, page } = await start(size, place === 'beachsummer' || place === 'beachday' || place === 'beachclose' || place === 'beachpier');
    try {
      if (place === 'square') await square(page);
      if (place === 'park') {
        await page.evaluate(() => window.__ph3d.places.enterPark());
        await page.waitForTimeout(6000);
      }
      if (place.startsWith('beach')) {
        await square(page);
        await page.evaluate(() => window.__ph3d.places.square().openTownMap());
        await page.waitForTimeout(1200);
        await page.locator('.tw-beach').first().click();
        await page.waitForFunction(() => !!document.querySelector('.shore-bar'), null, { timeout: 60000 });
        await page.waitForTimeout(3500);
        const hold = async (key, ms) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); };
        if (place === 'beachclose') { await hold('KeyS', 1500); await page.evaluate(() => window.__ph3d.rig.zoomBy(1.8)); await page.waitForTimeout(2500); }
        if (place === 'beachpier') { await hold('KeyA', 800); await hold('KeyS', 3200); await page.waitForTimeout(2500); }
        if (place === 'beachnight' || place === 'beachday' || place === 'beachsnowday' || place === 'beachclose' || place === 'beachpier') {
          await page.evaluate((n) => window.__ph3d.stage.setNight(n), place === 'beachnight');
          await page.waitForTimeout(1200);
        }
      }
      await page.screenshot({ path: `${out}/${tag}-${place}-${size[0]}.png` });
      console.log('shot', tag, place, size[0]);
    } catch (e) {
      console.log('fail', place, size[0], String(e).slice(0, 200));
    }
    await ctx.close();
  }
}
console.log('errors', errors.length, errors.slice(0, 6));
await browser.close();
