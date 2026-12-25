// The crops beside their drawing (25 Dec, Bladen/gewas3d.png): per crop the row of the sheet and under it our model in the same seven views.
//   node e2e/tools/crop-sheet.mjs <port> <out.png> [--sheet=C:/.../gewas3d.png] [--ids=turnip,carrot] [--old=/src/three/blocks/<old copy>.ts] [--clay=1]
// Needs `npx vite --port <port>` in client/. Without --sheet only our models, so any crop id works.
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const opt = (k, d = '') => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const [port, out] = args.filter((a) => !a.startsWith('--'));
/** Where each row of the drawing starts and ends, and the middle of its seven pictures. */
const ROWS = { turnip: [28, 141], carrot: [143, 241], leek: [243, 343], barley: [345, 432], wheat: [434, 527], pumpkin: [529, 623], cabbage: [625, 710], potato: [712, 803], beet: [804, 902], onion: [904, 1016],
  // the second drawing, gewas3d-2.png
  pepper: [30, 141], berry: [143, 241], sunmelon: [243, 343], honey_root: [345, 439], brown_cap: [441, 536], glowcap: [538, 636], parsnip: [638, 729], butter_squash: [731, 823], hedge_plum: [825, 914], emberroot: [916, 1022] };
const MIDDLE = [254, 442, 626, 814, 1065, 1247, 1433];
const STAGES = ['sprout', 'small', 'half', 'full'];
const shots = [...STAGES.map((stage) => ({ stage, yaw: 45, pitch: 32 })), ...[0, 90, 180].map((yaw) => ({ stage: 'full', yaw, pitch: 10 }))];
const ids = opt('ids', Object.keys(ROWS).slice(...(opt('sheet').includes('-2') ? [10] : [0, 10])).join()).split(',');
const cell = [174, 150];
const sheet = opt('sheet');
const here = path.dirname(fileURLToPath(import.meta.url)).replace(/\\/g, '/');
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('page error', String(e)));
  await page.goto(`http://localhost:${port}/three-avatars.html?rows=none`);
  const row = (mod) => page.evaluate(async ([m, ...a]) => (await import(m)).draw(...a), [`/@fs/${here}/crop-sheet-page.ts`, mod, ids, shots, cell, 1.2, 0.27, opt('clay') === '1']);
  const sets = [...(opt('old') ? [await row(opt('old'))] : []), await row('/src/three/blocks/cropModels3d.ts')];
  const w = cell[0] * shots.length;
  const lines = sets.length + (sheet ? 1 : 0);
  const parts = [];
  for (const [i, id] of ids.entries()) {
    const top = i * (lines * cell[1] + 10);
    if (sheet) {
      const [y0, y1] = ROWS[id];
      for (const [k, x] of MIDDLE.entries()) parts.push({ input: await sharp(sheet).extract({ left: x - 68, top: y0, width: 136, height: y1 - y0 }).resize(cell[0], cell[1], { fit: 'contain', background: '#f4f2f0' }).toBuffer(), left: k * cell[0], top });
    }
    sets.forEach((set, k) => parts.push({ input: Buffer.from(set[i].url.split(',')[1], 'base64'), left: 0, top: top + (k + lines - sets.length) * cell[1] }));
    console.log(id, sets.map((s) => s[i].tris.slice(0, 4).join('/')).join('  ->  '));
  }
  await sharp({ create: { width: w, height: ids.length * (lines * cell[1] + 10), channels: 3, background: '#3e2731' } }).composite(parts).png().toFile(out);
} finally {
  await browser.close();
}
