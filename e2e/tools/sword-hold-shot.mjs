// FIXLIST S-4: the held tools gallery (three-avatars.html?rows=tools): sword idle + walking next to the other tools.
// node e2e/tools/sword-hold-shot.mjs <port> <out.png> [query]
import { chromium } from 'playwright';
const port = process.argv[2] ?? '5847';
const out = process.argv[3] ?? 'test-results/sword-hold.png';
const q = process.argv[4] ?? 'rows=tools';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1100, height: 1300 } });
page.on('pageerror', (e) => console.log('pageerror', String(e)));
await page.goto(`http://localhost:${port}/three-avatars.html?${q}`);
await page.waitForTimeout(5000);
await page.screenshot({ path: out });
console.log('shot', out);
await browser.close();
