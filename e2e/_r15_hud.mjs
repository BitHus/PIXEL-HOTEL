// R15 dev shot: the HUD + Menu at 412x915, DPR 3. node e2e/_r15_hud.mjs <port> <out>
import { chromium } from 'playwright';
const [port = '5415', out = 'docs/art-sheets/hud-r15'] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
const page = await ctx.newPage();
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${port}/three.html?notitle&e2e`, { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.locator('button:has-text("Next: your room")').first().waitFor({ timeout: 90000 }).catch(() => {});
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
  await page.waitForTimeout(800);
}
await page.waitForTimeout(5000);
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/r15-412-hud.png` });
await page.keyboard.press('m');
await page.waitForTimeout(700);
await page.screenshot({ path: `${out}/r15-412-menu.png` });
await browser.close();
console.log('ok');
