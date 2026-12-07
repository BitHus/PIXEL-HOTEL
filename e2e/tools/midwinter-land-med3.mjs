// TESTER 7 DEC MED-3: your land plain vs ?season=midwinter, day and night, at 412 x 915 (same camera as e2e/_t7d_p.mjs).
// node e2e/tools/midwinter-land-med3.mjs [port=5310] [tag=after]  -> docs/art-sheets/midwinter-med3/<tag>-<plain|mw>-<day|night>.png
import { chromium } from 'playwright';
import { mkdirSync } from 'fs';
import { fileURLToPath } from 'url';
const port = process.argv[2] || '5310';
const tag = process.argv[3] || 'after';
const OUT = fileURLToPath(new URL('../../docs/art-sheets/midwinter-med3', import.meta.url));
mkdirSync(OUT, { recursive: true });
const W = 412, H = 915;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const log = [];
for (const [when, hour] of [['day', 12], ['night', 23]]) {
  for (const [kind, q] of [['plain', ''], ['mw', '&season=midwinter']]) {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => log.push('pageerror ' + String(e).slice(0, 200)));
    const wait = (ms) => page.waitForTimeout(ms);
    await page.goto(`http://localhost:${port}/three.html?e2e&life=1&hour=${hour}${q}`);
    await wait(4000);
    if (await page.getByLabel('Display name').count()) {
      await page.getByLabel('Display name').fill('Tess');
      await page.getByText('Next: your room').click();
      await page.getByText('Open my tavern').click();
    }
    await wait(6000);
    // Other workers' edits can reload the dev page: wait for the hook and enter the land again until it holds.
    for (let tries = 0; tries < 5; tries++) {
      await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 60000 });
      await page.evaluate(() => window.__ph3d.realm.enter()).catch(() => {});
      await wait(5000);
      const ok = await page.evaluate(() => !!window.__ph3d?.realm.active).catch(() => false);
      if (ok) break;
    }
    await page.evaluate((night) => {
      if (night) window.__ph3d.stage.setNight(true);
      window.__ph3d.realm.zoom(1.6);
    }, when === 'night');
    await wait(1500);
    await page.screenshot({ path: `${OUT}/${tag}-${kind}-${when}.png`, scale: 'css' });
    await ctx.close();
  }
}
log.length && console.log(log);
await b.close();
