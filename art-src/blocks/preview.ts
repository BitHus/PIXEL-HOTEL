// Contact sheet of faces: tsx art-src/blocks/preview.ts <out.png> [ids]  (each block: a 2 x 2 wall of its side, and its top)
import sharp from 'sharp';
import { allBlockIds, blockLook } from '../../client/src/three/blocks/blockLooks.ts';
import { formOf } from '../../shared/src/index.ts';
import { faceTiles } from '../../client/src/three/blocks/faceVariants.ts';
import { drawFace, N } from './facePatterns.ts';
const [out, only] = process.argv.slice(2);
const seen = new Set<string>();
const ids = only ? only.split(',') : allBlockIds().filter((id) => !formOf(id) || !seen.add(id));
const COLS = 8, T = N / 2, W = T * 3 + 12, H = T * 2 + 26;
const rows = Math.ceil(ids.length / COLS);
const parts: sharp.OverlayOptions[] = [];
for (const [i, id] of ids.entries()) {
  const x = (i % COLS) * W, y = Math.floor(i / COLS) * H;
  const n = faceTiles(id, 'side')?.length ?? 1;
  const all: [boolean, number, number[][]][] = n > 1 ? [...Array.from({ length: Math.min(n, 5) }, (_, k): [boolean, number, number[][]] => [false, k, [[k % 3, k > 2 ? 1 : 0]]]), [true, 0, [[2, 1]]]] : [[false, 0, [[0, 0], [1, 0], [0, 1], [1, 1]]], [true, 0, [[2, 0]]]];
  for (const [top, k, at] of all) {
    const r = drawFace(blockLook(id), id, top, k);
    const b = await sharp(Buffer.from(r.rgb.map((v) => Math.round(v * 255))), { raw: { width: N, height: N, channels: 3 } }).resize(T, T).png().toBuffer();
    for (const [dx, dy] of at) parts.push({ input: b, left: x + dx! * T + (top ? 6 : 0), top: y + dy! * T });
  }
  parts.push({ input: Buffer.from(`<svg width="${W}" height="22"><text x="2" y="16" font-size="15" font-family="Arial" fill="#fff">${id}</text></svg>`), left: x, top: y + T * 2 + 2 });
}
await sharp({ create: { width: COLS * W, height: rows * H, channels: 3, background: '#30364f' } }).composite(parts).png().toFile(out!);
