// THE LEAF ATLAS for the game: the PNG of build_trees.py (or the last lossless leaves.webp) as a small webp.
//   node art-src/blender/leaves-webp.mjs <leaves.png> [quality 92]
// Lossy colours bleed inside a 16 px block, and models without uv read the corner texel: so the corner block is made plain white first, and
// the file is refused when the corner does not come back pure white (every plain model on the tree material would get a tint).
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';

const [, , from, q = '92'] = process.argv;
const out = fileURLToPath(new URL('../../client/src/assets/models/leaves.webp', import.meta.url));
const { data, info } = await sharp(from).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const C = info.channels;
for (let y = 0; y < 16; y++) data.fill(255, y * info.width * C, (y * info.width + 16) * C);
const webp = await sharp(data, { raw: info }).webp({ quality: Number(q), smartSubsample: true, exact: true, effort: 6 }).toBuffer();
const back = await sharp(webp).removeAlpha().raw().toBuffer();
let worst = 255;
for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) for (let c = 0; c < 3; c++) worst = Math.min(worst, back[(y * info.width + x) * C + c]);
let sum = 0;
for (let i = 0; i < data.length; i++) sum += Math.abs(data[i] - back[i]);
console.log(`${webp.length} bytes, mean difference ${(sum / data.length).toFixed(2)} of 255, darkest corner value ${worst}`);
if (worst < 255) throw new Error('the corner is not pure white: not written');
writeFileSync(out, webp);
