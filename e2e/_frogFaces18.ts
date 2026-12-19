// Renders the guide frog's pixel face (game/guideFaceArt.ts) for the sheet: rows = hat styles, columns = moods, 6x. npx tsx e2e/_frogFaces18.ts <out.png>
import sharp from 'sharp';
import { paletteColor } from '../shared/src/palette.ts';
import { faceGrid, TONE, type FaceMood } from '../client/src/three/game/guideFaceArt.ts';

const S = 6;
const moods: FaceMood[] = ['idle', 'blink', 'talk', 'happy', 'oops'];
const styles = ['lamp', 'wizard', 'keeper'] as const;
const h = Math.max(...styles.map((s) => faceGrid('idle', 0, s).length));
const cellW = 26 * S;
const cellH = (h + 3) * S;
const W = cellW * moods.length;
const H = cellH * styles.length;
const buf = Buffer.alloc(W * H * 4);
for (let i = 0; i < W * H; i++) buf.set([38, 43, 68, 255], i * 4);
styles.forEach((st, r) => moods.forEach((m, c) => {
  const g = faceGrid(m, 0, st);
  const oy = r * cellH + (h - g.length + 1) * S;
  g.forEach((row, y) => [...row].forEach((ch, x) => {
    const t = TONE[ch];
    if (!t) return;
    const hx = paletteColor(t);
    const rgb = [1, 3, 5].map((k) => parseInt(hx.slice(k, k + 2), 16));
    for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++) buf.set([...rgb, 255], ((oy + y * S + dy) * W + c * cellW + 2 * S + x * S + dx) * 4);
  }));
}));
await sharp(buf, { raw: { width: W, height: H, channels: 4 } }).png().toFile(process.argv[2] ?? 'faces.png');
