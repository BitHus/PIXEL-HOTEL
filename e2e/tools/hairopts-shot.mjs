// HAIR + BROWS OPTIONS r1: shoots client/three-hairopts.html to docs/art-sheets/hair-brows-options-r1.png.
// node e2e/tools/hairopts-shot.mjs [out.png]   (vite dev server on PORT, default 5397; ONE browser)
import { chromium } from 'playwright';
const out = process.argv[2] ?? 'docs/art-sheets/hair-brows-options-r1.png';
const port = process.env.PORT ?? '5397';
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1240, height: 1770 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(`http://localhost:${port}/three-hairopts.html`);
await page.waitForTimeout(5000); // vite may reload once after re-optimising deps (a lost context = a white canvas)
await page.waitForSelector('body[data-done="1"]', { timeout: 60000 });
await page.waitForTimeout(1000);
await page.screenshot({ path: out, fullPage: true });
console.log('errors', errors.length, errors.slice(0, 3));
await browser.close();
