// Artist WG2: screenshot the tree rows of the dev gallery (three-models.html?trees=1).
// Usage: node e2e/tools/trees-shot.mjs <out.png> [zoom] [w] [h] [extra query]   (needs `npx vite --port 5391` in client/)
import { chromium } from 'playwright';
const [out, zoom = '40', w = '1400', h = '1300', extra = ''] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`http://localhost:${process.env.PORT ?? 5391}/three-models.html?trees=1&zoom=${zoom}${extra}`);
await page.waitForFunction(() => document.getElementById('count')?.textContent?.includes('triangles'), null, { timeout: 20000 });
await page.waitForTimeout(1500);
console.log(await page.locator('#count').textContent());
await page.screenshot({ path: out });
console.log('errors', errors.length, errors.slice(0, 3).join(' | '));
await browser.close();
