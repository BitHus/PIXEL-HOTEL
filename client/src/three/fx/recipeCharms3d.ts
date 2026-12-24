// LEARNING RECIPES R4 (24 Dec; vault 'Recepten vrijspelen'): the five ingredients you gather for the new recipes, baked charms in the
// material family (fx/iconBake.ts, node e2e/tools/icon-bake.mjs --set=material --ids=hop_cone,...). Rules as fx/lootCharms3d.ts: one object,
// 3 tones of one ramp (k.d / k.m / k.l) + ONE accent (k.a), light top-left, no outline, chunky parts. Finished on every side ('stand' ones)
// so a gathering place can use the same parts (same-model rule, withCharmDetail).
import { C, ca, cy, ext, rb, sp, taper, to, type Part, type Ramp, type Shape } from './charmGeo.ts';

const PI = Math.PI;

/** One hop cone hanging tip down: rings of overlapping round scales, light ones over dark ones. */
function cone(k: Ramp, x: number, y: number, z: number, s: number): Part[] {
  const out: Part[] = [{ geo: sp(0.4 * s), c: k.d, p: [x, y, z], s: [1, 1.6, 1] }];
  const rings: readonly [number, number, number][] = [[0.46, 0.3, 7], [0.2, 0.42, 8], [-0.1, 0.4, 8], [-0.38, 0.29, 7], [-0.62, 0.15, 5]];
  rings.forEach(([ry, r, n], i) => {
    for (let j = 0; j < n; j++) {
      const a = ((j + (i % 2) * 0.5) / n) * PI * 2;
      out.push({ geo: sp(0.19 * s), c: i % 2 ? k.l : k.m, p: [x + r * s * Math.cos(a), y + ry * s, z - r * s * Math.sin(a)], s: [0.95, 1.25, 0.95] });
    }
  });
  out.push({ geo: sp(0.12 * s), c: k.a ?? C.butter, p: [x, y - 0.8 * s, z], s: [0.9, 1.3, 0.9] });
  return out;
}
/** HOP CONES: a big and a small cone on one bine with a broad leaf. */
function hop(k: Ramp): Part[] {
  return [
    ...cone(k, -0.18, -0.12, 0.18, 1),
    ...cone(k, 0.55, 0.12, -0.3, 0.72),
    { geo: taper([[-0.18, 0.5, 0.18, 0.06], [0.05, 0.85, 0, 0.07], [0.5, 0.62, -0.3, 0.05]], 14, 8), c: k.d },
    { geo: sp(0.36), c: k.d, p: [-0.42, 0.82, -0.05], s: [1.2, 0.3, 0.8], r: [0, 0.4, 0.35] },
  ];
}

/** A pointed leaf outline along +y, 1 long, with small teeth. */
function leafPts(w: number, len: number): [number, number][] {
  const side: [number, number][] = [];
  for (let i = 1; i < 8; i++) {
    const t = i / 8;
    side.push([Math.sin(PI * t ** 0.8) * w * (i % 2 ? 1 : 0.84), t * len]);
  }
  return [[0, 0], ...side, [0, len], ...side.reverse().map(([x, y]): [number, number] => [-x, y])];
}
/** RIVER MINT: a square-on sprig, two pairs of toothed leaves and a crown pair, an orchid flower tip. */
function mint(k: Ramp): Part[] {
  const out: Part[] = [{ geo: taper([[0.04, -1, 0, 0.07], [-0.03, -0.3, 0, 0.07], [0, 0.55, 0, 0.05]], 14, 8), c: k.d }];
  const pairs: readonly [number, number, number, string][] = [[-0.55, 0.95, 1.15, k.m], [0.02, 0.8, 0.95, k.m], [0.42, 0.5, 0.6, k.m]];
  pairs.forEach(([y, len, lean, c], i) => {
    for (const d of [-1, 1]) {
      out.push({ geo: ext(leafPts(len * 0.36, len), 0.05, 0.04), c, p: [0, y, 0.05 * i], r: [0.15, 0, -d * lean] });
      if (i < 2) out.push({ geo: ca(0.03, len * 0.6), c: k.d, p: [d * Math.sin(lean) * len * 0.42, y + Math.cos(lean) * len * 0.42, 0.13 + 0.05 * i], r: [0, 0, -d * lean] });
    }
  });
  for (const [x, y, r] of [[0, 0.72, 0.15], [-0.1, 0.62, 0.1], [0.1, 0.62, 0.1], [0, 0.9, 0.1]] as const) out.push({ geo: sp(r), c: k.a ?? C.orchid, p: [x, y, 0.14] });
  out.push({ geo: sp(0.05), c: k.l, p: [-0.04, 0.76, 0.28] });
  return out;
}

