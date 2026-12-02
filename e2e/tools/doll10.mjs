// Doll r3 polish: gallery shots on the artist's own dev port. node e2e/tools/doll10.mjs <outdir> <tag> <query> [w] [h]  (ONE browser)
import { chromium } from 'playwright';
const [out, tag, query, w = '1600', h = '900'] = process.argv.slice(2);
const port = process.env.PORT ?? '5397';
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
for (const [i, q] of query.split(';;').entries()) {
  await page.goto(`http://localhost:${port}/three-avatars.html?${q}`);
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `${out}/${tag}${i ? '-' + i : ''}.png` });
}
console.log('errors', errors.length, errors.slice(0, 3));
await browser.close();
