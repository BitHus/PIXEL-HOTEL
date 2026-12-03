// Doll polish r2: gallery rows per variant. node e2e/tools/doll4.mjs <outdir> <tag> <variants,> <rows,>  (ONE browser)
import { chromium } from 'playwright';
const [out, tag, vs = 'A,C', rs = 'hair,hat,top,bottoms,outer,role,pose,dolls'] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 1900, height: 340 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
for (const v of vs.split(',')) {
  for (const rows of rs.split(',')) {
    const cx = rows === 'pose' ? 7.5 : rows === 'role' ? 9 : rows === 'scene' ? 5.5 : rows === 'outer' ? 2 : 8.5;
    await page.goto(`http://localhost:5391/three-avatars.html?doll=${v}&rows=${rows}&zoom=100&cx=${cx}&cz=0&yaw=18&pitch=24&guest=${process.env.G ?? 6}`);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/${tag}-${v}-${rows}.png` });
  }
}
console.log('errors', errors.length, errors.slice(0, 3));
await browser.close();
