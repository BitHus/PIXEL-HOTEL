// Doll sheet: gallery shots per variant. node e2e/_doll1.mjs <outdir>
import { chromium } from 'playwright';
const out = process.argv[2];
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 1500, height: 330 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
for (const v of ['off', 'A', 'B', 'C']) {
  for (const [rows, cx] of [['dolls', 6], ['pose', 7.5]]) {
    await page.goto(`http://localhost:5391/three-avatars.html?doll=${v}&rows=${rows}&zoom=108&cx=${cx}&cz=0&yaw=18&pitch=24&guest=6`);
    await page.waitForTimeout(3000);
    await page.screenshot({ path: `${out}/gal-${v}-${rows}.png` });
  }
}
console.log('errors', errors.length, errors.slice(0, 3));
await browser.close();
