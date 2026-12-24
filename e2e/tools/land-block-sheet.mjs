// CONTACT SHEET of every block on the land with its bag icon (client/three-landblocks.html): node e2e/tools/land-block-sheet.mjs <port> <outPrefix> [ids] [yaw] [wall]
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
const [port, out, ids = '', yaw = '0'] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await b.newPage();
page.on('pageerror', (e) => console.log('error', String(e).slice(0, 300)));
await page.goto(`http://127.0.0.1:${port}/three-landblocks.html?yaw=${yaw}${ids ? `&ids=${ids}` : ''}${process.argv[6] ? '&wall=1' : ''}`);
await page.waitForFunction(() => globalThis.__landSheet, null, { timeout: 200000 });
const pages = await page.evaluate(() => globalThis.__landSheet);
pages.forEach((p, i) => writeFileSync(`${out}-${i + 1}.png`, Buffer.from(p.png.split(',')[1], 'base64')));
console.log(pages.length, 'pages');
await b.close();
