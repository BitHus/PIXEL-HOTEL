// The mine's rocks and ore, read off the owner's sheet (Desktop/Bladen/mine-rocks.png). Pure geometry data, no three.js: every rock is a few
// cut stones (mobs/facets.ts) that stand in each other, in SHEET PIXELS (150 px = 1 unit): floor y = 0, the front looks to +z.
// Three states: 0 whole, 1 cracked (the same rock with dark cracks), 2 nearly broken (lower, fallen apart, pebbles at its foot).
//
// MEASURED on the sheet, front view, width x height (and depth in the side view): stone 150 x 112 (94), earth 160 x 112 (125), clay 140 x 112
// (95), copper 163 x 112 (100), iron 170 x 110 (96), mithril 167 x 118 (96), geode 173 x 130 (98); nearly broken: 145 x 86, 163 x 82, 155 x 78,
// 160 x 88, 145 x 82, 155 x 86, 160 x 92. The back is steep, the front slopes. Coal, gold and diamond are not on the sheet: the same family.
import type { MineBlockId } from '@pixel-hotel/shared';
import { cutNormal, solidFaces, type Cut, type P3 } from '../mobs/facets.ts';
import { chip, crystal, drape, normalOf, onStone } from '../mobs/miteStone.ts';

export const SHEET_PX = 150;
export type NodeState = 0 | 1 | 2;
type Tri = readonly [P3, P3, P3];
export interface RockPart {
  tris: Tri[];
  tone: string;
  /** Per corner of every triangle: -1 (dark) .. 0 (base) .. 1 (light). */
  shade: number[][];
  glow: boolean;
}

/** middle, half sizes, seed, and: lean (x and z per unit of height), few = a small stone with fewer faces. */
interface Chunk {
  c: P3;
  r: P3;
  s: number;
  lean?: readonly [number, number];
  few?: boolean;
  /** Straight under (a stone that rests on another), without the slanting faces. */
  block?: boolean;
  /** Turned in the front view, in degrees clockwise (the stones of a ring). */
  roll?: number;
  /** Its faces are drawn from their middle, so their pale worn edges show (more triangles). */
  fan?: boolean;
  tone?: string;
  glow?: boolean;
}
const ch = (x: number, y: number, z: number, rx: number, ry: number, rz: number, s: number, o: Partial<Chunk> = {}): Chunk => ({ c: [x, y, z], r: [rx, ry, rz], s, ...o });
const ore = (x: number, y: number, z: number, rx: number, ry: number, rz: number, s: number, o: Partial<Chunk> = {}): Chunk => ch(x, y, z, rx, ry, rz, s, { tone: 'ore', glow: true, few: true, ...o });
const peb = (x: number, z: number, r: number, s: number, o: Partial<Chunk> = {}): Chunk => ch(x, r * 0.5, z, r * 1.2, r * 0.8, r, s, { few: true, ...o });

interface Solid {
  chunk: Chunk;
  faces: P3[][];
  /** Every cut as its outward direction and distance. */
  planes: (readonly [number, number, number, number])[];
}

function cutStone(k: Chunk): Solid {
  const cuts: Cut[] = [];
  const add = (az: number, el: number, i: number): void => {
    const cut: Cut = [az + chip(i, k.s) * 11, el + chip(i, k.s + 7) * 9, 0];
    const n = cutNormal(cut);
    cuts.push([cut[0], cut[1], Math.hypot(n[0] * k.r[0], n[1] * k.r[1], n[2] * k.r[2]) * ((!k.few ? 0.83 : k.tone || k.block ? 0.87 : 0.81) + chip(i, k.s + 13) * 0.08)]);
  };
  const [mid, up] = k.few ? [5, 3] : [6, k.fan ? 5 : 4];
  const turn = chip(1, k.s + 3) * 40;
  for (let i = 0; i < mid; i++) add(turn + (i * 360) / mid, k.few ? 6 : 11, i);
  for (let i = 0; i < up; i++) add(turn + 30 + (i * 360) / up, 48, i + 10);
  add(turn, 84, 20);
  // Under it: the floor, or two slanting faces for a stone that sits higher up.
  const onFloor = !k.roll && k.c[1] - k.r[1] < 6;
  if (!onFloor && !k.block) for (let i = 0; i < 3; i++) add(turn + 70 + i * 120, -42, i + 30);
  cuts.push([0, -90, onFloor ? k.c[1] : k.r[1] * 0.9]);
  const [lx, lz] = k.lean ?? [0, 0];
  const [sin, cos] = [Math.sin(((k.roll ?? 0) * Math.PI) / 180), Math.cos(((k.roll ?? 0) * Math.PI) / 180)];
  const faces = solidFaces(cuts).map((f) => f.map(([x0, y0, z]): P3 => {
    const [x, y] = [x0 * cos + y0 * sin, y0 * cos - x0 * sin];
    return [x + k.c[0] + lx * y, y + k.c[1], z + k.c[2] + lz * y];
  }));
  return { chunk: k, faces, planes: cuts.map((c) => [...cutNormal(c), c[2]] as const) };
}

