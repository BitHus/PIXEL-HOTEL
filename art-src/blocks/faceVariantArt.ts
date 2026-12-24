// The OTHER faces of a block (client/src/three/blocks/faceVariants.ts): signs, carvings, flowers and marks that are a set, not a stamp.
// Every sign is our own. Shapes are distances (positive inside) on x, y in -1..1 of their panel; strokes are lines in the same space.
import { boxD, clamp, Face, fbm, mix, near, rgb, type RGB, seg, sm, tone } from './faceLib.ts';

type P2 = readonly [number, number];
type Line = readonly P2[];
export const strokes = (x: number, y: number, lines: readonly Line[]): number => {
  let d = 9;
  for (const l of lines) for (let i = 0; i + 1 < l.length; i++) d = Math.min(d, seg(x, y, ...(l[i] as [number, number]), ...(l[i + 1] as [number, number])).d);
  return d;
};
const dot = (x: number, y: number): Line => [[x, y], [x + 0.001, y]];

const spiral = (r0: number, step: number, n: number, a0: number): Line => Array.from({ length: n }, (_, i) => { const a = a0 + i * 1.047, r = r0 + i * step; return [Math.cos(a) * r, Math.sin(a) * r] as P2; });
/** Rune stone: five signs for its sides (home, tree, eye, river, moon) and two for its top. */
export const RUNES: readonly (readonly Line[])[] = [
  [spiral(0.26, 0.09, 9, -0.9)],
  [[[0, 0.95], [0, -0.55]], [[-0.62, -0.75], [-0.62, -0.3], [0, 0.18]], [[0.62, -0.75], [0.62, -0.3], [0, 0.18]], [[-0.4, 0.95], [0.4, 0.95]], dot(0, -0.9)],
  [[[-0.9, 0], [0, -0.68], [0.9, 0], [0, 0.68], [-0.9, 0]], [[0, -0.2], [0.22, 0], [0, 0.2], [-0.22, 0], [0, -0.2]], [[0, 0.68], [0, 1]], [[0, -0.68], [0, -1]]],
  [[[-0.7, -0.85], [0.1, -0.85], [-0.3, -0.1], [0.5, -0.1], [-0.15, 0.9]], [[0.55, -0.75], [0.75, -0.55]], [[-0.75, 0.45], [-0.55, 0.65]]],
  [[[0.45, -0.85], [-0.2, -0.75], [-0.62, -0.3], [-0.62, 0.3], [-0.2, 0.75], [0.45, 0.85]], [[0.1, -0.25], [0.62, 0], [0.1, 0.25]], dot(0.8, -0.5), dot(0.8, 0.5)],
];
export const TOP_RUNES: readonly (readonly Line[])[] = [
  RUNES[0]!,
  [Array.from({ length: 9 }, (_, i) => [Math.cos(i * 0.7854) * 0.62, Math.sin(i * 0.7854) * 0.62] as P2), ...[0, 1, 2, 3].map((i) => [[Math.cos(i * 1.5708 + 0.7854) * 0.62, Math.sin(i * 1.5708 + 0.7854) * 0.62], [Math.cos(i * 1.5708 + 0.7854), Math.sin(i * 1.5708 + 0.7854)]] as Line), dot(0, 0)],
];

// ---------- shapes for carvings ----------
type Shape = (x: number, y: number) => number;
const disc = (cx: number, cy: number, r: number): Shape => (x, y) => r - Math.hypot(x - cx, y - cy);
const ring = (r: number, w: number): Shape => (x, y) => w - Math.abs(Math.hypot(x, y) - r);
const leafAt = (cx: number, cy: number, ang: number, l: number, w: number): Shape => (x, y) => {
  const dx = x - cx, dy = y - cy, a = dx * Math.cos(ang) + dy * Math.sin(ang), b = -dx * Math.sin(ang) + dy * Math.cos(ang);
  if (a < 0 || a > l) return -Math.min(Math.abs(a), Math.abs(a - l)) - 0.05;
  const k = w * Math.sin(Math.pow(a / l, 0.8) * Math.PI) - Math.abs(b);
  return Math.abs(b) < 0.035 && a > l * 0.15 && a < l * 0.8 ? -0.02 : k;
};
const line = (w: number, ...ls: Line[]): Shape => (x, y) => w - strokes(x, y, ls);
const any = (...s: Shape[]): Shape => (x, y) => Math.max(...s.map((f) => f(x, y)));
const petals = (n: number, r0: number, r1: number, turn = 0): Shape => (x, y) => r0 + r1 * Math.abs(Math.cos((Math.atan2(y, x) + turn) * (n / 2))) - Math.hypot(x, y);
const arc = (r: number, a: number, b: number, cx = 0, cy = 0): Line => Array.from({ length: 13 }, (_, i) => { const t = a + ((b - a) * i) / 12; return [cx + Math.cos(t) * r, cy + Math.sin(t) * r] as P2; });

