// DEV: contact sheet of the BIG-TOWN-0 hanging stall signs (stallEmblems.ts): every stall open (top row) and covered (bottom row), plus a
// 1:1 strip. Run: npx tsx tools/stall-sign-sheet.ts <out.png> [scale]
import { writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { paletteColor, STALLS, type PaletteName } from '../shared/src/index.ts';
import { SIGN_H, SIGN_W, stallSign } from '../client/src/three/square/stallEmblems.ts';

const out = process.argv[2] ?? 'stall-signs.png';
const S = Number(process.argv[3] ?? 5);
const GAP = 8;
const n = STALLS.length;
const W = n * (SIGN_W * S + GAP) + GAP;
const H = 2 * (SIGN_H * S + GAP) + GAP + SIGN_H + GAP;
const png = new PNG({ width: W, height: H });
const bg = [0x5a, 0x4a, 0x44];
for (let i = 0; i < W * H; i++) png.data.set([...bg, 255], i * 4);
const put = (x: number, y: number, c: PaletteName): void => {
  const h = paletteColor(c);
  png.data.set([1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16)).concat(255), (y * W + x) * 4);
};
STALLS.forEach((s, i) => {
  for (const [row, closed] of [[0, false], [1, true]] as const) {
    const g = stallSign(s.id, s.awning as PaletteName, closed);
    const ox = GAP + i * (SIGN_W * S + GAP);
    const oy = GAP + row * (SIGN_H * S + GAP);
    g.forEach((r, y) => r.forEach((c, x) => { if (c) for (let a = 0; a < S; a++) for (let b = 0; b < S; b++) put(ox + x * S + a, oy + y * S + b, c); }));
  }
  const g = stallSign(s.id, s.awning as PaletteName);
  const ox = GAP + i * (SIGN_W + GAP);
  g.forEach((r, y) => r.forEach((c, x) => { if (c) put(ox + x, 2 * (SIGN_H * S + GAP) + GAP + y, c); }));
});
writeFileSync(out, PNG.sync.write(png));
console.log('wrote', out, W, H);