/** How far a point lies outside a stone (< 0 = in it), in px. */
function outside(s: Solid, p: P3): number {
  const { c, lean } = s.chunk;
  const y = p[1] - c[1];
  const x = p[0] - c[0] - (lean?.[0] ?? 0) * y;
  const a = ((s.chunk.roll ?? 0) * Math.PI) / 180;
  const q: P3 = [x * Math.cos(a) - y * Math.sin(a), y * Math.cos(a) + x * Math.sin(a), p[2] - c[2] - (lean?.[1] ?? 0) * y];
  let d = -Infinity;
  for (const n of s.planes) d = Math.max(d, n[0] * q[0] + n[1] * q[1] + n[2] * q[2] - n[3]);
  return d;
}

const clamp = (v: number, a = -1, b = 1): number => Math.min(b, Math.max(a, v));

/** The stones as triangles, with the shade baked in: light from above, dark at the foot and where stones meet, a worn pale edge round a face. */
function build(chunks: readonly Chunk[]): RockPart[] {
  const solids = chunks.map(cutStone);
  return solids.map((s): RockPart => {
    const others = solids.filter((o) => o !== s);
    const tris: Tri[] = [];
    const shade: number[][] = [];
    s.faces.forEach((f, fi) => {
      if (f.every((p) => p[1] < 0.5)) return;
      const n = normalOf([f[0]!, f[1]!, f[2]!]);
      const flat = clamp(n[1] * 0.75 - 0.12 + n[2] * 0.08 + chip(fi, s.chunk.s + 50) * 0.27);
      const tone = (p: P3, edge: number): number => {
        const near = Math.min(...others.map((o) => outside(o, p)), 30);
        const contact = near < 14 ? (1 - Math.max(0, near) / 14) * 0.45 : 0;
        const foot = Math.max(0, 1 - p[1] / 34) * 0.4;
        return clamp(flat + edge - contact - foot);
      };
      // The big faces of a big stone: from their middle, so the pale worn edge shows. Small ones: straight across.
      const mid = [0, 1, 2].map((k) => f.reduce((a, p) => a + p[k]!, 0) / f.length) as unknown as P3;
      const size = Math.max(...f.map((p) => Math.hypot(p[0] - mid[0], p[1] - mid[1], p[2] - mid[2])));
      const put = (t: Tri, e: readonly number[]): void => {
        // Wholly inside another stone: never seen.
        if (others.some((o) => t.every((p) => outside(o, p) < -0.5))) return;
        tris.push(t);
        shade.push(t.map((p, i) => tone(p, e[i]!)));
      };
      if (s.chunk.fan && size > 24) f.forEach((p, i) => put([mid, p, f[(i + 1) % f.length]!], [-0.1, 0.2, 0.2]));
      else for (let i = 1; i + 1 < f.length; i++) put([f[0]!, f[i]!, f[i + 1]!], [0.14, 0.02, 0.1]);
    });
    return { tris, shade, tone: s.chunk.tone ?? 'rock', glow: s.chunk.glow === true };
  });
}

type Line = readonly P3[]; // x, y, half width
/** A dark crack laid over the front (or, turned about, over the back) of the rock. */
function cracks(body: readonly RockPart[], lines: readonly Line[], back = false, on: readonly string[] = ['rock']): RockPart {
  const turn = (p: P3): P3 => (back ? [-p[0], p[1], -p[2]] : p);
  const outer = body.filter((b) => b.tone !== 'pebble').flatMap((b) => b.tris.map((t) => t.map(turn) as unknown as Tri));
  // Not over the ore, and not on faces that turn away: there the line would run out into a long smear.
  const rock = body.filter((b) => on.includes(b.tone)).flatMap((b) => b.tris.map((t) => t.map(turn) as unknown as Tri)).filter((t) => normalOf(t)[2] > 0.36);
  const pieces = lines.flatMap((line) => {
    const edge = line.map(([x, y, w], i) => {
      const [a, b] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [nx, ny] = [(-(b[1] - a[1]) / l) * w, ((b[0] - a[0]) / l) * w];
      return [[x + nx, y + ny], [x - nx, y - ny]] as const;
    });
    return edge.slice(1).map(([l, r], i) => [edge[i]![0], l, r, edge[i]![1]] as const);
  });
  // Only on the stone in front: behind it nobody sees the paint.
  const seen = (p: P3): boolean => !outer.some((t) => {
    const n = normalOf(t);
    if (n[2] < 0.08) return false;
    const inside = [0, 1, 2].every((i) => (t[(i + 1) % 3]![0] - t[i]![0]) * (p[1] - t[i]![1]) - (t[(i + 1) % 3]![1] - t[i]![1]) * (p[0] - t[i]![0]) >= 0);
    return inside && t[0][2] - (n[0] * (p[0] - t[0][0]) + n[1] * (p[1] - t[0][1])) / n[2] > p[2] + 0.5;
  });
  const tris: Tri[] = [];
  for (const f of drape(rock, pieces, 'z', 0.9)) {
    const mid = [0, 1, 2].map((k) => f.reduce((a, p) => a + p[k]!, 0) / f.length) as unknown as P3;
    if (!seen(mid)) continue;
    for (let i = 1; i + 1 < f.length; i++) tris.push([turn(f[0]!), turn(f[i]!), turn(f[i + 1]!)]);
  }
  return { tris, shade: tris.map(() => [0, 0, 0]), tone: 'crack', glow: false };
}

