// THUMBS 3D sheet: old furniture picture vs the 3D model thumbnail (64 / 96 px) for 12 pieces, from the dev page three-thumbs.html.
// Usage: node e2e/tools/thumbs3d-shot.mjs <out.png> [port]   (needs `npx vite --port <port>` in client/; default 5391)
import { chromium } from 'playwright';
const out = process.argv[2] ?? 'docs/art-sheets/thumbs3d-r1.png';
const port = process.argv[3] ?? '5391';
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1120, height: 560 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`http://localhost:${port}/three-thumbs.html`);
await page.waitForFunction(() => globalThis.__thumbs, null, { timeout: 60000 });
await page.waitForTimeout(500);
console.log('stats', JSON.stringify(await page.evaluate(() => globalThis.__thumbs)));
await page.screenshot({ path: out, fullPage: true });
console.log('saved', out, 'errors', errors.length, errors.slice(0, 3).join(' | '));
await browser.close();
