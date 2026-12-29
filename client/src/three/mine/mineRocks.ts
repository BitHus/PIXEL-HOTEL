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
  /** One big cut stone: more faces round it, and it narrows to its foot. */
  gem?: boolean;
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
  const [mid, up] = k.gem ? [7, 5] : k.few ? [5, 3] : [6, k.fan ? 5 : 4];
  const turn = chip(1, k.s + 3) * 40;
  for (let i = 0; i < mid; i++) add(turn + (i * 360) / mid, k.gem ? 14 : k.few ? 6 : 11, i);
  for (let i = 0; i < up; i++) add(turn + 30 + (i * 360) / up, 48, i + 10);
  add(turn, 84, 20);
  // Under it: the floor, or two slanting faces for a stone that sits higher up.
  const onFloor = !k.roll && k.c[1] - k.r[1] < 6;
  const under = k.gem ? 5 : 3;
  if (!onFloor && !k.block) for (let i = 0; i < under; i++) add(turn + 70 + (i * 360) / under, -42, i + 30);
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

/** 28 DEC: the earth had a pointed star of leaves on top and read as a pineapple. Now it is a clod out of a field: torn turf on top with a ragged edge,
 * short grass, and roots that hang out of the side. */
function turf(body: readonly RockPart[], cx: number, cz: number, rx: number, rz: number): RockPart {
  const outer = body.flatMap((b) => b.tris);
  const N = 7;
  const patch = Array.from({ length: N }, (_, i): [number, number] => { const a = (i / N) * Math.PI * 2; const k = 0.72 + Math.abs(chip(i, 6)) * 0.5; return [cx + Math.sin(a) * rx * k, cz + Math.cos(a) * rz * k]; });
  const tris = drape(outer, [patch], 'y', 1.6).filter((q) => (onStone(outer, q[0]![0], q[0]![2])?.y ?? 0) < q[0]![1] + 5).flatMap((q) => q.slice(1, -1).map((p, i): Tri => [q[0]!, p, q[i + 2]!]));
  return flat(tris, 'turf', (t) => t.map((p) => clamp(0.35 - (Math.hypot((p[0] - cx) / rx, (p[2] - cz) / rz) - 0.3) * 1.1)));
}
/** Tufts of three blades each on the turf: [x, z, height]. */
function grassTufts(body: readonly RockPart[], list: readonly (readonly [number, number, number])[]): RockPart {
  const outer = body.flatMap((b) => b.tris);
  const tris = list.flatMap(([x, z, h], n) => [0, 1, 2].flatMap((i): Tri[] => {
    const a = i * 2.1 + n;
    const [fx, fz] = [x + Math.sin(a) * 5, z + Math.cos(a) * 5];
    const y = (onStone(outer, fx, fz)?.y ?? 40) - 2;
    const [s, c] = [Math.cos(a) * 3.6, -Math.sin(a) * 3.6];
    const tip: P3 = [fx + Math.sin(a) * h * 0.45, y + h * (i ? 0.8 : 1), fz + Math.cos(a) * h * 0.45];
    return [[[fx - s, y, fz - c], [fx + s, y, fz + c], tip], [[fx + s, y, fz + c], [fx - s, y, fz - c], tip]];
  }));
  return flat(tris, 'turf', () => [-0.5, -0.5, 0.85]);
}
/** Roots out of the side of the earth: thin three-sided strands through the given points, tapering out. */
const roots = (list: readonly (readonly P3[])[]): RockPart => {
  const tris: Tri[] = [];
  for (const line of list) {
    const at = (k: number, i: number): P3 => { const w = 4.4 * (1 - k / (line.length - 0.6)); const a = (i % 3) * 2.094; const p = line[k]!; return [p[0] + Math.sin(a) * w, p[1] + Math.cos(a) * w, p[2] + Math.sin(a + 1) * w]; };
    for (let k = 0; k + 1 < line.length; k++) for (let i = 0; i < 3; i++) tris.push([at(k, i), at(k + 1, i + 1), at(k, i + 1)], [at(k, i), at(k + 1, i), at(k + 1, i + 1)]);
  }
  return flat(tris, 'root', (_, i) => (i % 3 ? [0.4, 0.2, 0.5] : [-0.5, -0.5, -0.3]));
};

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
        ? [ch(-14, 26, -6, 48, 34, 40, 12), ch(-58, 14, 16, 24, 18, 22, 15), ch(42, 17, 16, 34, 22, 28, 18), ch(54, 14, -22, 24, 18, 22, 21, { few: true }), peb(-26, 46, 12, 6, { tone: 'pebble' }), peb(18, 50, 11, 9), peb(74, 30, 8, 5)]
        : [ch(-10, 44, -6, 54, 48, 46, 12, { few: true }), ch(-46, 20, 20, 32, 27, 30, 15, { few: true }), ch(44, 30, 4, 32, 36, 38, 18, { few: true }), ch(10, 18, 40, 32, 22, 22, 22, { few: true })];
    case 'clay':
      return broken
        ? [ch(-20, 36, -8, 46, 40, 34, 22), ch(40, 22, 12, 36, 28, 28, 27), peb(-62, 26, 13, 5, { tone: 'pebble' }), peb(24, 46, 10, 7, { tone: 'pebble' }), peb(-12, 40, 9, 9)]
        : [ch(-4, 78, -10, 46, 38, 36, 22), ch(4, 28, 0, 70, 44, 46, 27), ch(42, 32, 14, 28, 38, 32, 25, { few: true }), peb(-58, 34, 15, 5, { tone: 'pebble' })];
    case 'crystal': {
      const arc = (deg: number, r: number, size: number, s: number, z = 14): Chunk => {
        const a = (deg * Math.PI) / 180;
        return ch(Math.sin(a) * r, (broken ? 40 : 56) + Math.cos(a) * r * 0.94, z, size * 1.2, size * 0.82, size * 1.05, s, { few: true, block: true, roll: deg || 0.01 });
      };
      return broken
        ? [ch(0, 38, -24, 58, 50, 24, 91, { few: true }), arc(-58, 46, 25, 93, 8), arc(0, 40, 26, 94, 2), arc(56, 46, 24, 95, 4), ch(-60, 16, 14, 24, 22, 24, 97, { few: true }), ch(66, 14, 8, 20, 18, 22, 98, { few: true }), peb(4, 46, 10, 5), peb(76, 30, 7, 4)]
        : [ch(0, 54, -24, 74, 68, 30, 91, { few: true }), arc(-106, 60, 27, 92), arc(-54, 60, 27, 93, 8), arc(-2, 58, 27, 94, 4), arc(51, 60, 27, 95, 8), arc(105, 60, 27, 96), ch(-2, 8, 30, 50, 13, 15, 98, { few: true })];
    }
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