const FRONT_CRACK: readonly Line[] = [
  [[-12, 114, 2.4], [7, 82, 4], [-7, 56, 3.8], [-2, 28, 3], [-10, 2, 1.8]],
  [[6, 81, 3.2], [36, 90, 0.5]],
];
const BACK_CRACK: readonly Line[] = [
  [[12, 112, 2.2], [-9, 70, 3.6], [-2, 34, 3], [6, 4, 1.4]],
  [[-8, 70, 3], [-40, 48, 0.5]],
];

const flat = (tris: Tri[], tone: string, shade: number | ((t: Tri, i: number) => number[]), glow = false): RockPart => ({ tris, tone, shade: tris.map((t, i) => (typeof shade === 'number' ? [shade, shade, shade] : shade(t, i))), glow });

/** Violet, blue-white or pale crystals: [foot, tip, thickness]. */
const prisms = (list: readonly (readonly [P3, P3, number])[]): RockPart[] =>
  list.map(([foot, tip, r], i) => flat(crystal(foot, tip, r * 1.15, i * 0.7 + 0.3, 0.68, r < 10 ? 4 : 5), 'ore', (t, j) => {
    const f = j % 3 === 2 ? 0.45 : chip(j, i + 3) * 0.3;
    return t.map((p) => clamp(f + (Math.hypot(p[0] - foot[0], p[1] - foot[1], p[2] - foot[2]) / Math.hypot(tip[0] - foot[0], tip[1] - foot[1], tip[2] - foot[2]) - 0.45) * 0.9));
  }, true));

/** The leaves on the earth: a pointed cap that lies on the mound, and a sprout. */
function leaves(body: readonly RockPart[], cx: number, cz: number, r: number, top: number): RockPart[] {
  const outer = body.flatMap((b) => b.tris);
  const N = 9;
  const at = (a: number, far: number, lift: number): P3 => {
    // Never past the edge of the mound's top: the leaf would cut through it.
    let d = far;
    while (d > 8 && !onStone(outer, cx + Math.sin(a) * (d + 3), cz + Math.cos(a) * (d + 3), 0.4)) d -= 2;
    const [x, z] = [cx + Math.sin(a) * d, cz + Math.cos(a) * d];
    return [x, (onStone(outer, x, z)?.y ?? top - d * 0.6) + lift, z];
  };
  const tris: Tri[] = [];
  const shade: number[][] = [];
  const put = (t: Tri, s: number[]): void => void (tris.push(t), shade.push(s));
  const apex: P3 = [cx, (onStone(outer, cx, cz)?.y ?? top) + 12, cz];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const w = Math.PI / N;
    const long = r * (1 + chip(i, 4) * 0.13);
    const [l, m, q, tip] = [at(a - w, r * 0.62, 6), at(a, r * 0.6, 12), at(a + w, r * 0.62, 6), at(a, long, 5)];
    put([apex, l, m], [0.5, -0.25, 0.35]);
    put([apex, m, q], [0.5, 0.15, -0.4]);
    put([l, tip, m], [-0.3, 0.3, 0.6]);
    put([m, tip, q], [0.2, 0, -0.6]);
  }
  for (const [a, h, o] of [[0.3, 30, 9], [2.4, 26, 15], [4.4, 24, 16]] as const) {
    const tip: P3 = [cx + Math.sin(a) * o, apex[1] + h, cz + Math.cos(a) * o];
    const ring = [0, 1, 2].map((i): P3 => [cx + Math.sin(a + i * 2.094) * 5.5 + Math.sin(a) * o * 0.75, apex[1] + h * 0.45, cz + Math.cos(a + i * 2.094) * 5.5 + Math.cos(a) * o * 0.75]);
    for (let i = 0; i < 3; i++) {
      put([ring[i]!, ring[(i + 1) % 3]!, tip], [i ? -0.2 : 0.3, i ? -0.2 : 0.3, 0.8]);
      put([ring[(i + 1) % 3]!, ring[i]!, [cx, apex[1] - 3, cz]], [-0.2, -0.2, -0.6]);
    }
  }
  return [{ tris, shade, tone: 'leaf', glow: false }];
}