/** SEA KELP: three waving blades from one holdfast on a pebble, with round air bladders (accent). */
function kelp(k: Ramp): Part[] {
  const blade = (x: number, z: number, h: number, lean: number, w: number, c: string): Part => ({
    geo: taper([[x * 0.3, -0.85, z, 0.09], [x - 0.2, -0.45, z, w], [x + 0.16 + lean, -0.05, z, w * 1.1], [x - 0.16 + lean, h * 0.45, z, w], [x + 0.14 + lean * 1.6, h, z, 0.05]], 28, 12), c, s: [1, 1, 0.6],
  });
  return [
    blade(-0.45, 0.1, 0.75, -0.12, 0.17, k.m),
    blade(0.05, -0.1, 1.05, 0, 0.18, k.d),
    blade(0.48, 0.12, 0.6, 0.15, 0.16, k.l),
    { geo: sp(0.36), c: C.steel, p: [0.02, -0.92, 0], s: [1.25, 0.6, 1] },
    { geo: sp(0.17), c: k.a ?? C.clay, p: [-0.16, 0.18, 0.22] },
    { geo: sp(0.14), c: k.a ?? C.clay, p: [0.3, 0.44, 0.1] },
    { geo: sp(0.14), c: k.a ?? C.clay, p: [0.2, -0.36, 0.3] },
  ];
}

/** CAVE SALT: a cluster of square white crystals (salt grows in cubes, a crystal is a spike) on a lump of cave stone, one rosy cube. */
function salt(k: Ramp): Part[] {
  const cube = (s: number, c: string, x: number, y: number, z: number, a: number, b = 0): Part => ({ geo: rb(s, s, s, 0.05), c, p: [x, y, z], r: [b, a, b * 0.6] });
  return [
    { geo: sp(0.78), c: k.d, p: [0, -0.5, 0], s: [1.15, 0.45, 1] },
    { geo: sp(0.36), c: k.d, p: [0.62, -0.5, 0.25], s: [1, 0.7, 1] },
    cube(0.72, k.m, -0.12, 0.05, -0.1, 0.2),
    cube(0.48, k.l, 0.02, 0.5, -0.12, 0.55, 0.12),
    cube(0.46, k.l, -0.42, -0.18, 0.4, 0.1, -0.1),
    cube(0.42, k.a ?? C.peach, 0.46, -0.14, 0.18, 0.5, 0.15),
    cube(0.28, k.l, 0.1, -0.26, 0.62, 0.8, 0.2),
    cube(0.26, k.m, -0.62, -0.28, -0.05, 0.6),
  ];
}

/** WILD HONEY (rare): a slab of comb broken from a hollow tree, a strip of bark on top, full cells, honey running down and dripping. */
function honey(k: Ramp): Part[] {
  const out: Part[] = [];
  const rows: readonly [number, number, number][] = [[0.46, 3, 0], [0, 4, 0], [-0.46, 3, 0]];
  rows.forEach(([y, n], row) => {
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.52;
      const open = (row === 0 && i === 0) || (row === 1 && i === 3);
      out.push({ geo: cy(0.325, 0.325, 0.42, 6), c: k.m, p: [x, y, 0], r: [PI / 2, 0, 0] });
      out.push({ geo: cy(0.21, 0.21, 0.46, 6), c: open ? k.d : k.l, p: [x, y, 0.01], r: [PI / 2, 0, 0] });
    }
  });
  out.push({ geo: rb(1.7, 0.26, 0.6, 0.1), c: k.a ?? C.walnut, p: [0, 0.86, 0], r: [0, 0, 0.05] }, { geo: sp(0.15), c: C.lime, p: [0.55, 1.0, 0.1], s: [1.5, 0.6, 1] });
  // the run of honey: from a broken cell over the edge, one long and one short drop
  out.push({ geo: taper([[0.12, -0.02, 0.24, 0.1], [0.05, -0.4, 0.28, 0.17], [-0.02, -0.75, 0.2, 0.13], [-0.02, -1.0, 0.14, 0.16], [-0.02, -1.16, 0.14, 0.08]], 20, 14), c: C.orange });
  out.push({ geo: ca(0.1, 0.16), c: C.orange, p: [0.38, -0.72, 0.1] }, { geo: ca(0.045, 0.14), c: C.white, p: [-0.02, -0.45, 0.44] }, { geo: sp(0.05), c: C.white, p: [-0.08, -1.0, 0.28] });
  return out;
}

export const RECIPE_SHAPES: Record<string, Shape> = {
  rc_hop: { pose: 'stand', turn: 0.35, parts: hop },
  rc_mint: { pose: 'face', roll: 0.2, parts: mint },
  rc_kelp: { pose: 'stand', turn: 0.8, parts: kelp },
  rc_salt: { pose: 'stand', turn: 0.2, parts: salt },
  rc_honey: { pose: 'face', roll: 0.12, parts: honey },
};
