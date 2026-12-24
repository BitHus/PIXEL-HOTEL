// The Pebble Mite's stone, read off the owner's second sheet (Desktop/Bladen/pebble-mite-2.png). Pure geometry in SHEET PIXELS: floor y = 0,
// the mite looks to +z, its low mossy tail lies to the back right (+x, -z). Triangles run counter-clockwise from outside.
//
// MEASURED on the sheet's three views (floor to crystal tip = 185 px), the outlines this file is fitted to:
//   1 stone 229 wide (front), 253 long (side), top at 130 (0.70 of all)   2 widest at y 38 left, y 42 in front, y 24-30 at the tail
//   3 flat top about 42 wide, its middle at x -20, z +42 (front left of the middle)   4 tail slope 30 degrees, a little hollow
//   5 rim above the floor: front 38, notch 62 (at x +23), front left 12, tail 16, back 10   6 rim 24 thick
//   7 big crystal 62 tall, leans 32 degrees to the left; the others 37 and 19   8 eyes at y 36, 48 apart, 25 wide   9 paws 40 wide, 2 claws
//   10 ore 34 across at x +50   11 moss from the flat top to the tail tip, 25 wide above, 75 below   12 crack 8 wide, top to rim, three branches
import type { P3 } from './facets.ts';

/** A small fixed "random" -1..1 per vertex: the stone looks chipped, the same every time. */
export const chip = (i: number, k: number): number => {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
};

/** The rim seen from above, front first and round by the mite's viewer-right side: x, z, the height of its lower edge. */
const RIM: readonly P3[] = [
  [-22, 126, 45], [6, 124, 54], [23, 115, 69], [43, 112, 51], [84, 82, 35], [110, 34, 27], [121, -26, 22], [131, -86, 17],
  [108, -125, 15], [52, -127, 13], [-10, -108, 11], [-62, -76, 10], [-96, -32, 9], [-106, 16, 10], [-98, 66, 15], [-64, 109, 31],
];
/** The middle of the flat top. */
const TOP = { x: -20, z: 42, y: 131 } as const;
/** From the rim up: how far out (share of the way from the top's middle to the rim) and how high, on the steep dome side and on the tail. */
const DOME = [[0.9, 80], [0.69, 109], [0.32, 129]] as const;
const TAIL = [[0.93, 55], [0.58, 80], [0.17, 119]] as const;
const COLS = RIM.length;

type Tri = readonly [P3, P3, P3];
const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const normalOf = ([a, b, c]: Tri): P3 => {
  const [u, v] = [sub(b, a), sub(c, a)];
  const n: P3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const l = Math.hypot(...n) || 1;
  return [n[0] / l, n[1] / l, n[2] / l];
};

function rings(): P3[][] {
  const at = (i: number, f: number, y: number): P3 => [TOP.x + (RIM[i]![0] - TOP.x) * f, y, TOP.z + (RIM[i]![1] - TOP.z) * f];
  const tail = RIM.map(([x, z]) => {
    const k = Math.min(1, Math.max(0, ((x - z) / Math.hypot(x, z) + 0.45) / 1.45));
    return k * k * (3 - 2 * k);
  });
  const out: P3[][] = [
    RIM.map((r, i) => at(i, 0.8, r[2] + 14)),
    RIM.map((r, i) => at(i, 0.96, r[2])),
    RIM.map((r, i) => at(i, 1, r[2] + 24 - 6 * tail[i]! + (i === 2 ? -10 : 0))),
  ];
  for (let k = 0; k < DOME.length; k++) {
    const last = k === DOME.length - 1;
    out.push(RIM.map((_, i) => {
      const w = tail[i]!;
      const mix = (n: 0 | 1): number => DOME[k]![n] * (1 - w) + TAIL[k]![n] * w;
      return at(i, mix(0) + chip(i, k) * (last ? 0.03 : 0.045), mix(1) + chip(i, k + 9) * (last ? 2 : 7));
    }));
  }
  return out;
}

/** The stone: `outer` = what you see, `under` = the hollow side of the rim (the body closes it). */
export function stone(): { outer: Tri[]; under: Tri[] } {
  const r = rings();
  const band = (k: number): Tri[] => RIM.flatMap((_, i): Tri[] => {
    const n = (i + 1) % COLS;
    const [a, b, c, d] = [r[k]![i]!, r[k]![n]!, r[k + 1]![n]!, r[k + 1]![i]!];
    // The diagonal turns about, so the faces read as broken stone and not as a net.
    return chip(i, k + 20) > 0 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]];
  });
  const top = r[r.length - 1]!;
  const cap = top.map((p, i): Tri => [p, top[(i + 1) % COLS]!, [TOP.x, TOP.y, TOP.z]]);
  return { outer: [...[1, 2, 3, 4].flatMap(band), ...cap], under: band(0) };
}