const puddle = (cx: number, cz: number, rx: number, rz: number): RockPart => {
  const at = (i: number, k: number): P3 => [cx + Math.sin((i / 10) * Math.PI * 2) * rx * k * (1 + chip(i % 10, 9) * 0.07), 1.6, cz + Math.cos((i / 10) * Math.PI * 2) * rz * k * (1 + chip(i % 10, 9) * 0.07)];
  return flat(Array.from({ length: 10 }, (_, i): Tri => [[cx, 1.6, cz], at(i, 1), at(i + 1, 1)]), 'water', () => [-0.7, 0.7, 0.7]);
};
/** Reeds: thin three-sided blades. */
const reeds = (list: readonly (readonly [number, number, number, number])[]): RockPart => {
  const tris = list.flatMap(([x, z, h, lean]): Tri[] => {
    const f = [0, 1, 2].map((i): P3 => [x + Math.sin(i * 2.094) * 4, 0, z + Math.cos(i * 2.094) * 4]);
    return [0, 1, 2].map((i): Tri => [f[i]!, f[(i + 1) % 3]!, [x + lean, h, z]]);
  });
  return flat(tris, 'reed', (_, i) => [-0.7, -0.7, i % 3 ? 0.5 : 0.9]);
};
/** The wet, pale glaze that runs down the clay: over the top and in drips down the front. */
function glaze(body: readonly RockPart[], top: readonly (readonly [number, number])[], drips: readonly (readonly (readonly [number, number])[])[]): RockPart {
  const outer = body.flatMap((b) => b.tris);
  const f = [...(drips.length ? drape(outer, drips, 'z', 1.2) : []), ...drape(outer, [top], 'y', 1.2)].filter((q) => {
    const m = [0, 1, 2].map((k) => q.reduce((a, p) => a + p[k]!, 0) / q.length) as unknown as P3;
    return (onStone(outer, m[0], m[2])?.y ?? 0) < m[1] + 5;
  });
  return flat(f.flatMap((q) => q.slice(1, -1).map((p, i): Tri => [q[0]!, p, q[i + 2]!])), 'glaze', (t) => t.map((p) => clamp((p[1] - 75) / 45)));
}

