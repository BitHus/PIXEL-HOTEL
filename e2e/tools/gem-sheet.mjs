// GEM BLOCKS 19 DEC sheet: shoots the dev gallery (client/three-gems.html, three/blocks/gemGallery.ts) into docs/art-sheets/gem-blocks-19dec/.
// Usage: node e2e/tools/gem-sheet.mjs [port] [rank]   (needs `npx vite --port <port>` in client/; default 5394, rank ultra_rare)
// Writes gem-sheet-<rank>-t<t>.png for a few frozen clock times (t picks where the shimmer band sits) and gem-sheet-<rank>-reduced.png.
import fs from 'fs';
import { chromium } from 'playwright';

const [port = '5394', rank = 'ultra_rare'] = process.argv.slice(2);
const OUT = 'docs/art-sheets/gem-blocks-19dec';
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1040, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
for (const [name, query] of [['t0.5', 't=0.5'], ['t2.1', 't=2.1'], ['t3.3', 't=3.3'], ['reduced', 't=0.5&reduced=1']]) {
  await page.goto(`http://localhost:${port}/three-gems.html?rank=${rank}&${query}`);
  await page.waitForFunction(() => globalThis.__gemGallery?.ready, null, { timeout: 90000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/gem-sheet-${rank}-${name}.png`, fullPage: true });
  console.log('wrote', `${OUT}/gem-sheet-${rank}-${name}.png`);
}
await browser.close();
if (errors.length) console.log('page errors', errors.slice(0, 3).join(' | '));
