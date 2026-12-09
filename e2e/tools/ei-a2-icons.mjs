// EI-A2 icon sheet: for each clothing id, the shipped 32 px bag icon (x4, nearest) next to a fresh bake (128 + its 32 x4).
//   node e2e/tools/ei-a2-icons.mjs <out.png> [before-dir]   (bake first: node e2e/tools/icon-bake.mjs --set=clothes <port>)
// before-dir (optional) = a folder of older 32 px <id>.png (default: the shipped client/src/assets/sprites/icons).
import fs from 'fs';
import sharp from 'sharp';

const [out, beforeDir = 'client/src/assets/sprites/icons'] = process.argv.slice(2);
const IDS = [
  'bedroll_pack', 'short_cape', 'moth_wings', 'tankard', 'hand_lantern', 'orb_staff', 'spectacles', 'clogs', 'pointed_shoes', 'poncho', 'bell_skirt',
  'long_scarf', 'ruff', 'pointed_hat', 'hoodie', 'jerkin', 'kilt', 'breeches', 'wayfarer_cloak', 'moonweave', 'ember_robe',
];
const BAKE = 'art-src/ui-icons/charms-r1';
const CELL = 140;
const COLS = 7;
const rows = Math.ceil(IDS.length / COLS);
const H = 22 + 3 * 136;
const parts = [];
const label = (s, w, size = 13) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="20"><text x="4" y="15" font-family="sans-serif" font-weight="700" font-size="${size}" fill="#ead4aa">${s}</text></svg>`);
for (const [i, id] of IDS.entries()) {
  const x = (i % COLS) * CELL;
  const y = Math.floor(i / COLS) * (H + 8);
  parts.push({ input: label(id, CELL), left: x, top: y });
  const before = `${beforeDir}/${id}.png`;
  if (fs.existsSync(before)) parts.push({ input: await sharp(before).resize(128, 128, { kernel: 'nearest' }).toBuffer(), left: x + 4, top: y + 22 });
  const big = `${BAKE}/sprites__icons__${id}-128.png`;
  if (fs.existsSync(big)) parts.push({ input: await sharp(big).resize(128, 128).toBuffer(), left: x + 4, top: y + 22 + 136 });
  const small = `${BAKE}/sprites__icons__${id}-32.png`;
  if (fs.existsSync(small)) parts.push({ input: await sharp(small).resize(128, 128, { kernel: 'nearest' }).toBuffer(), left: x + 4, top: y + 22 + 272 });
}
await sharp({ create: { width: COLS * CELL, height: rows * (H + 8), channels: 4, background: '#262b44' } }).composite(parts).png().toFile(out);
console.log('icon sheet', out, '(rows per id: shipped 32 x4 | new 128 | new 32 x4)');