const chunksOf = (kind: string, state: NodeState): Chunk[] => {
  const broken = state === 2;
  switch (kind) {
    case 'stone':
      return broken
        ? [ch(-6, 38, -8, 36, 48, 28, 3, { lean: [0.08, -0.1], fan: true }), ch(-46, 18, 12, 27, 24, 24, 5), ch(40, 24, 10, 30, 32, 26, 8, { lean: [0.12, 0] }), peb(0, 34, 11, 2), peb(72, 12, 7, 4), peb(-20, -36, 9, 6)]
        : [ch(6, 52, -4, 64, 62, 44, 3, { fan: true }), ch(-56, 24, 8, 25, 28, 28, 5), ch(44, 26, 22, 32, 32, 26, 8), ...(state ? [peb(66, 34, 9, 4, {})] : [])];
    case 'dirt':
      return broken
        ? [ch(-8, 30, -4, 52, 46, 44, 12), ch(-58, 14, 16, 24, 20, 22, 15), ch(44, 16, 18, 34, 22, 28, 18), ch(58, 20, -20, 26, 24, 24, 21), peb(-30, 42, 11, 6, { tone: 'pebble' }), peb(24, 50, 10, 9, { tone: 'pebble' })]
        : [ch(0, 32, 0, 76, 68, 58, 12), ch(-46, 16, 24, 32, 24, 30, 15), ch(48, 16, 20, 32, 24, 32, 18), ch(-26, 44, 42, 10, 9, 8, 4, { few: true, tone: 'pebble' }), ch(42, 14, 50, 14, 11, 10, 6, { few: true, tone: 'pebble' }), ch(24, 48, 40, 8, 7, 7, 8, { few: true, tone: 'pebble' }), ch(-30, 40, -46, 11, 10, 9, 10, { few: true, tone: 'pebble' })];
    case 'clay':
      return broken
        ? [ch(-20, 36, -8, 46, 40, 34, 22), ch(40, 22, 12, 36, 28, 28, 27), peb(-62, 26, 13, 5, { tone: 'pebble' }), peb(24, 46, 10, 7, { tone: 'pebble' }), peb(-12, 40, 9, 9)]
        : [ch(-4, 78, -10, 46, 38, 36, 22), ch(4, 28, 0, 70, 44, 46, 27), ch(42, 32, 14, 28, 38, 32, 25, { few: true }), peb(-58, 34, 15, 5, { tone: 'pebble' })];
    case 'iron':
      return broken
        ? [ch(-14, 38, -14, 36, 46, 28, 31), ch(-52, 18, 4, 24, 26, 24, 33, { few: true }), ch(52, 18, 6, 24, 26, 22, 35, { few: true }), ore(20, 36, 12, 27, 38, 22, 41, { lean: [0.1, 0] }), ore(-28, 18, 28, 21, 20, 18, 44), ore(10, 30, -34, 22, 28, 16, 48), peb(74, 22, 8, 4), peb(-4, 42, 7, 2)]
        : [ch(-4, 52, -12, 48, 60, 34, 31), ch(-56, 26, 2, 30, 32, 32, 33, { few: true }), ch(56, 26, 0, 30, 32, 32, 35, { few: true }), ch(28, 22, 24, 32, 28, 22, 37, { few: true }), ore(2, 46, 24, 29, 28, 20, 41), ore(46, 62, 4, 17, 28, 17, 44, { lean: [-0.1, 0] }), ore(-48, 58, 6, 17, 22, 17, 46), ore(-26, 72, -38, 17, 24, 14, 48)];
    case 'copper':
      return broken
        ? [ch(-14, 38, -14, 38, 46, 28, 51), ch(-56, 22, 2, 25, 28, 24, 53, { few: true }), ch(40, 18, 20, 32, 22, 22, 55, { few: true }), ore(24, 58, 10, 22, 30, 19, 61, { lean: [0.25, 0] }), ore(-10, 26, 24, 24, 26, 17, 64, { lean: [0.25, 0] }), ore(60, 32, -14, 16, 22, 16, 66), peb(76, 26, 9, 4), peb(-34, 38, 10, 6), peb(8, 46, 7, 2)]
        : [ch(-8, 54, -10, 46, 60, 36, 51), ch(-56, 28, 2, 28, 34, 32, 53, { few: true }), ch(50, 28, -2, 34, 38, 34, 55, { few: true }), ch(28, 22, 24, 34, 28, 24, 57, { few: true }), ore(36, 72, 14, 23, 34, 19, 61, { lean: [-0.15, 0] }), ore(-24, 34, 26, 25, 34, 18, 64, { lean: [0.3, 0] }), ore(8, 62, 24, 12, 13, 13, 67), ore(-52, 46, -20, 16, 20, 16, 66)];
    case 'mithril':
      return broken
        ? [ch(-8, 36, -14, 38, 50, 28, 71, { lean: [0.25, 0] }), ch(-54, 20, 4, 22, 32, 22, 73, { few: true }), ch(48, 18, 12, 28, 26, 24, 75, { few: true }), ore(20, 34, 16, 18, 38, 15, 81, { lean: [0.5, 0] }), ore(-30, 24, 24, 13, 28, 13, 84, { lean: [0.55, 0] }), ore(6, 48, -32, 15, 30, 13, 86, { lean: [-0.3, 0] }), peb(76, 14, 9, 4), peb(-14, 42, 8, 6)]
        : [ch(-2, 46, -14, 40, 72, 32, 71, { lean: [0.32, 0] }), ch(-42, 26, 0, 38, 42, 34, 73, { lean: [0.4, 0], few: true }), ch(50, 22, 0, 32, 36, 34, 75, { lean: [-0.2, 0], few: true }), ch(-10, 16, 28, 34, 24, 20, 77, { few: true }), ore(34, 66, 12, 22, 27, 16, 81, { lean: [0.35, 0] }), ore(-10, 46, 26, 16, 28, 14, 84, { lean: [0.6, 0] }), ore(-20, 70, -36, 15, 30, 13, 86, { lean: [-0.25, 0] }), ore(36, 34, -30, 13, 25, 13, 88, { lean: [-0.35, 0] })];
    case 'crystal': {
      const arc = (deg: number, r: number, size: number, s: number, z = 14): Chunk => {
        const a = (deg * Math.PI) / 180;
        return ch(Math.sin(a) * r, (broken ? 40 : 56) + Math.cos(a) * r * 0.94, z, size * 1.2, size * 0.82, size * 1.05, s, { few: true, block: true, roll: deg || 0.01 });
      };
      return broken
        ? [ch(0, 38, -24, 58, 50, 24, 91, { few: true }), arc(-58, 46, 25, 93, 8), arc(0, 40, 26, 94, 2), arc(56, 46, 24, 95, 4), ch(-60, 16, 14, 24, 22, 24, 97, { few: true }), ch(66, 14, 8, 20, 18, 22, 98, { few: true }), peb(4, 46, 10, 5), peb(76, 30, 7, 4)]
        : [ch(0, 54, -24, 74, 68, 30, 91, { few: true }), arc(-106, 60, 27, 92), arc(-54, 60, 27, 93, 8), arc(-2, 58, 27, 94, 4), arc(51, 60, 27, 95, 8), arc(105, 60, 27, 96), ch(-2, 8, 30, 50, 13, 15, 98, { few: true })];
    }
    // The three tiers between iron and mithril (sheet Bladen/baren.png): blocky silver, two fat lumps of gold, pointed cobalt.
    case 'silver':
      return broken
        ? [ch(-14, 38, -14, 36, 46, 28, 131), ch(-54, 20, 2, 25, 28, 24, 133, { few: true }), ch(48, 18, 12, 28, 24, 24, 135, { few: true }), ore(18, 42, 14, 25, 34, 19, 141, { lean: [0.2, 0] }), ore(-28, 22, 26, 20, 22, 16, 144), ore(8, 36, -34, 22, 28, 15, 146), peb(74, 24, 8, 4), peb(-4, 42, 7, 2)]
        : [ch(-6, 54, -12, 46, 60, 34, 131), ch(-56, 27, 2, 29, 33, 32, 133, { few: true }), ch(54, 26, -2, 32, 34, 34, 135, { few: true }), ch(24, 20, 26, 34, 26, 22, 137, { few: true }), ore(26, 70, 14, 25, 32, 19, 141, { lean: [0.15, 0] }), ore(-22, 42, 26, 22, 27, 17, 144, { lean: [0.2, 0] }), ore(-14, 66, -40, 24, 26, 14, 146), ore(56, 48, -22, 15, 18, 14, 148)];
    case 'gold_rock':
      return broken
        ? [ch(-14, 38, -14, 38, 46, 28, 151), ch(-56, 20, 2, 25, 28, 24, 153, { few: true }), ch(44, 18, 16, 30, 24, 24, 155, { few: true }), ore(20, 44, 12, 30, 29, 20, 161), ore(-22, 24, 26, 25, 22, 17, 164), ore(12, 42, -32, 25, 24, 15, 166), peb(72, 26, 8, 4), peb(-2, 46, 7, 6)]
        : [ch(-6, 54, -10, 48, 60, 36, 151), ch(-56, 28, 2, 28, 34, 32, 153, { few: true }), ch(52, 27, 0, 33, 37, 34, 155, { few: true }), ch(-4, 14, 32, 34, 18, 20, 157, { few: true }), ore(30, 72, 14, 29, 28, 21, 161), ore(-24, 48, 26, 28, 26, 19, 164), ore(26, 32, 34, 14, 13, 12, 167), ore(0, 66, -42, 30, 25, 14, 166)];
    case 'cobalt':
      return broken
        ? [ch(-10, 36, -14, 38, 48, 28, 171, { lean: [0.15, 0] }), ch(-54, 20, 4, 24, 30, 24, 173, { few: true }), ch(48, 18, 10, 28, 26, 24, 175, { few: true }), ore(18, 38, 14, 22, 38, 17, 181, { lean: [0.4, 0] }), ore(-28, 24, 26, 18, 26, 15, 184, { lean: [0.4, 0] }), ore(6, 44, -32, 18, 30, 14, 186, { lean: [-0.25, 0] }), peb(76, 16, 9, 4), peb(-10, 42, 8, 6)]
        : [ch(-4, 50, -12, 44, 66, 34, 171, { lean: [0.18, 0] }), ch(-52, 28, 0, 32, 38, 34, 173, { few: true }), ch(52, 24, 0, 32, 36, 34, 175, { few: true }), ore(28, 72, 14, 23, 36, 18, 181, { lean: [0.3, 0] }), ore(-20, 46, 26, 22, 28, 17, 184, { lean: [0.4, 0] }), ore(44, 34, 26, 13, 16, 12, 188, { lean: [0.3, 0] }), ore(-16, 68, -38, 20, 30, 14, 186, { lean: [-0.25, 0] })];
    case 'coal':
      return broken
        ? [ch(-14, 34, -12, 38, 42, 28, 51), ch(46, 20, 6, 28, 28, 26, 55, { few: true }), ore(10, 40, 14, 26, 30, 20, 101), ore(-42, 20, 18, 24, 22, 20, 104), ore(20, 28, -30, 24, 24, 17, 107), peb(70, 24, 9, 4, { tone: 'ore' }), peb(-6, 42, 9, 6, { tone: 'ore' })]
        : [ch(-6, 46, -10, 48, 52, 36, 51), ch(-54, 24, 2, 28, 30, 32, 53, { few: true }), ch(52, 26, 0, 32, 34, 34, 55, { few: true }), ore(8, 74, 6, 30, 28, 24, 101), ore(-28, 46, 24, 26, 26, 19, 104), ore(28, 32, 28, 27, 26, 18, 106), ore(-22, 56, -38, 24, 22, 16, 108), ore(42, 40, -26, 22, 24, 17, 109)];
    case 'gold_vein':
      return broken
        ? [ch(-14, 38, -14, 38, 46, 28, 51), ch(-54, 20, 2, 25, 28, 24, 53, { few: true }), ch(44, 18, 16, 30, 24, 24, 55, { few: true }), ore(16, 46, 14, 27, 27, 18, 111), ore(-20, 24, 26, 20, 20, 15, 114), ore(14, 44, -32, 22, 22, 14, 116), peb(70, 28, 8, 4, { tone: 'ore' }), peb(-2, 44, 7, 6)]
        : [ch(-4, 54, -10, 50, 60, 36, 51), ch(-56, 28, 2, 28, 34, 32, 53, { few: true }), ch(54, 26, 0, 32, 36, 34, 55, { few: true }), ore(-38, 34, 24, 21, 21, 17, 111), ore(-14, 54, 26, 22, 20, 16, 112), ore(14, 72, 22, 22, 20, 17, 113), ore(38, 86, 6, 18, 17, 18, 114), ore(0, 62, -42, 30, 20, 13, 116)];
    default: // diamond: one big cut stone in a bowl of rock
      return broken
        ? [ch(-34, 26, -14, 34, 32, 28, 51), ch(-50, 16, 18, 22, 20, 20, 53, { few: true }), ch(46, 20, 2, 28, 28, 28, 55, { few: true }), ch(8, 10, 30, 30, 16, 18, 57, { few: true }), peb(72, 22, 9, 4), peb(-20, 44, 8, 6)]
        : [ch(-36, 34, -12, 40, 42, 34, 51), ch(-52, 20, 20, 26, 26, 24, 53, { few: true }), ch(46, 30, -4, 36, 38, 36, 55, { few: true }), ch(6, 14, 28, 44, 22, 24, 57, { few: true }), ch(6, 30, -30, 34, 34, 20, 59, { few: true })];
  }
};

