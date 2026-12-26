// The trees beside their drawing (25 Dec, Bladen/winterbomen.png), in its six views, with triangles, size and the share that stays green under snow.
//   node e2e/tools/tree-sheet.mjs <port> <out.png> [--ids=town:oak,town:pine] [--sheet=C:/.../winterbomen.png] [--clay=1]      (needs `npx vite --port <port>` in client/)
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';
import { chromium } from 'playwright';
const args = process.argv.slice(2);
const opt = (k, d = '') => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const [port, out] = args.filter((a) => !a.startsWith('--'));
const ids = opt('ids', 'town:oak,town:pine,town:birch,town:bush').split(',');
const ROWS = { oak: [52, 264], pine: [270, 460], birch: [466, 657], bush: [662, 786] };
const COLS = [[284, 494], [498, 669], [673, 867], [871, 1073], [1077, 1281], [1290, 1530]];
const cell = [240, 240];
const here = path.dirname(fileURLToPath(import.meta.url)).replace(/\\/g, '/');
const b = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await b.newPage();
page.on('pageerror', (e) => console.log('page error', String(e)));
page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 600)); });
await page.goto(`http://localhost:${port}/three-avatars.html?rows=none`);
const rows = await page.evaluate(async ([m, ...a]) => (await import(m)).draw(...a), [`/@fs/${here}/tree-sheet-page.ts`, ids, cell, Number(opt('span', '3.4')), opt('clay') === '1']);
await b.close();
const parts = [];
let top = 0;
const label = (t) => Buffer.from(`<svg width="${cell[0] * 6}" height="18"><text x="4" y="13" font-family="Arial" font-size="13">${t}</text></svg>`);
for (const [i, id] of ids.entries()) {
  const kind = { round: 'oak', spruce: 'pine' }[id.split(':')[1]] ?? id.split(':')[1];
  if (opt('sheet') && ROWS[kind] && ids.findIndex((o) => o.split(':')[1] === id.split(':')[1]) === i) {
    const [y0, y1] = ROWS[kind];
    parts.push({ input: label(`blad: ${kind}`), left: 0, top });
    for (const [k, [x0, x1]] of COLS.entries()) parts.push({ input: await sharp(opt('sheet')).extract({ left: x0, top: y0, width: x1 - x0, height: y1 - y0 }).resize(cell[0], cell[1], { fit: 'contain', background: '#fff' }).toBuffer(), left: k * cell[0], top: top + 18 });
    top += cell[1] + 18;
  }
  const r = rows[i];
  const t = `${id}: ${r.tris} driehoeken, ${r.size}, groen van boven ${Math.round(r.green * 100)}%`;
  console.log(t);
  parts.push({ input: label(`${opt('name', 'spel')} ${t}`), left: 0, top }, { input: Buffer.from(r.url.split(',')[1], 'base64'), left: 0, top: top + 18 });
  top += cell[1] + 18;
}
await sharp({ create: { width: cell[0] * 6, height: top, channels: 3, background: '#fff' } }).composite(parts).png().toFile(out);
