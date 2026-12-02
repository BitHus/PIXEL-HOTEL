// r6 tool icons: phone 360x780 HUD (punch toggle at the hotbar's left end), the bag, the menu popup; crops of the hotbar at DPR 2.
// node e2e/_r6toolshot.mjs <port> <outdir>
import { chromium } from 'playwright';
const port = process.argv[2], out = process.argv[3];
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${port}/three.html?notitle&e2e`);
await page.waitForTimeout(3000);
const click = async (sel) => { const l = page.locator(sel).first(); if (await l.count()) { await l.dispatchEvent('click'); await page.waitForTimeout(800); return true; } return false; };
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
await click('button:has-text("Next: your room")');
await click('button:has-text("Open my tavern")');
await page.waitForTimeout(5000);
await page.screenshot({ path: `${out}/r6-full.png` });
const pt = page.locator('img[src*="pickaxe"]');
console.log('pickaxe imgs', await pt.count());
for (let i = 0; i < Math.min(await pt.count(), 4); i++) {
  const bb = await pt.nth(i).boundingBox();
  console.log('pickaxe', i, JSON.stringify(bb));
  if (bb && bb.width > 0) await page.screenshot({ path: `${out}/r6-pick-${i}.png`, clip: { x: Math.max(0, bb.x - 40), y: Math.max(0, bb.y - 40), width: 160, height: 100 } });
}
await page.locator('[aria-label="Bag (I)"]').first().click({ force: true }).catch(() => {});
await page.waitForTimeout(1200);
await page.screenshot({ path: `${out}/r6-bag.png` });
await page.keyboard.press('Escape'); await page.waitForTimeout(500);
await click('[aria-label="Menu (M)"]');
await page.screenshot({ path: `${out}/r6-menu.png` });
console.log('errors', errors.length, errors.slice(0, 2).join(' | '));
await browser.close();