/** The second panel of every carved block: field, colour of the carving, and its shape. */
const CARVED: Readonly<Record<string, { field: string; ink: string; heart?: string; shape: Shape; core?: Shape }>> = {
  // a plank door panel with a lozenge
  carved_planks: { field: '#4a2c24', ink: '#c07c4a', shape: (x, y) => { const d = Math.abs(x) + Math.abs(y); return Math.max(0.085 - Math.abs(d - 0.88), 0.45 - d); }, heart: '#5d382b', core: (x, y) => 0.2 - Math.abs(x) - Math.abs(y) },
  // two acorns under a pair of leaves
  carved_oak: { field: '#34364a', ink: '#b9723f', heart: '#eab278', shape: any(leafAt(0, 0.05, -2.5, 0.95, 0.24), leafAt(0, 0.05, -0.64, 0.95, 0.24), line(0.055, [[0, -0.75], [0, 0.1], [-0.32, 0.35]], [[0, 0.1], [0.32, 0.35]]), (x, y) => boxD(Math.abs(x) - 0.34, y - 0.42, 0.2, 0.08, 0.05)), core: any(disc(-0.34, 0.6, 0.17), disc(0.34, 0.6, 0.17)) },
  // one endless loop of three
  carved_bog_oak: { field: '#343749', ink: '#f0b23a', shape: any(...[0, 1, 2].map((i) => { const a = i * 2.094 - 1.571; return line(0.075, arc(0.42, 0, 6.283, Math.cos(a) * 0.4, Math.sin(a) * 0.4)); }), line(0.05, arc(0.92, 0, 6.283))) },
  // a rising sun over a wall
  carved_stone: { field: '#3a3e52', ink: '#8a909c', shape: any((x, y) => (y > 0.35 ? -1 : Math.min(0.42 - Math.hypot(x, y - 0.35), 0.35 - y)), (x, y) => { const a = Math.atan2(y - 0.35, x), r = Math.hypot(x, y - 0.35); return y > 0.3 || r < 0.55 || r > 1.12 ? -1 : 0.075 - Math.abs(near((a / 3.1416) * 6)) * r * 0.5; }, (x, y) => boxD(x, y - 0.56, 0.85, 0.09, 0.04), (x, y) => boxD(Math.abs(x) - 0.45, y - 0.82, 0.38, 0.09, 0.04)) },
  // a wheel becomes a flower of eight petals
  carved_granite: { field: '#46414f', ink: '#e29289', heart: '#f3b9ad', shape: (x, y) => { const r = Math.hypot(x, y); return Math.max(r > 0.24 ? petals(8, 0.4, 0.42)(x, y) - 0.02 : -1, 0.055 - Math.abs(r - 0.96)); }, core: disc(0, 0, 0.17) },
  // waves
  carved_chalk: { field: '#a3a7b0', ink: '#f2eadb', shape: any(...[-0.6, 0.02, 0.64].map((c) => line(0.075, Array.from({ length: 25 }, (_, i) => { const t = -0.95 + i * 0.0792; return [t, c + Math.sin(t * 6.6) * 0.16] as P2; })))) },
  // a laurel wreath
  carved_marble: { field: '#a9adb8', ink: '#fafbfc', shape: any(...Array.from({ length: 12 }, (_, i) => { const s = i % 2 ? 1 : -1, a = 1.9 - Math.floor(i / 2) * 0.62, x = Math.cos(a) * 0.66 * s, y = Math.sin(a) * 0.66; return leafAt(x, y, Math.atan2(-Math.cos(a), Math.sin(a) * s) + s * 0.35, 0.42, 0.13); }), line(0.04, arc(0.66, 1.9, 7.52)), disc(0, 0.66, 0.1)) },
  // three ears of grain
  carved_terracotta: { field: '#3b3c50', ink: '#ee9c5e', shape: any(line(0.045, [[0, 0.95], [0, -0.3]], [[0, 0.9], [-0.5, -0.1]], [[0, 0.9], [0.5, -0.1]]), ...[[0, -0.35, 0], [-0.55, -0.15, -0.42], [0.55, -0.15, 0.42]].flatMap(([cx, cy, a]) => [0, 1, 2].flatMap((k) => [-1, 1].map((s) => leafAt(cx! + Math.sin(a!) * k * 0.2, cy! - Math.cos(a!) * k * 0.2, a! - 1.571 + s * 0.6, 0.3, 0.085))))) },
  // a rose window
  carved_stone_bricks: { field: '#3a3e52', ink: '#8f95a1', heart: '#7ec8e6', shape: (x, y) => { const r = Math.hypot(x, y); return Math.max(0.075 - Math.abs(r - 0.92), r < 0.9 && r > 0.2 ? 0.05 - Math.abs(near((Math.atan2(y, x) / 6.283) * 8)) * r * 0.78 : -1, 0.06 - Math.abs(r - 0.5), 0.1 - Math.abs(r - 0.14)); }, core: (x, y) => { const r = Math.hypot(x, y); return Math.min(0.8 - r, r - 0.6, Math.abs(near((Math.atan2(y, x) / 6.283) * 8)) * r * 0.78 - 0.09); } },
  // a budding twig
  carved_porcelain: { field: '#d3d7de', ink: '#737987', shape: any(line(0.05, arc(0.75, 2.3, 4.6, 0.45, 0.1), [[-0.2, -0.45], [0.35, -0.62]], [[-0.3, 0.12], [0.4, 0.05]], [[-0.1, 0.6], [0.45, 0.68]]), disc(0.48, -0.64, 0.17), disc(0.54, 0.04, 0.2), disc(0.56, 0.7, 0.15), leafAt(-0.28, -0.2, -2.4, 0.5, 0.13), leafAt(-0.28, 0.35, 2.5, 0.5, 0.13)) },
};
/** Cuts the second carving into the panel of a carved block (its frame and studs stay the ones it has). */
export function carve(f: Face, id: string): void {
  const c = CARVED[id === 'mossy_carved_stone' ? 'carved_stone' : id];
  if (!c) return;
  const field = rgb(c.field), ink = rgb(c.ink), heart = c.heart ? rgb(c.heart) : ink;
  f.each((u, v) => {
    const x = u - 0.5, y = v - 0.5;
    if (Math.max(Math.abs(x), Math.abs(y)) > 0.312) return null;
    const px = x / 0.27, py = y / 0.27, n = fbm(u, v, 6, 6, 4) - 0.5;
    const d = c.shape(px, py) * 0.27, k = (c.core?.(px, py) ?? -1) * 0.27;
    const top = sm(-0.002, 0.016, Math.max(d, k)), on = sm(-0.003, 0.004, Math.max(d, k));
    return { h: 0.012 + 0.036 * top + n * 0.006, c: mix(tone(field, n * 0.16), tone(k > d ? heart : ink, n * 0.12), on), e: 0, g: 0 };
  });
}

