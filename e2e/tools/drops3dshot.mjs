// ROOM DROPS look (3D): a fresh save, a drop from the bag through the GameAPI, the drawn drop, the bag's Drop button and dialog.
// Usage: node e2e/tools/drops3dshot.mjs <port> <outdir>   (dev server: cd client && npx vite --port <port> --strictPort)
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5182';
const out = process.argv[3] ?? 'test-results/drops3d';
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'], ...(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {}) });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${port}/three.html?notitle&e2e`);
await page.waitForTimeout(3000);
const click = async (sel) => {
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
  await page.waitForTimeout(700);
};
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
await click('button:has-text("Next: your room")');
await click('button:has-text("Open my tavern")');
await page.waitForTimeout(4000);
const r = await page.evaluate(async () => {
  const a = window.__ph3d.api;
  const have = Object.entries(a.snapshot().player.materials);
  const res = await a.dropItem(have[0][0], Math.min(2, have[0][1]));
  // Walk away at once (before the owner delay ends) so the drop stays on the floor and shows.
  const me = a.avatarNow();
  const path = await a.walk({ x: me.x + 160, y: me.y - 128 });
  if (path) window.__ph3d.me.follow(path, null, false);
  return { have: have.slice(0, 5), res };
});
console.log(JSON.stringify(r));
await page.waitForTimeout(2500);
console.log('drawn drops', await page.evaluate(() => window.__ph3d.roomDrops.drops.length));
await page.screenshot({ path: `${out}/drop-1.png` });
await page.keyboard.press('i');
await page.waitForTimeout(500);
await click('.tab-btn:has-text("Materials")');
await page.locator('.tab-btn').nth(1).dispatchEvent('click');
await page.waitForTimeout(400);
const slot = page.locator('.slot[data-area="materials"]:not(.empty)').first();
if (await slot.count()) {
  const b = await slot.boundingBox();
  if (b) await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
}
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/drop-2-bag.png` });
const btn = page.locator('.bag-drop').first();
console.log('drop button', await btn.count());
if (await btn.count()) {
  await btn.dispatchEvent('click');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/drop-3-dialog.png` });
}
await page.waitForTimeout(3500);
console.log('drops after owner delay', await page.evaluate(() => window.__ph3d.roomDrops.drops.length), 'errors', JSON.stringify(errors.slice(0, 5)));
await browser.close();
