// Clothing on the doll, one row per id (front, side, back or poses), for looking at the shape from close by.
//   node e2e/tools/clothes-sheet.mjs <port> <out.png> --ids=t_shirt,vest:crimson,kirtle+straw_hat [--slot=top] [--yaws=0,90,180]
//     [--doll=A] (another doll than the game's) [--pitch=12] [--poses=idle,walk,sit,chop] [--cols=3] [--w=200] [--h=250] [--span=1.6] [--cy=0.62] [--bg=#f2f2f3] [--each=dir]
// Needs `npx vite --port <port>` in client/. ONE headless browser on the GPU; it closes itself.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const opt = (k, d = '') => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const [port, out] = args.filter((a) => !a.startsWith('--'));
const clothing = JSON.parse(fs.readFileSync('shared/data/clothing.json', 'utf8'));
const list = Object.values(clothing);
const slot = opt('slot');
const ids = slot ? list.filter((c) => slot.split(',').includes(c.slot)).map((c) => c.id) : opt('ids').split(',');
const pitch = Number(opt('pitch', '12'));
const yaws = opt('yaws', '0,90,180').split(',').map(Number);
const poses = opt('poses', 'idle').split(',');
const views = poses.flatMap((pose) => yaws.map((yaw) => ({ yaw, pitch, pose })));
const cell = [Number(opt('w', '200')), Number(opt('h', '250'))];
const cols = Number(opt('cols', '3'));
const bg = opt('bg', '#f2f2f3');
const here = path.dirname(fileURLToPath(import.meta.url)).replace(/\\/g, '/');
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('page error', String(e)));
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && /avatar|error/i.test(m.text()) && console.log(m.text()));
await page.goto(`http://localhost:${port}/three-avatars.html?rows=none${opt('doll') && `&doll=${opt('doll')}`}`);
const urls = [];
for (let i = 0; i < ids.length; i += 12) {
  urls.push(...await page.evaluate(async ([mod, ...a]) => (await import(mod)).draw(...a), [`/@fs/${here}/clothes-sheet-page.ts`, ids.slice(i, i + 12), views, cell, Number(opt('span', '1.6')), bg, Number(opt('cy', '0.62'))]));
}
await browser.close();
const tw = cell[0] * views.length;
const th = cell[1] + 20;
const rows = Math.ceil(ids.length / cols);
const parts = [];
for (const [i, url] of urls.entries()) {
  const png = Buffer.from(url.split(',')[1], 'base64');
  if (opt('each')) {
    fs.mkdirSync(opt('each'), { recursive: true });
    fs.writeFileSync(`${opt('each')}/${ids[i].replace(/[:+]/g, '_')}.png`, png);
  }
  const left = (i % cols) * (tw + 8);
  const top = Math.floor(i / cols) * th;
  parts.push({ input: png, left, top });
  parts.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${tw}" height="20"><text x="${tw / 2}" y="15" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="14" fill="#3e2731">${ids[i]}</text></svg>`), left, top: top + cell[1] });
}
await sharp({ create: { width: cols * (tw + 8), height: rows * th, channels: 4, background: bg } }).composite(parts).png().toFile(out);
console.log(out, ids.length);