/** The height of the stone above (x, z) and the way it faces there. */
export function onStone(outer: readonly Tri[], x: number, z: number, flat = 0.05): { y: number; n: P3 } | null {
  let best: { y: number; n: P3 } | null = null;
  for (const t of outer) {
    const n = normalOf(t);
    if (n[1] < flat) continue;
    const inside = [0, 1, 2].every((i) => {
      const [p, q] = [t[i]!, t[(i + 1) % 3]!];
      return (q[2] - p[2]) * (x - p[0]) - (q[0] - p[0]) * (z - p[2]) >= -1e-6;
    });
    if (!inside) continue;
    const y = t[0][1] - (n[0] * (x - t[0][0]) + n[2] * (z - t[0][2])) / n[1];
    if (!best || y > best.y) best = { y, n };
  }
  return best;
}

type P2 = readonly [number, number];
/**
 * Lays flat convex pieces over the stone like paint, `lift` px off it: each piece is cut along the stone's own edges, so it never floats, sinks
 * or flickers. Seen from the front ('z': points are x, y) or from above ('y': points are x, z).
 */
export function drape(outer: readonly Tri[], pieces: readonly (readonly P2[])[], axis: 'z' | 'y', lift: number): P3[][] {
  const flat = (p: P3): P2 => (axis === 'z' ? [p[0], p[1]] : [p[0], -p[2]]);
  const area = (q: readonly P2[]): number => q.reduce((s, a, i) => s + a[0] * q[(i + 1) % q.length]![1] - q[(i + 1) % q.length]![0] * a[1], 0) / 2;
  const out: P3[][] = [];
  for (const raw of pieces) {
    const piece = raw.map((p): P2 => (axis === 'z' ? p : [p[0], -p[1]]));
    if (area(piece) < 0) piece.reverse();
    for (const t of outer) {
      const n = normalOf(t);
      const facing = axis === 'z' ? n[2] : n[1];
      if (facing < 0.08) continue;
      const f = t.map(flat);
      let poly: P2[] = piece;
      for (let i = 0; i < 3 && poly.length; i++) {
        const [a, b] = [f[i]!, f[(i + 1) % 3]!];
        const side = (p: P2): number => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
        poly = poly.flatMap((p, j): P2[] => {
          const q = poly[(j + 1) % poly.length]!;
          const [s, u] = [side(p), side(q)];
          const cut: P2 = [p[0] + ((q[0] - p[0]) * s) / (s - u), p[1] + ((q[1] - p[1]) * s) / (s - u)];
          return s >= 0 ? (u >= 0 ? [p] : [p, cut]) : u >= 0 ? [cut] : [];
        });
      }
      if (poly.length < 3 || Math.abs(area(poly)) < 0.3) continue;
      const o = t[0];
      out.push(poly.map(([u, v]): P3 => {
        const p: P3 = axis === 'z' ? [u, v, o[2] - (n[0] * (u - o[0]) + n[1] * (v - o[1])) / n[2]] : [u, o[1] - (n[0] * (u - o[0]) + n[2] * (-v - o[2])) / n[1], -v];
        // Lifted straight at the viewer, not along each face: so the pieces stay joined over the stone's edges.
        return axis === 'z' ? [p[0], p[1], p[2] + lift] : [p[0], p[1] + lift, p[2]];
      }));
    }
  }
  return out;
}

/** The pale crack on the front (x, y, half its width there), top to rim, and its branches. */
const CRACK: readonly (readonly P3[])[] = [
  [[-20, 131, 3], [-27, 122, 5], [-42, 103, 5.5], [-33, 88, 6], [-50, 70, 5], [-60, 56, 5.5], [-70, 32, 4.5]],
  [[-40, 102, 5], [-52, 107, 3.4], [-61, 115, 0.6]],
  [[-34, 89, 5], [-22, 94, 3], [-20, 105, 0.6]],
  [[-35, 87, 4.5], [-22, 80, 2.6], [-8, 76, 0.5]],
];
export const crackPieces = (): P2[][] => CRACK.flatMap((line) => {
  const edge = line.map(([x, y, wide], i): readonly [P2, P2] => {
    const [a, b] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!];
    const [l, w] = [Math.hypot(b[0] - a[0], b[1] - a[1]), wide * 0.78];
    const [nx, ny] = [(-(b[1] - a[1]) / l) * w, ((b[0] - a[0]) / l) * w];
    return [[x + nx, y + ny], [x - nx, y - ny]];
  });
  return edge.slice(1).map(([l, r], i): P2[] => [edge[i]![0], l, r, edge[i]![1]]);
});

