// THE THREE BONE WALLS (29 Dec, picked by the owner): a catacomb row of skulls on stacked bones, a dado of upright long bones, and big stones with a skull
// in a niche. The bones are drawn once on a sheet and kept as small pixel parts (boneParts.json, made by art-src/bone-wall/bake.py); here they are laid
// on the wall. 96 px a unit, a sheet of 384 px over 4 x 4 units, the bottom row = the floor line.
// stylePaints.ts and this file import each other: only functions here, nothing runs while loading.
import parts from './boneParts.json';
import { lime, list, type Paint, pick, type RGB, rgb, Sheet, slab, top } from './stylePaints.ts';

type G = Parameters<Paint>[0];
type Part = Exclude<keyof typeof parts, 'tones'>;

/** Lays a part with its middle on cx, standing `foot` px over the floor line; dim < 1 = deep in the wall, towards the dark. */
function lay(s: Sheet, kind: Part, i: number, cx: number, foot: number, dim = 1, flip = false): void {
  const rows = parts[kind][i]!;
  const w = rows[0]!.length;
  const hole = rgb('#342a34');
  const tones = parts.tones.map((t): RGB => { const c = rgb(t); return [0, 1, 2].map((j) => Math.round(c[j]! * dim + hole[j]! * (1 - dim))) as unknown as RGB; });
  const x0 = Math.round(cx - w / 2);
  rows.forEach((row, y) => {
    for (let x = 0; x < w; x++) {
      const ch = row.charCodeAt(flip ? w - 1 - x : x);
      if (ch !== 46) s.put(x0 + x, s.n - foot - rows.length + y, tones[ch > 96 ? ch - 71 : ch > 64 ? ch - 65 : ch + 4]!);
    }
  });
}
const dark = (s: Sheet, high: number): void => s.rect(0, s.n - high, s.n, high, rgb('#342a34'));

/** A catacomb: skulls in a row on stacked bone ends, quiet plaster over them. */
export function catacomb(g: G, _r: () => number, _c: unknown, n: number): void {
  const s = new Sheet(n);
  lime(s, rgb('#dcd6cd'), 0, 12, 0.03);
  dark(s, 92);
  for (const [foot, off] of [[26, 12], [42, 0], [58, 12]] as const) for (let i = 0; i < 16; i++) lay(s, 'deepEnd', (i * 5 + foot) % 8, i * 24 + off, foot, 0.42);
  for (let i = 0; i < 16; i++) lay(s, 'end', (i * 3) % 8, i * 24, 9);
  for (let i = 0; i < 16; i++) lay(s, 'end', (i * 5 + 1) % 8, i * 24 + 12, 73);
  [0, 3, 2, 1, 4, 2, 3, 0, 1].forEach((k, i) => lay(s, 'skull', k, ((i + 0.5) * n) / 9, 24));
  s.draw(g);
}

/** Long bones standing side by side as a dado, others in the dark behind them. */
export function boneDado(g: G, _r: () => number, _c: unknown, n: number): void {
  const s = new Sheet(n);
  lime(s, rgb('#dcd6cd'), 0, 12, 0.03);
  dark(s, 92);
  for (let i = 0; i < 12; i++) lay(s, 'long', (i * 2 + 1) % 5, i * 32 + 16, 9, 0.42);
  for (let i = 0; i < 12; i++) lay(s, 'long', (i * 3) % 5, i * 32, 9, 1, i % 2 === 1);
  s.draw(g);
}

/** Big stones, and in every second unit an arch of cut stones round a skull on three bones. */
export function skullNiche(g: G, _r: () => number, _c: unknown, n: number): void {
  const s = new Sheet(n, rgb('#8d8a96'));
  const stone = list('#c3c2ca #cbcad0 #bab9c4 #c6bfc4');
  for (let r = 0; r < 4; r++) for (let i = 0; i < 3; i++) slab(s, i * 128 + (r % 2) * 64 + 2, top(n, r * 68 + 72), 124, 64, pick(stone, i, r, 9), i + r * 9 + 2000, { round: 6, rough: 2, cloud: 0.03, rim: 0.12 });
  const [hole, back, rim] = [rgb('#342a34'), rgb('#4a3e4a'), rgb('#ceccd4')];
  for (let k = 0; k < 2; k++) {
    const cx = 64 + k * 192;
    for (let y = 6; y < 98; y++) for (let x = -54; x < 55; x++) {
      const up = Math.max(0, y - 40);
      const far = up ? Math.hypot(x, up) : Math.abs(x);
      if (far > 52) continue;
      if (far <= 42) { s.put(cx + x, top(n, y), x > -24 && up < 26 && far < 36 ? back : hole); continue; }
      const turn = up ? Math.atan2(up, x) * 52 : y;
      s.put(cx + x, top(n, y), rim, far < 43.5 ? 0.62 : turn % 20.4 < 1.6 ? 0.72 : far > 50.5 && x < 20 ? 1.4 : 1);
    }
    [-29, 0, 29].forEach((x, j) => lay(s, 'bigEnd', (j * 3 + k) % 8, cx + x, 7));
    lay(s, 'bigSkull', k, cx, 21);
  }
  s.draw(g);
}
