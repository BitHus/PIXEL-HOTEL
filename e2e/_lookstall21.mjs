// 21 Dec look round, package A (stall look): the square at arrival on two sizes, hours 12 and 22, with and without Midwinter snow.
// Usage: node e2e/_lookstall21.mjs <port> <outdir> <tag>   (dev server: npx vite in client/)
import { chromium } from 'playwright';
const port = process.argv[2] ?? '5392';
const out = process.argv[3];
const tag = process.argv[4] ?? 'after';
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [size, w, h, touch] of [['360', 360, 780, true], ['1280', 1280, 800, false]]) {
  for (const [hour, season] of [['12', ''], ['22', ''], ['22', 'midwinter']]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.routeWebSocket(/.*/, () => {});
    await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stats&stage=0&hour=${hour}${season ? `&season=${season}` : ''}`);
    await page.waitForTimeout(3000);
    const nm = page.locator('input[type="text"], input:not([type])').first();
    if (await nm.count()) await nm.fill('Tess');
    const open = page.locator('button:has-text("Open my tavern")').first();
    if (await open.count()) await open.dispatchEvent('click');
    await page.waitForTimeout(4000);
    await page.evaluate(() => window.__ph3d.places.square().enter());
    await page.waitForFunction(() => window.__ph3d.places.square().inSquare, null, { timeout: 40000 });
    await page.waitForTimeout(3500);
    await page.keyboard.press('Escape');
    const stats = await page.evaluate(() => document.querySelector('#debug-stats3d')?.textContent ?? null);
    console.log(size, hour, season || 'plain', stats);
    await page.screenshot({ path: `${out}/stal-${tag}-${size}-h${hour}${season ? '-' + season : ''}.png` });
    await ctx.close();
  }
}
await browser.close();
