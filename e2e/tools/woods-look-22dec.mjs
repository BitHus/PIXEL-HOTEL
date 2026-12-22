// DEV: the woodland's look at 360 x 780: arrival and two more spots, each at four camera angles.
// Usage (dev server running): PORT=5893 OUT=<dir> [HOUR=22] [SPOTS='[[25,9]]'] [DATE=2026-10-10] node e2e/tools/woods-look-22dec.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const PORT = process.env.PORT ?? '5893';
const OUT = process.env.OUT ?? 'test-results/woods-look';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  const page = await (await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1.5 })).newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  page.on('console', (m) => m.type() === 'error' && console.log('console', m.text().slice(0, 400)));
  await page.routeWebSocket(/.*/, () => {});
  if (process.env.DATE) await page.clock.setFixedTime(new Date(process.env.DATE)); // the season of a day
  await page.goto(`http://127.0.0.1:${PORT}/three.html?notitle&e2e&stage=0&hour=${process.env.HOUR ?? 12}${process.env.Q ?? ''}`);
  const start = page.locator('button:has-text("Open my tavern")').first();
  await start.waitFor({ timeout: 90000 });
  await page.locator('input[type="text"], input:not([type])').first().fill('Tess');
  await start.dispatchEvent('click');
  await page.waitForFunction(() => window.__ph3d?.places, null, { timeout: 90000 });
  await page.waitForTimeout(4000);
  const menu = page.locator('button[aria-label*="Worlds"], button[title*="Worlds"], button:has-text("Worlds")').first();
  if (!(await menu.isVisible().catch(() => false))) await page.locator('button[aria-label*="Menu"], button:has-text("Menu")').first().dispatchEvent('click');
  await page.waitForTimeout(600);
  await menu.dispatchEvent('click');
  await page.waitForTimeout(1200);
  await page.locator('.tm-row[data-pin="woods"]').first().dispatchEvent('click');
  await page.waitForTimeout(6000);
  console.log(await page.evaluate(() => JSON.stringify({ in: window.__ph3d.places.woods()?.inWoods, keys: Object.keys(window.__ph3d).join(' ') })));
  for (const spot of ['arrival', ...(process.env.SPOTS ? JSON.parse(process.env.SPOTS) : [])]) {
    if (spot !== 'arrival') {
      await page.evaluate(async ([x, y]) => {
        const p = window.__ph3d;
        const path = await p.api.walk({ x: x * 32, y: y * 32 });
        if (path) p.me.follow(path, null, false);
      }, spot);
      await page.waitForTimeout(9000);
    }
    const name = spot === 'arrival' ? spot : spot.join('_');
    for (let a = 0; a < 4; a++) {
      await page.screenshot({ path: `${OUT}/${name}-${a * 90}.png` });
      for (let k = 0; k < Number(process.env.TURNS ?? 1); k++) {
        await page.keyboard.press('KeyC');
        await page.waitForTimeout(700);
      }
    }
  }
} finally { await browser.close(); }
