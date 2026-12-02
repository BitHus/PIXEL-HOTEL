// Round 6 viewer: node art-src/ui-icons/r6view.mjs <out.png> <a.png> <b.png> ...
// Each icon is shown at 1x, at 24 px (nearest, like the HUD) and at 4x, on the HUD's dark round-button colour.
import fs from 'fs';
import { PNG } from 'pngjs';
const [out, ...files] = process.argv.slice(2);
const K = 4, COLW = 32 * K + 24 + 32 + 24 + 16, ROWH = 32 * K + 12;
const W = COLW * Math.min(files.length, 4) + 8, H = ROWH * Math.ceil(files.length / 4) + 8;
const img = new PNG({ width: W, height: H });
for (let i = 0; i < img.data.length; i += 4) img.data.set([0x26, 0x2b, 0x44, 255], i);
const blit = (p, ox, oy, size) => {
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const sx = Math.floor((x * p.width) / size), sy = Math.floor((y * p.height) / size);
    const o = (sy * p.width + sx) * 4; if (p.data[o + 3] < 128) continue;
    img.data.set([p.data[o], p.data[o + 1], p.data[o + 2], 255], ((oy + y) * W + ox + x) * 4);
  }
};
files.forEach((f, i) => {
  const p = PNG.sync.read(fs.readFileSync(f));
  const ox = (i % 4) * COLW + 8, oy = Math.floor(i / 4) * ROWH + 8;
  blit(p, ox, oy, 32); blit(p, ox + 40, oy, 24); blit(p, ox + 72, oy, 32 * K);
});
fs.writeFileSync(out, PNG.sync.write(img));
console.log(out, W, H);