/** The moss: its line down the tail (x, z) with half its width there. */
const MOSS: readonly P3[] = [[8, 14, 11], [24, -6, 20], [42, -26, 28], [60, -46, 38], [78, -66, 46], [95, -86, 43], [106, -98, 32]];
/** One thick bumpy carpet with a scalloped edge that goes down into the stone all round, so no gap can show. */
export function moss(outer: readonly Tri[]): Tri[] {
  const ROWS = 13;
  const ACROSS = [-1, -0.94, -0.5, 0, 0.5, 0.94, 1];
  const d = Math.SQRT1_2;
  const grid = Array.from({ length: ROWS }, (_, i) => {
    const at = (i / (ROWS - 1)) * (MOSS.length - 1);
    const j = Math.min(MOSS.length - 2, Math.floor(at));
    const m = [0, 1, 2].map((q) => MOSS[j]![q]! + (MOSS[j + 1]![q]! - MOSS[j]![q]!) * (at - j)) as unknown as P3;
    const scallop = i % 3 === 1 ? 1.12 : i % 3 === 0 ? 0.88 : 1;
    // How far this row can go to either side before the stone ends (or turns down into its rim).
    const reach = [-1, 1].map((side) => {
      let f = 1;
      while (f > 0.1 && !onStone(outer, m[0] + d * side * m[2] * scallop * f, m[1] + d * side * m[2] * scallop * f, 0.3)) f -= 0.04;
      return f < 1 ? f - 0.06 : f;
    });
    return ACROSS.map((t, k): P3 => {
      const out = t * m[2] * scallop * reach[t < 0 ? 0 : 1]!;
      const [x, z] = [m[0] + d * out, m[1] + d * out];
      const skirt = k === 0 || k === ACROSS.length - 1 || i === 0 || i === ROWS - 1;
      const on = onStone(outer, x, z);
      const y = on?.y ?? 0;
      const inner = k > 1 && k < ACROSS.length - 2;
      // The edge goes INTO the slope, not straight down: near the rim that came out at the side.
      if (skirt && on) return [x - on.n[0] * 4, y - on.n[1] * 4, z - on.n[2] * 4];
      return [x, y + (inner ? 9 : 5) + 3 * chip(i, k + 40), z];
    });
  });
  const out: Tri[] = [];
  for (let i = 0; i + 1 < ROWS; i++)
    for (let k = 0; k + 1 < ACROSS.length; k++) {
      const [a, b, c, e] = [grid[i]![k]!, grid[i + 1]![k]!, grid[i + 1]![k + 1]!, grid[i]![k + 1]!];
      out.push(...((i + k) % 2 ? ([[a, c, b], [a, e, c]] as const) : ([[a, e, b], [b, e, c]] as const)));
    }
  return out;
}

/** How deep a crystal's foot goes into the rock. */
const SUNK = 15;
/** A crystal: six sides (or `sides`) from a narrower foot to a shoulder, then an off-centre tip. */
export function crystal(foot: P3, tip: P3, r: number, turn: number, shoulder = 0.68, sides = 6): Tri[] {
  const d = sub(tip, foot);
  const l = Math.hypot(...d);
  const u: P3 = [d[0] / l, d[1] / l, d[2] / l];
  const side0: P3 = Math.abs(u[2]) < 0.9 ? [u[1], -u[0], 0] : [1, 0, 0];
  const s = Math.hypot(...side0);
  const a: P3 = [side0[0] / s, side0[1] / s, side0[2] / s];
  const b: P3 = [u[1] * a[2] - u[2] * a[1], u[2] * a[0] - u[0] * a[2], u[0] * a[1] - u[1] * a[0]];
  const ring = (f: number, rr: number): P3[] => Array.from({ length: sides }, (_, i): P3 => {
    const w = turn + (i / sides) * Math.PI * 2;
    const [c, q] = [Math.cos(w) * rr, -Math.sin(w) * rr];
    const g = f > 0 ? f * l + chip(i, r) * l * 0.05 : -SUNK;
    return [foot[0] + u[0] * g + a[0] * c + b[0] * q, foot[1] + u[1] * g + a[1] * c + b[1] * q, foot[2] + u[2] * g + a[2] * c + b[2] * q];
  });
  const [lo, hi] = [ring(0, r * 0.72), ring(shoulder, r)];
  const out: Tri[] = [];
  for (let i = 0; i < sides; i++) {
    const n = (i + 1) % sides;
    out.push([lo[i]!, lo[n]!, hi[n]!], [lo[i]!, hi[n]!, hi[i]!], [hi[i]!, hi[n]!, tip]);
  }
  // Whatever way the ring runs: every face looks away from the crystal's own line.
  return out.map((t): Tri => {
    const n = normalOf(t);
    const m: P3 = [0, 1, 2].map((i) => (t[0][i]! + t[1][i]! + t[2][i]!) / 3 - foot[i]!) as unknown as P3;
    const along = m[0] * u[0] + m[1] * u[1] + m[2] * u[2];
    const away = n[0] * (m[0] - u[0] * along) + n[1] * (m[1] - u[1] * along) + n[2] * (m[2] - u[2] * along);
    return away >= 0 ? t : [t[0], t[2], t[1]];
  });
}