/** One big cut stone: a flat table, a wide girdle, the point down in the rock. */
function brilliant(cx: number, y: number, cz: number, r: number): RockPart {
  const at = (i: number, rr: number, yy: number, off = 0): P3 => [cx + Math.sin(((i + off) / 8) * Math.PI * 2) * rr + (yy - y) * 0.14, yy, cz + Math.cos(((i + off) / 8) * Math.PI * 2) * rr];
  const tris: Tri[] = [];
  const s: number[][] = [];
  for (let i = 0; i < 8; i++) {
    const [a, b, c, d] = [at(i, r, y), at(i + 1, r, y), at(i, r * 0.6, y + r * 0.42, 0.5), at(i + 1, r * 0.6, y + r * 0.42, 0.5)];
    const f = i % 2 ? 0.25 : -0.05;
    tris.push([a, b, c], [b, d, c], [c, d, [cx + r * 0.06, y + r * 0.42, cz]], [b, a, [cx, y - r * 1.15, cz]]);
    s.push([f, f, f + 0.4], [f + 0.2, f + 0.6, f + 0.5], [0.55, 0.55, 0.7], [f - 0.1, f - 0.1, -0.8]);
  }
  return { tris, shade: s, tone: 'ore', glow: true };
}

/** 26 Dec THE HEART OF A VEIN (same family as the sheet): one big stone of pure ore, taller than any node round it, that has burst its shell; the
 *  shell's pieces lean at its foot and crumbs of ore lie before it. It reads from every side. Cobalt and mithril stand in points. */
