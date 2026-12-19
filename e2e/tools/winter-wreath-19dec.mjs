// TESTER 19 DEC: does the Midwinter wreath on your tavern's door read on the square? Town preview page, day + night, play zoom 1 and 1.3.
// node e2e/tools/winter-wreath-19dec.mjs [port=5391] [tag=before]  -> docs/art-sheets/winter-land-19dec/<tag>-wreath-*.png
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const port = process.argv[2] ?? '5391';
const tag = process.argv[3] ?? 'before';
const out = 'docs/art-sheets/winter-land-19dec';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const p = await browser.newPage({ viewport: { width: 412, height: 915 } });
for (const [n, zoom, night, at, yaw] of [['day-z1', 1, 0, '36,5', 45], ['night-z13', 1.3, 1, '36,5', 45], ['front-z13', 1.3, 1, '36,4', 0], ['near-z13', 1.3, 0, '36,3', 30]]) {
  await p.goto(`http://localhost:${port}/three-town.html?at=${at}&yaw=${yaw}&zoom=${zoom}&season=midwinter${night ? '&night=1' : ''}`);
  await p.waitForFunction(() => document.title === 'town-ready', null, { timeout: 120000 });
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${out}/${tag}-wreath-${n}.png` });
}
await browser.close();
