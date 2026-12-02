// UPDATE LETTER: Quill mid-flight shots. Usage: node e2e/tools/letterbird.mjs <port> <outdir>
import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 412, height: 700 }, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${process.argv[2]}/three.html?notitle&e2e`);
await page.waitForTimeout(2500);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
await page.locator('button:has-text("Next: your room")').first().dispatchEvent('click');
await page.waitForTimeout(700);
await page.locator('button:has-text("Open my tavern")').first().dispatchEvent('click');
await page.waitForSelector('.letter-bird', { state: 'attached', timeout: 60000 });
await page.addStyleTag({ content: '.letter-bird{animation:none!important;transform:translate(150px,0)}' });
for (let i = 0; i < 1; i++) {
  await page.screenshot({ path: `${process.argv[3]}/bird-${i}.png`, clip: { x: 0, y: 150, width: 412, height: 140 } });
}
await browser.close();
