// Composes labelled contact sheets from tiles. Usage: node e2e/tools/furn-sheet.mjs <out.png> <cols> <dirA> [dirB] [id,id,...]
// With dirB each cell is a before | after pair.
import sharp from 'sharp';
import fs from 'node:fs';
const [, , outPng, colsArg, dirA, dirB0, idsArg0] = process.argv;
const dirB = dirB0 && dirB0 !== '-' ? dirB0 : null;
const ids = idsArg0 ? idsArg0.split(',') : fs.readdirSync(dirA).filter((f) => f.endsWith('.png')).map((f) => f.slice(0, -4));
const T = Number(process.env.TILE ?? 300), L = 22, cols = Number(colsArg), cw = dirB ? T * 2 + 4 : T, pad = 6;
const rows = Math.ceil(ids.length / cols);
const W = cols * (cw + pad) + pad, H = rows * (T + L + pad) + pad;
const comps = [];
ids.forEach((id, i) => {
  const x = pad + (i % cols) * (cw + pad), y = pad + Math.floor(i / cols) * (T + L + pad);
  if (fs.existsSync(`${dirA}/${id}.png`)) comps.push({ input: `${dirA}/${id}.png`, left: x, top: y + L });
  if (dirB && fs.existsSync(`${dirB}/${id}.png`)) comps.push({ input: `${dirB}/${id}.png`, left: x + T + 4, top: y + L });
  const label = dirB ? `${id}   (before | after)` : id;
  comps.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${cw}" height="${L}"><text x="4" y="16" font-family="Arial" font-size="15" font-weight="bold" fill="#fff6e0">${label}</text></svg>`), left: x, top: y });
});
await sharp({ create: { width: W, height: H, channels: 3, background: '#181425' } }).composite(comps).png().toFile(outPng);
console.log(outPng, W, H, ids.length);
