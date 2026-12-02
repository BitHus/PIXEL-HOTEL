// r4 icons: the 3D HUD top bar (gem pill) + the menu popup, phone and desktop. node hudshot.mjs <port> <outdir>
import { chromium } from 'playwright';
const port = process.argv[2], out = process.argv[3];
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [name, w, h] of [['phone', 360, 780], ['desk', 1280, 800]]) {
  const touch = name !== 'desk';
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: touch, isMobile: touch });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e`);
  await page.waitForTimeout(2500);
  const click = async (sel) => { const l = page.locator(sel).first(); if (await l.count()) await l.dispatchEvent('click'); await page.waitForTimeout(700); };
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  await click('button:has-text("Next: your room")');
  await click('button:has-text("Open my tavern")');
  await page.waitForTimeout(4000);
  await page.screenshot({ path: `${out}/r4-${name}-hud.png`, clip: { x: 0, y: 0, width: w, height: Math.min(140, h) } });
  await page.screenshot({ path: `${out}/r4-${name}-full.png` });
  await click('button:has-text("Menu"), [aria-label="Menu"]');
  await page.screenshot({ path: `${out}/r4-${name}-menu.png` });
  console.log(name, 'errors', errors.length, errors.slice(0, 2).join(' | '));
  await ctx.close();
}
await browser.close();
