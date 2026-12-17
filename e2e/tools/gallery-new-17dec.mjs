// Style check 17 Dec: the new inn furniture in the dev model gallery (client/three-models.html?only=...), 1280 x 720.
// node e2e/tools/gallery-new-17dec.mjs <port> <ids> <name>  -> docs/art-sheets/beach-style-17dec/gallery-<name>.png
import { chromium } from 'playwright';
const [port = '5391', ids = '', name = 'inn'] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const page = await b.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://localhost:${port}/three-models.html?only=${ids}`, { timeout: 240000, waitUntil: 'domcontentloaded' });
await page.waitForTimeout(12000);
await page.screenshot({ path: `docs/art-sheets/beach-style-17dec/gallery-${name}.png` });
await b.close();
