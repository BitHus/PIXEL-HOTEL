// Trees, plants, crops and street pieces close by, for a look at the shape from all sides (24 Dec sheets plants, trees-bushes, street).
//   node e2e/tools/plants-sheet.mjs <port> <out.png> --ids=tree:oak:full,wood:round,town:well,street:lampPost,crop:turnip:full [--yaws=0,90,180,270]
//     [--pitch=18] [--cols=2] [--w=200] [--h=200] [--span=0 (0 = fit)] [--bg=#f2f2f3] [--each=dir]
// Needs `npx vite --port <port>` in client/. One headless browser on the GPU; it closes itself.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const opt = (k, d = '') => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const [port, out] = args.filter((a) => !a.startsWith('--'));
const ids = opt('ids').split(',');
const yaws = opt('yaws', '0,90,180,270').split(',').map(Number);
const cell = [Number(opt('w', '200')), Number(opt('h', '200'))];
const cols = Number(opt('cols', '2'));
const bg = opt('bg', '#f2f2f3');
const here = path.dirname(fileURLToPath(import.meta.url)).replace(/\\/g, '/');
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('page error', String(e)));
  page.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 400)));
  await page.goto(`http://localhost:${port}/three-avatars.html?rows=none`);
  const tiles = await page.evaluate(async ([mod, ...a]) => (await import(mod)).draw(...a), [`/@fs/${here}/plants-sheet-page.ts`, ids, yaws, Number(opt('pitch', '18')), cell, Number(opt('span', '0')), bg]);
  const [tw, th] = [cell[0] * yaws.length, cell[1] + 20];
  const parts = tiles.flatMap(({ url, tris }, i) => {
    const png = Buffer.from(url.split(',')[1], 'base64');
    if (opt('each')) {
      fs.mkdirSync(opt('each'), { recursive: true });
      fs.writeFileSync(`${opt('each')}/${ids[i].replace(/:/g, '_')}.png`, png);
    }
    const [left, top] = [(i % cols) * (tw + 8), Math.floor(i / cols) * th];
    return [{ input: png, left, top }, { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${tw}" height="20"><text x="${tw / 2}" y="15" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="13" fill="#3e2731">${ids[i]} (${tris})</text></svg>`), left, top: top + cell[1] }];
  });
  await sharp({ create: { width: cols * (tw + 8), height: Math.ceil(ids.length / cols) * th, channels: 4, background: bg } }).composite(parts).png().toFile(out);
  console.log(out, ids.length);
} finally {
  await browser.close();
}
