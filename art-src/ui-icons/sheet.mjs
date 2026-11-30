// Contact sheet of the HUD icon set: per icon 4x, then 2x and 1x on the 52 px dark HUD disc over a room-ish backdrop.
// node art-src/ui-icons/sheet.mjs <iconDir> <out.png>
import fs from 'fs';
import path from 'path';
import { PNG } from 'pngjs';

const [dir = 'client/src/assets/ui/icons', out = 'sheet.png'] = process.argv.slice(2);
const NAMES = ['worlds', 'catalog', 'build', 'more', 'bag', 'gem', 'gold', 'sign_open', 'sign_shut',
  'quest', 'skills', 'journal', 'packs', 'workshop', 'avatar', 'firststeps', 'settings', 'run_potion', 'run_food', 'run_leave'];
const COL = 140, ROW = 20 + 132 + 128 + 76, COLS = 10;
const rows = Math.ceil(NAMES.length / COLS);
const W = COL * COLS, H = ROW * rows;
const img = new PNG({ width: W, height: H });
const put = (x, y, r, g, b, a = 1) => {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const o = (y * W + x) * 4;
  img.data[o] = Math.round(img.data[o] * (1 - a) + r * a); img.data[o + 1] = Math.round(img.data[o + 1] * (1 - a) + g * a); img.data[o + 2] = Math.round(img.data[o + 2] * (1 - a) + b * a); img.data[o + 3] = 255;
};
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) put(x, y, 0x26, 0x2b, 0x44); // dark panel
const disc = (cx, cy, d) => { // a room-ish warm backdrop square, then the HUD disc rgba(24,20,37,0.85)
  for (let y = -d / 2 - 6; y < d / 2 + 6; y++) for (let x = -d / 2 - 6; x < d / 2 + 6; x++) put(cx + x, cy + y, 0x73, 0x3e, 0x39);
  for (let y = -d / 2; y < d / 2; y++) for (let x = -d / 2; x < d / 2; x++) if ((x + 0.5) ** 2 + (y + 0.5) ** 2 <= (d / 2) ** 2) put(cx + x, cy + y, 24, 20, 37, 0.85);
};
const blit = (p, ox, oy, k) => {
  for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) {
    const o = (y * p.width + x) * 4, a = p.data[o + 3] / 255;
    if (!a) continue;
    for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) put(ox + x * k + i, oy + y * k + j, p.data[o], p.data[o + 1], p.data[o + 2], a);
  }
};
NAMES.forEach((n, i) => {
  const f = path.join(dir, `${n}.png`);
  if (!fs.existsSync(f)) return;
  const p = PNG.sync.read(fs.readFileSync(f));
  const x0 = (i % COLS) * COL, y0 = Math.floor(i / COLS) * ROW;
  blit(p, x0 + 6, y0 + 20, 4);
  disc(x0 + 70, y0 + 152 + 64, 104); blit(p, x0 + 70 - 32, y0 + 152 + 64 - 32, 2);
  disc(x0 + 70, y0 + 280 + 36, 52); blit(p, x0 + 70 - 16, y0 + 280 + 36 - 16, 1);
});
fs.writeFileSync(out, PNG.sync.write(img));
console.log('sheet', out, W, 'x', H, NAMES.join(' '));
