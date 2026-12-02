// Artist: a sheet of the ground-drop models (client/three-drops.html). Usage: node e2e/tools/drop-shot.mjs <out.png> [port]
import { chromium } from 'playwright';
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1500, height: 520 }, deviceScaleFactor: 1 })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`http://localhost:${process.argv[3] ?? '5391'}/three-drops.html?still=1`);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 });
await page.waitForTimeout(1500);
await page.screenshot({ path: process.argv[2] });
console.log('errors', errors.length, errors.slice(0, 3).join(' | '));
await browser.close();
