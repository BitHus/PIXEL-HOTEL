// Doll r3 faces: gallery close-ups. node e2e/tools/doll8.mjs <outdir> <tag> <rows> [zoom] [w] [h] [extra query]  (ONE browser)
import { chromium } from 'playwright';
const [out, tag, rows = 'dolls', zoom = '100', w = '1900', h = '340', extra = ''] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) }, deviceScaleFactor: Number(process.env.DSF ?? 1) });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(`http://localhost:5391/three-avatars.html?${extra}&rows=${rows}&zoom=${zoom}&yaw=18&pitch=24`);
await page.waitForTimeout(3000);
await page.screenshot({ path: `${out}/${tag}.png` });
console.log('errors', errors.length, errors.slice(0, 3));
await browser.close();
