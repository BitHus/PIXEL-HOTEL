// JEWEL HEARTS 19 DEC sheet: shoots the dev gallery in jewel mode (client/three-gems.html?jewels=1, three/blocks/gemGallery.ts) into
// docs/art-sheets/jewel-hearts-19dec/. Usage: node e2e/tools/jewel-hearts-sheet.mjs [port] [suffix]  (needs `npx vite --port <port>` in client/)
import fs from 'fs';
import { chromium } from 'playwright';

const [port = '5395', suffix = ''] = process.argv.slice(2);
const OUT = 'docs/art-sheets/jewel-hearts-19dec';
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1040, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
for (const [name, query] of [['t0.5', 't=0.5'], ['t2.1', 't=2.1'], ['reduced', 't=0.5&reduced=1']]) {
  await page.goto(`http://localhost:${port}/three-gems.html?jewels=1&${query}`);
  await page.waitForFunction(() => globalThis.__gemGallery?.ready, null, { timeout: 90000 });
  await page.waitForTimeout(300);
  const file = `${OUT}/jewel-hearts-${name}${suffix}.png`;
  await page.screenshot({ path: file, fullPage: true });
  console.log('wrote', file);
}
await browser.close();
if (errors.length) console.log('page errors', errors.slice(0, 3).join(' | '));
