// TESTER 19 DEC M4: your land under Midwinter snow by hour (does the snow read as open water?), 412 x 915.
// node e2e/tools/winter-land-19dec.mjs [port=5391] [tag=before] [hours=12,18,19.75,20.5,23]
//   -> docs/art-sheets/winter-land-19dec/<tag>-land-<hour>.png
import { chromium } from 'playwright';
import { mkdirSync } from 'fs';
import { fileURLToPath } from 'url';
const port = process.argv[2] || '5391';
const tag = process.argv[3] || 'before';
const hours = (process.argv[4] || '12,18,19.75,20.5,23').split(',');
const OUT = fileURLToPath(new URL('../../docs/art-sheets/winter-land-19dec', import.meta.url));
mkdirSync(OUT, { recursive: true });
const W = 412, H = 915;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const log = [];
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
page.on('pageerror', (e) => log.push('pageerror ' + String(e).slice(0, 200)));
const wait = (ms) => page.waitForTimeout(ms);
for (const hour of hours) {
  await page.goto(`http://localhost:${port}/three.html?e2e&life=1&stage=0&season=midwinter&hour=${hour}`);
  await wait(4000);
  if (await page.getByLabel('Display name').count()) {
    await page.getByLabel('Display name').fill('Tess');
    await page.getByText('Open my tavern').click();
  }
  await wait(5000);
  for (let tries = 0; tries < 5; tries++) {
    await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 60000 });
    await page.evaluate(() => window.__ph3d.realm.enter()).catch(() => {});
    await wait(5000);
    const ok = await page.evaluate(() => !!window.__ph3d?.realm.active).catch(() => false);
    if (ok) break;
  }
  await wait(1500);
  await page.screenshot({ path: `${OUT}/${tag}-land-${hour}.png`, scale: 'css' });
}
await ctx.close();
log.length && console.log(log);
await b.close();