const heartChunks = (kind: string, state: NodeState): Chunk[] => {
  const points = kind === 'cobalt' || kind === 'mithril';
  const shell = [ch(-52, 24, 14, 27, 34, 28, 301, { few: true, lean: [-0.15, 0] }), ch(50, 22, 18, 27, 31, 26, 302, { few: true, lean: [0.15, 0] }), ch(4, 12, 44, 34, 18, 18, 303, { few: true }), ch(-30, 28, -34, 34, 38, 26, 304, { few: true })];
  const crumbs = [peb(-34, 58, 11, 4, { tone: 'ore', glow: true })];
  if (state === 2) {
    return points
      ? [ore(-4, 46, 0, 28, 60, 28, 311, { few: false, lean: [0.2, 0] }), ore(34, 28, 14, 17, 34, 16, 312, { lean: [0.4, 0] }), ...shell.slice(2), ch(-58, 16, 14, 24, 20, 22, 306, { few: true }), ...crumbs]
      : [ore(-14, 40, 0, 34, 48, 34, 331, { few: false, lean: [-0.1, 0] }), ore(30, 26, 12, 27, 32, 25, 332, { lean: [0.25, 0] }), ...shell.slice(2), ch(-58, 16, 14, 24, 20, 22, 306, { few: true }), ...crumbs];
  }
  return points
    ? [ore(-4, 76, -4, 28, 98, 28, 311, { few: false, lean: [0.12, 0] }), ore(-32, 52, 8, 21, 56, 19, 312, { lean: [-0.32, 0] }), ore(30, 56, 8, 21, 60, 20, 313, { lean: [0.35, 0] }), ore(4, 50, -34, 21, 47, 18, 314, { lean: [-0.15, -0.25] }), ...shell, ...crumbs]
    : [ore(-10, 82, -6, 38, 70, 36, 331, { few: false, lean: [0.1, 0] }), ore(30, 53, 8, 34, 49, 31, 332, { lean: [0.12, 0] }), ore(-34, 41, 16, 27, 38, 24, 333, { lean: [-0.12, 0] }), ore(6, 47, -34, 32, 44, 22, 334), ...shell, ...crumbs];
};
export function heartParts(kind: MineBlockId | string, state: NodeState): RockPart[] {
  const body = build(heartChunks(kind, state));
  if (state !== 1) return body;
  return [...body, cracks(body, FRONT_CRACK.slice(0, 1), false, ['rock', 'ore']), cracks(body, BACK_CRACK.slice(0, 1), true, ['rock', 'ore'])];
}

/** One crumb of ore that lies on the floor. */
export const oreCrumb = (): RockPart[] => build([ch(0, 8, 0, 15, 11, 13, 321, { few: true, tone: 'ore', glow: true })]);