/** Porcelain: a sprig with buds, in the block's own dye. */
export function sprig(f: Face, dye: RGB): void {
  const shape = any(line(0.045, arc(1.1, 2.55, 3.95, 0.75, 0.25)), leafAt(-0.32, 0.38, -0.2, 0.62, 0.15), leafAt(-0.36, 0.05, -2.75, 0.55, 0.14), leafAt(-0.2, -0.32, -0.45, 0.6, 0.14), leafAt(-0.12, 0.72, 2.9, 0.5, 0.12));
  const buds = any(...([[-0.02, -0.72, 0.22], [0.5, -0.05, 0.17], [-0.72, -0.35, 0.14], [0.45, 0.62, 0.13]] as const).map(([x, y, r]): Shape => (a, b) => petals(5, r * 0.75, r * 0.4, x * 3)(a - x, b - y)));
  const hearts = any(disc(-0.02, -0.72, 0.09), disc(0.5, -0.05, 0.07), disc(-0.72, -0.35, 0.055), disc(0.45, 0.62, 0.05));
  f.each((u, v) => {
    const x = (u - 0.5) / 0.3, y = (v - 0.5) / 0.3;
    if (Math.max(Math.abs(x), Math.abs(y)) > 1.1) return null;
    const a = shape(x, y), b = buds(x, y), h = hearts(x, y), n = fbm(u, v, 5, 5, 7) - 0.5;
    const white = tone(rgb('#f6f7f9'), n * 0.06);
    const c = h > 0 ? rgb('#f3b033') : b > 0 ? tone(dye, b < 0.03 ? -0.25 : n * 0.2) : mix(white, tone(dye, -0.12), sm(-0.01, 0.015, a));
    return { h: 0.04 + 0.006 * sm(0, 0.03, Math.max(a, b)), c, g: 0.4 };
  });
}