/** 26 Dec THE SEVEN ORES IN FOUR SIZES, after the owner's sheets Bladen/mijnmaten.png (Small, Normal, Big, Heart beside the doll) and mijnhart.png
 *  row A: big cut lumps of ore in a collar of dark stones. MEASURED against the doll (1 = as tall as it), height x width: small 0.52 x 0.67, normal
 *  0.85 x 0.95, big 1.07 x 1.39, heart 1.25 x 1.38. The doll stands about 0.95 unit here and a node keeps to its cell, so: small 74 x 96 px, normal
 *  121 x 135, big 153 x 190, heart 178 x 192. The colours stay the game's own (on the sheet copper and iron look alike). */
export type RockSize = 'small' | 'normal' | 'big' | 'heart';
const SIZED: Readonly<Record<string, number>> = { coal: 7, copper: 1, iron: 2, silver: 3, gold_rock: 4, cobalt: 5, mithril: 6 };
/** Slim ore stands a little taller, broad ore lies a little wider (iron, cobalt and mithril against coal and gold). */
const SLIM: Readonly<Record<string, number>> = { coal: -0.01, gold_rock: -0.03, silver: -0.02, iron: 0.05, cobalt: 0.05, mithril: 0.1 };
const few = { few: true } as const;
const COLLAR: Readonly<Record<RockSize, Chunk[]>> = {
  small: [ch(-29, 15, 12, 24, 19, 22, 401, few), ch(30, 17, 12, 25, 21, 22, 402, few), ch(2, 14, -22, 28, 20, 14, 403, few)],
  normal: [ch(36, 27, 24, 34, 33, 26, 411, few), ch(52, 34, -14, 20, 40, 26, 412, few), ch(-52, 24, 0, 20, 28, 26, 413, few), ch(-40, 12, 38, 20, 16, 15, 414, few), ch(-6, 9, 44, 19, 12, 13, 415, few), ch(-6, 26, -32, 44, 32, 18, 416, few)],
  big: [ch(-2, 34, 42, 28, 36, 20, 421, few), ch(-50, 17, 44, 30, 21, 20, 422, few), ch(50, 20, 42, 27, 25, 22, 423, few), ch(-72, 26, 0, 18, 32, 28, 424, few), ch(72, 30, -4, 18, 37, 30, 425, few), ch(25, 8, 60, 16, 11, 12, 426, few), ch(0, 32, -42, 66, 40, 20, 427, few)],
  heart: [ch(66, 48, -8, 24, 54, 34, 431, few), ch(43, 28, 42, 38, 35, 25, 432, few), ch(-41, 21, 46, 33, 26, 23, 433, few), ch(-68, 36, 2, 22, 42, 34, 434, few), ch(2, 10, 62, 18, 13, 13, 435, few), ch(-30, 38, -46, 44, 47, 21, 436, few), ch(34, 31, -48, 38, 39, 20, 437, few)],
};
/** The lumps stand on the floor inside the collar: no gap shows between the stones. */
const LUMPS: Readonly<Record<RockSize, Chunk[]>> = {
  small: [ore(3, 41, -1, 28, 38, 23, 441, { lean: [0.2, -0.1] })],
  normal: [ore(12, 65, -6, 33, 62, 29, 442, { few: false, lean: [0.18, -0.1] }), ore(-26, 47, 16, 25, 39, 22, 443, { lean: [-0.06, 0] })],
  big: [ore(0, 82, -10, 40, 79, 33, 444, { lean: [0.1, -0.1] }), ore(-43, 62, 12, 36, 52, 29, 445, { lean: [-0.1, 0] }), ore(44, 65, 9, 36, 54, 30, 446, { lean: [0.12, 0] })],
  heart: [ore(-4, 105, 0, 76, 90, 58, 447, { few: false, gem: true, lean: [0.14, -0.18] }), ch(0, 22, 0, 50, 24, 44, 448, few)],
};
/** Nearly broken: the lumps are knocked down to stumps that lean apart, the collar has sunk, crumbs of ore lie before it. */
const fallen = (c: Chunk, i: number): Chunk => {
  const down = c.glow ? 0.62 : 0.72;
  const side = c.c[0] === 0 ? 1 : Math.sign(c.c[0]);
  return { ...c, c: [c.c[0] + (c.glow ? side * 4 : 0), c.c[1] * down, c.c[2]], r: [c.r[0] * (c.glow ? 0.92 : 1), c.r[1] * down, c.r[2] * (c.glow ? 0.92 : 1)], s: c.s + (c.glow ? 40 + i : 0), ...(c.glow ? { lean: [(c.lean?.[0] ?? 0) + side * 0.12, c.lean?.[1] ?? 0] as const, fan: false } : {}) };
};
const CRUMBS: Readonly<Record<RockSize, Chunk[]>> = {
  small: [peb(-4, 34, 9, 4, { tone: 'ore', glow: true })],
  normal: [peb(-22, 58, 10, 4, { tone: 'ore', glow: true }), peb(64, 40, 8, 6, { tone: 'ore', glow: true })],
  big: [peb(-20, 66, 12, 4, { tone: 'ore', glow: true })],
  heart: [peb(-20, 72, 13, 4, { tone: 'ore', glow: true })],
};
const SHORT_CRACK: Line = [[-6, 116, 2.4], [8, 78, 4], [-6, 34, 2]];
export const isSizedOre = (kind: string): boolean => SIZED[kind] !== undefined;
/** One of the seven ores in a size: each ore has its own cut (seed) and build. */
export function oreParts(kind: MineBlockId | string, size: RockSize, state: NodeState): RockPart[] {
  const k = SIZED[kind] ?? 1;
  const slim = SLIM[kind] ?? 0;
  const lumps = LUMPS[size].map((c): Chunk => ({ ...c, s: c.s + k * 50, r: [c.r[0] * (1 - slim), c.r[1] * (1 + slim * 0.6), c.r[2] * (1 - slim)] }));
  // The loose stone before a big one and a heart is kicked away by the first blow.
  const chunks = [...lumps, ...COLLAR[size].filter((c) => state === 0 || (c.s !== 426 && c.s !== 435)).map((c) => ({ ...c, s: c.s + k * 50 }))];
  const body = build(state === 2 ? [...chunks.map(fallen), ...CRUMBS[size]] : chunks);
  if (state !== 1) return body;
  const h = { small: 0.6, normal: 0.95, big: 1.2, heart: 1.4 }[size];
  const line = (l: Line): Line => l.map(([x, y, w]) => [x * h, y * h, w * Math.max(0.8, h)] as P3);
  const on = ['rock', 'ore'];
  return [...body, cracks(body, [line(SHORT_CRACK)], false, on), cracks(body, [line(SHORT_CRACK)], true, on)];
}

