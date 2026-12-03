// A1 PWA icons: node tools/gen-pwa-icons.mjs
// Builds client/public/icons/icon-192.png, icon-512.png and icon-maskable-512.png from the baked barrel (FAVICON F6,
// client/src/assets/favicon/apple-touch-icon.png, 180 x 180 on the palette 'outline' colour). Whole-number nearest-neighbour
// scaling only (never smoothing): the art is copied 1x / 3x / 2x and centred on a canvas of its own background colour.
// - 192 'any': 1x, centred (6 px of background all round).
// - 512 'any': 3x (540), the middle 512 kept (only background is cut: the barrel sits well inside).
// - 512 'maskable': 2x (360), centred, so the whole barrel stays inside the safe zone (a centred circle of 80% = 409 px).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = PNG.sync.read(fs.readFileSync(path.join(root, 'client/src/assets/favicon/apple-touch-icon.png')));
const outDir = path.join(root, 'client/public/icons');
fs.mkdirSync(outDir, { recursive: true });

/** The source scaled by a whole factor, centred on a size x size canvas filled with the source's corner colour (cut where it is larger). */
function icon(size, scale) {
  const out = new PNG({ width: size, height: size });
  const off = Math.round((size - src.width * scale) / 2);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sx = Math.floor((x - off) / scale);
      const sy = Math.floor((y - off) / scale);
      const inside = sx >= 0 && sy >= 0 && sx < src.width && sy < src.height;
      const s = inside ? (sy * src.width + sx) * 4 : 0; // outside: the corner pixel = the background
      const d = (y * size + x) * 4;
      out.data[d] = src.data[s];
      out.data[d + 1] = src.data[s + 1];
      out.data[d + 2] = src.data[s + 2];
      out.data[d + 3] = 255;
    }
  }
  return PNG.sync.write(out);
}

for (const [name, size, scale] of [['icon-192.png', 192, 1], ['icon-512.png', 512, 3], ['icon-maskable-512.png', 512, 2]]) {
  fs.writeFileSync(path.join(outDir, name), icon(size, scale));
  console.log(`wrote client/public/icons/${name} (${size} px, art x${scale})`);
}