/** Banner: 1 = a barrel, 2 = three ears of grain, on the cloth where the mug hangs. */
export function banner(f: Face, v0: number, cloth: RGB): void {
  const gold = rgb('#f3b033');
  f.each((u, v) => {
    const x = (u - 0.5) / 0.27, y = (v - 0.4) / 0.27;
    if (Math.abs(x) > 1.12 || y < -1.05 || y > 1.02) return null;
    const n = fbm(u, v, 6, 6, 3) - 0.5, base = { h: 0.02, c: tone(cloth, n * 0.16), g: 0, e: 0 };
    if (v0 === 1) {
      const w = 0.62 + 0.2 * Math.sqrt(clamp(1 - y * y)), d = Math.min(w - Math.abs(x), 0.86 - Math.abs(y));
      if (d < 0) return d > -0.07 ? { ...base, c: tone(cloth, -0.45) } : base;
      const hoop = Math.min(Math.abs(Math.abs(y) - 0.52), Math.abs(Math.abs(y) - 0.86)) < 0.085;
      const stave = Math.abs(near((x / w) * 2.5 + 0.5));
      if (Math.hypot(x, y) < 0.13) return { h: 0.05, c: rgb('#7a4326') };
      return hoop ? { h: 0.06, c: tone(gold, 0.18 - Math.abs(x / w) * 0.3), g: 0.5 } : { h: 0.045, c: tone(rgb('#d58a34'), (stave < 0.06 ? -0.35 : 0.06) - (x / w) ** 2 * 0.25) };
    }
    const s = CARVED.carved_terracotta!.shape(x, y);
    return s > 0 ? { h: 0.05, c: tone(gold, n * 0.3 + (y < 0 ? 0.12 : -0.05)), g: 0.3 } : s > -0.05 ? { ...base, c: tone(cloth, -0.4) } : base;
  });
}

/** The fire hole of the campfire: a lower, wider fire with two tongues over glowing logs. */
export function fires(f: Face): void {
  const arch = (u: number, v: number): number => Math.min(0.215 - Math.abs(u - 0.5), v < 0.46 ? 0.215 - Math.hypot(u - 0.5, v - 0.46) : 1, 0.79 - v);
  f.each((u, v) => { const d = arch(u, v); return d < 0 ? null : { h: 0, c: mix(rgb('#2a2024'), rgb('#5a2418'), sm(0.45, 0.78, v)), e: 0.25 * sm(0.5, 0.78, v), g: 0 }; });
  for (const [x, y, w, h, bend] of [[0.42, 0.62, 0.075, 0.17, 5], [0.57, 0.65, 0.085, 0.13, -4], [0.5, 0.7, 0.13, 0.08, 2]] as const)
    for (const [s, c] of [[1, '#ee6a1a'], [0.7, '#ffb52e'], [0.4, '#fff0a0']] as const)
      f.lay(x, y + (1 - s) * h * 0.8, w * s, h * s, 0, 0.02 + (1 - s) * 0.01, (a, b) => { const t = (b + 1) / 2, k = Math.sin(Math.pow(t, 1.35) * 3) + 0.02; return Math.abs(a - Math.sin(t * bend) * 0.2 * (1 - t)) < k ? 0.004 : null; }, () => rgb(c), { e: 1 });
  for (const [x, a] of [[0.42, 1.35], [0.58, -1.3]] as const) f.lay(x, 0.755, 0.034, 0.14, a, 0.05, (p, q) => (Math.abs(q) > 0.97 ? null : 0.02 * Math.sqrt(1 - p * p)), (p) => tone(rgb('#7a4630'), -p * 0.15), { force: true });
}