/** The dark cracks of a hurt node over a body of plain triangles (sheet pixels), front and back (the owner's models, oreNets.ts). */
export function cracksOver(tris: readonly (readonly [P3, P3, P3])[], high: number): RockPart[] {
  const body: RockPart[] = [{ tris: tris as Tri[], shade: [], tone: 'rock', glow: false }];
  const h = high / 122;
  const line: Line = SHORT_CRACK.map(([x, y, w]) => [x * h, y * h, w * Math.max(0.8, h)] as P3);
  return [cracks(body, [line]), cracks(body, [line], true)];
}

/** One crumb of ore that lies on the floor. */
export const oreCrumb = (): RockPart[] => build([ch(0, 8, 0, 15, 11, 13, 321, { few: true, tone: 'ore', glow: true })]);

/** Everything one node is made of. */
export function rockParts(kind: MineBlockId | string, state: NodeState): RockPart[] {
  if (isSizedOre(kind)) return oreParts(kind, 'normal', state);
  const broken = state === 2;
  const body = build(chunksOf(kind, state));
  const extra: RockPart[] = [];
  if (kind === 'dirt') {
    if (broken) extra.push(turf(body.slice(0, 1), -14, -8, 24, 20), grassTufts(body.slice(0, 1), [[-22, -8, 16]]), roots([[[20, 24, 12], [34, 40, 26], [48, 44, 34]]]));
    else extra.push(turf(body.slice(0, 3), -10, -8, 36, 30), grassTufts(body.slice(0, 3), [[-16, -6, 24]]), roots([[[2, 58, 30], [10, 46, 50], [4, 26, 64]]]));
  }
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
