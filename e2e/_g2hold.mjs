// GUIDE V2 Skip hold check (C2): a 900 ms hold on Skip must skip ALL forced steps, a short tap only one.
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5199';
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('pageerror', String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${port}/three.html?notitle&e2e`);
await page.waitForTimeout(2500);
const click = async (sel) => {
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
  await page.waitForTimeout(700);
};
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
await click('button:has-text("Next: your room")');
await click('button:has-text("Open my tavern")');
await page.waitForTimeout(3000);
const card = () => page.evaluate(() => ({ text: document.querySelector('#ui .g2-text')?.textContent, pct: document.querySelector('#ui .g2-pct')?.textContent, stored: localStorage.getItem('ph3d:pixel-hotel.guide-v2') }));
await click('#ui .g2-btn');
const sk = page.locator('#ui .g2-skip').first();
// Short tap: one step.
await sk.dispatchEvent('pointerdown');
await sk.dispatchEvent('pointerup');
await page.waitForTimeout(500);
console.log('after short tap', JSON.stringify(await card()));
// Hold: all.
await sk.dispatchEvent('pointerdown');
await page.waitForTimeout(1000);
console.log('during hold', JSON.stringify(await card()));
await sk.dispatchEvent('pointerup');
await page.waitForTimeout(800);
console.log('after hold', JSON.stringify(await card()));
console.log('bag', JSON.stringify(await page.evaluate(async () => { const p = await window.__ph3d.api.getPlayer(); return { gems: p.wallet.gems, mats: p.materials }; })));
await page.screenshot({ path: 'test-results/g2/hold-after.png' });
await browser.close();