/** Everything one node is made of. */
export function rockParts(kind: MineBlockId | string, state: NodeState): RockPart[] {
  const broken = state === 2;
  const body = build(chunksOf(kind, state));
  const extra: RockPart[] = [];
  if (kind === 'dirt') extra.push(...(broken ? leaves(body.slice(0, 1), -8, -4, 40, 72) : leaves(body.slice(0, 1), 0, 0, 54, 92)));
  if (kind === 'clay') {
    extra.push(broken ? puddle(-48, 26, 38, 20) : puddle(0, 8, 84, 62));
    extra.push(broken ? reeds([[-70, 8, 34, -10], [-62, 2, 26, 6]]) : reeds([[-74, 10, 62, -12], [-66, 18, 44, -14], [-68, 2, 50, 6], [68, 22, 34, 10]]));
    const oval = (x: number, z: number, rx: number, rz: number): [number, number][] => Array.from({ length: 7 }, (_, i) => [x + Math.sin((i / 7) * 6.283) * rx, z + Math.cos((i / 7) * 6.283) * rz]);
    extra.push(broken ? glaze(body.slice(0, 2), oval(-22, -4, 26, 20), [[[-40, 74], [-8, 74], [-12, 56], [-22, 60], [-28, 48], [-34, 58]]]) : glaze(body.slice(0, 2), oval(-10, -4, 30, 24), [[[-38, 112], [14, 112], [12, 92], [-36, 92]], [[-36, 92], [-24, 92], [-27, 64], [-33, 64]], [[-16, 92], [-6, 92], [-8, 76], [-13, 76]], [[4, 92], [12, 92], [10, 82], [6, 82]]]));
  }
  if (kind === 'crystal') {
    // The dark hollow behind the crystals.
    const N = 6;
    const [cy, rx, ry] = broken ? [36, 42, 36] : [54, 54, 50];
    const at = (i: number): P3 => [Math.sin((i / N) * Math.PI * 2) * rx, Math.max(4, cy + Math.cos((i / N) * Math.PI * 2) * ry), 13];
    extra.push(flat(Array.from({ length: N }, (_, i): Tri => [[0, cy, 9], at(i + 1), at(i)]), 'hollow', () => [0.2, -0.6, -0.6]));
    extra.push(...prisms(broken ? [[[-16, 10, 18], [-26, 48, 26], 9], [[10, 10, 16], [32, 66, 26], 13], [[4, 8, 24], [2, 38, 36], 7]] : [[[4, 10, 18], [8, 94, 30], 15], [[-18, 10, 20], [-36, 66, 34], 12], [[24, 10, 20], [42, 56, 36], 9.5], [[-4, 10, 28], [-10, 40, 42], 7]]));
    if (!broken) extra.push(...prisms([[[52, 44, -26], [82, 66, -34], 9], [[-54, 40, -28], [-82, 58, -36], 8]]));
    else extra.push(...prisms([[[-30, 20, -36], [-46, 54, -50], 9]]));
  }
  if (kind === 'diamond') extra.push(broken ? brilliant(6, 52, 0, 34) : brilliant(4, 68, 2, 40));
  if (state === 1) {
    const all = [...body, ...extra.filter((e) => e.tone === 'hollow')];
    // The geode is the busiest shape: only the long crack.
    const few = kind === 'crystal' ? 1 : 2;
    extra.push(cracks(all, few === 1 ? [[[-10, 128, 2], [-4, 104, 3.4], [6, 84, 2.4]]] : FRONT_CRACK), cracks(all, few === 1 ? [[BACK_CRACK[0]![0]!, BACK_CRACK[0]![1]!, [2, 24, 0.8]]] : BACK_CRACK, true));
  };
  return [...body, ...extra];
}

/** The pale marble rib that climbs a wall face: four cut stones that stand in each other. */
export function wallRib(): RockPart[] {
  return build([ch(-30, 22, 78, 34, 34, 20, 211, { few: true }), ch(-8, 56, 78, 31, 32, 19, 212, { few: true }), ch(18, 88, 78, 30, 30, 19, 213, { few: true }), ch(40, 118, 78, 24, 24, 17, 214, { few: true })]);
}

/** Four lumps of ore that stick out of a wall face (the middle of a +z face of one unit). */
export function wallLumps(): RockPart[] {
  return build(([[-32, 45, 17, 201], [18, 80, 23, 202], [42, 32, 14, 203], [-18, 116, 14, 204]] as const).map(([x, y, r, s]) => ore(x, y, 78, r, r * 1.05, r * 0.7, s)));
}

/** ORE IN THE HAND (sheet Bladen/baren.png): one lump and two crumbs of pure ore, no rock; mithril and cobalt stand in points. `middle` = the heart
 *  of a stone, to know its outside. */
export function orePile(metal: string): (RockPart & { middle: P3 })[] {
  const lumps: Record<string, Chunk[]> = {
    copper: [ch(-4, 36, 0, 54, 42, 42, 201, { fan: true }), ch(56, 16, 30, 26, 19, 20, 203, { few: true }), ch(-52, 9, 38, 15, 11, 12, 205, { few: true })],
    iron: [ch(-10, 42, -2, 50, 50, 42, 211, { fan: true }), ch(54, 19, 6, 23, 23, 22, 213, { few: true }), ch(34, 13, 42, 21, 15, 16, 215, { few: true })],
    silver: [ch(-10, 38, -2, 52, 46, 40, 221, { lean: [0.12, 0], fan: true }), ch(56, 17, 10, 22, 20, 20, 223, { few: true }), ch(32, 13, 42, 20, 15, 15, 225, { few: true })],
    gold: [ch(0, 38, -4, 52, 45, 44, 231, { fan: true }), ch(-54, 15, 18, 20, 17, 18, 233, { few: true }), ch(50, 13, 34, 23, 15, 17, 235, { few: true }), ch(-26, 12, 46, 20, 13, 14, 237, { few: true })],
  };
  const spikes: Record<string, [P3, P3, number][]> = {
    cobalt: [[[-6, 0, -4], [10, 92, -6], 30], [[36, 0, 22], [68, 34, 34], 17], [[-44, 0, 18], [-60, 34, 26], 15]],
    mithril: [[[2, 0, -4], [40, 100, -10], 22], [[-24, 0, 0], [-42, 60, 4], 17], [[34, 0, 22], [72, 28, 34], 14], [[-8, 0, 26], [-20, 26, 42], 11]],
  };
  const parts = spikes[metal] ? prisms(spikes[metal]) : build(lumps[metal] ?? lumps.iron!);
  return parts.map((p) => {
    const all = p.tris.flat();
    return { ...p, middle: [0, 1, 2].map((k) => all.reduce((a, q) => a + q[k]!, 0) / all.length) as unknown as P3 };
  });
}
