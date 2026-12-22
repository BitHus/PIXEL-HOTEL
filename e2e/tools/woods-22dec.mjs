// DEV: R22-PLACE the woodland at 360 x 780: Worlds list -> the woods, out by the town road, in again, Rooms > My room.
// Usage (dev server running): PORT=5893 OUT=<dir> node e2e/tools/woods-22dec.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const PORT = process.env.PORT ?? '5893';
const OUT = process.env.OUT ?? 'test-results/woods';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  const page = await (await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://127.0.0.1:${PORT}/three.html?notitle&e2e&stage=0`);
  const start = page.locator('button:has-text("Open my tavern")').first();
  await start.waitFor({ timeout: 90000 });
  await page.locator('input[type="text"], input:not([type])').first().fill('Tess');
  await start.dispatchEvent('click');
  await page.waitForFunction(() => window.__ph3d?.places, null, { timeout: 90000 });
  await page.waitForTimeout(5000);
  const say = async (n) => {
    await page.screenshot({ path: `${OUT}/${n}.png` });
    console.log(n, JSON.stringify(await page.evaluate(async () => {
      const p = window.__ph3d;
      const pl = await p.api.getPlayer();
      return { room: p.view.room.id, kind: p.view.room.kind, mine: pl.hotelRoomId, inWoods: p.places.woods()?.inWoods, pos: p.me.c.pos, saved: !!p.api.state.woods, toasts: [...document.querySelectorAll('.toast')].map((e) => e.textContent) };
    })));
  };
  const travel = async () => {
    await page.evaluate(() => window.dispatchEvent(new Event('ph-none')));
    const b = page.locator('button[aria-label*="Worlds"], button[title*="Worlds"], button:has-text("Worlds")').first();
    if (!(await b.isVisible().catch(() => false))) await page.locator('button[aria-label*="Menu"], button:has-text("Menu")').first().dispatchEvent('click');
    await page.waitForTimeout(600);
    await b.dispatchEvent('click');
    await page.waitForTimeout(1200);
  };
  const woods = async () => {
    await travel();
    await page.locator('.tm-row[data-pin="woods"]').first().dispatchEvent('click');
    await page.waitForTimeout(5000);
  };
  await travel();
  await say('0-travel');
  await page.locator('.tm-row[data-pin="woods"]').first().dispatchEvent('click');
  await page.waitForTimeout(5000);
  await say('1-woods');
  await page.keyboard.down('KeyS');
  await page.waitForTimeout(2500);
  await page.keyboard.up('KeyS');
  await page.waitForTimeout(700);
  await say('2-town-road');
  console.log('buttons', await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.offsetParent && /square|land/i.test(b.textContent + b.title)).map((b) => `${b.className}|${b.textContent}`)));
  const out = page.locator('button:has-text("castle square"), button:has-text("Castle square")').first();
  if (await out.count()) await out.dispatchEvent('click');
  await page.waitForTimeout(5000);
  await say('3-square');
  await woods();
  await say('4-woods-again');
  await travel();
  await page.locator('.tm-rooms-open').first().dispatchEvent('click');
  await page.waitForTimeout(700);
  await say('5-rooms');
  await page.locator('button:has-text("Your own hotel room")').first().dispatchEvent('click');
  await page.waitForTimeout(5000);
  await say('6-my-room');
} finally { await browser.close(); }
