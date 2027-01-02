// BLOCK FACES (24 Dec): one sculpted face per block PATTERN (client/src/three/blocks/blockLooks.ts), in the colours of the block's look, so the
// 200 blocks are one family. Built after the owner's sheets Bladen/blocks-basic.png and blocks-rare.png. Every pattern wraps on all sides.
// What has no pattern of its own here (carvings, rugs, dye cakes ...) is modelled from its 32 x 32 drawing (sketch()).
import { drawPattern } from '../../client/src/three/blocks/blockTextures.ts';
import type { BlockLook } from '../../client/src/three/blocks/blockLooks.ts';
import { PALETTE, PALETTE_NAMES, type PaletteName } from '../../shared/src/palette.ts';
import { getBlockType, isBlockId } from '../../shared/src/index.ts';
import { FRAMED } from '../../client/src/three/blocks/faceVariants.ts';
import { banner, carve, fires, RUNES, sprig, strokes, TOP_RUNES } from './faceVariantArt.ts';
import { boxD, cell, clamp, Face, fbm, mix, mixN, mul, N, near, noise, rgb, type RGB, rng, seg, sm, tone, wrap1 } from './faceLib.ts';

/** The palette as painted material: in-between shades (allowed for 3D materials), stone a clean grey, wood brown.
 *  OWNER 24 Dec: the sheets have a warm yellow cast; it is NOT copied. Every block keeps its own true, neutral colour; the game light warms it. */
const PAINT: Partial<Record<PaletteName, string>> = {
  slate: '#7d828e', steel: '#a1a6b2', silver: '#ced2da', dusk: '#535a6c', night: '#393d52', ink: '#282838', white: '#f6f7f9',
  walnut: '#7d4a33', oak: '#b06a3a', tan: '#c99c6c', sand: '#e2cba0', cream: '#f0e7d6', rust: '#c2502d', clay: '#cc7049', crimson: '#b0303a',
  red: '#dc4242', rose: '#e0877f', skin: '#e9bd9f', plum: '#76447c', orchid: '#b465a6', green: '#5d9a36', forest: '#39713a', pine: '#235048',
  lime: '#93c83c', navy: '#2a619c', sky: '#2f9fd8', cyan: '#7fe4ee', gold: '#f3b033', butter: '#ffe27a', orange: '#ee7f2a', outline: '#4b2f38',
};
export const paint = (n: PaletteName): RGB => rgb(PAINT[n] ?? PALETTE[PALETTE_NAMES.indexOf(n)]!);

/** Blocks whose colour comes straight from the owner's sheet. */
const OWN: Readonly<Record<string, Partial<Record<'base' | 'detail' | 'top' | 'mortar', string>>>> = {
  dirt: { base: '#83583f', top: '#6fb02c', detail: '#569425' },
  clay: { base: '#cc6d48', top: '#d27651', detail: '#a94f33' },
  thatch: { base: '#dda43a', top: '#e2ad47', detail: '#96662a' },
  hay_bale: { base: '#f3dc66', top: '#f6e274', detail: '#b8432f' },
  wicker: { base: '#cfa27a', top: '#d4a980', detail: '#94694a' },
  planks: { base: '#9a6547', top: '#9a6547' },
  brick: { base: '#b83e36', top: '#bd433a', mortar: '#d9d2ca' },
  ember_brick: { base: '#66343a', top: '#804348' },
  ember_stone_bricks: { base: '#666c80', top: '#767d90' },
  // Painted boards use the mortar swatch for the faded paint along the grain.
  yellow_planks: { mortar: '#dfab56' },
  blue_planks: { mortar: '#68a0bc' },
  green_planks: { mortar: '#819e58' },
  sandstone: { base: '#e2d0ac', top: '#e8d8b8', detail: '#b99b74' },
  slate: { base: '#59667f', top: '#617089' },
  granite: { base: '#cf8791', top: '#d8949d' },
  marble: { base: '#f0f1f4', top: '#f3f4f6', detail: '#b2b8c8' },
  cobblestone: { base: '#717681', top: '#797e89', mortar: '#3f434e' },
  mossy_stone: { base: '#80858f', top: '#868b95', detail: '#6da028' },
  rune_stone: { base: '#666b80', top: '#666b80', detail: '#54e6fb' },
  glass: { base: '#36ade8', detail: '#d6f6ff', top: '#36ade8' },
  copper_plate: { base: '#cf7850', top: '#d37e56', detail: '#9a4a25' },
  // 24 Dec: sides that were near black or flat under the land's light
  polished_stone: { base: '#959bab', top: '#aab0bd', detail: '#c4c9d4' },
  whetstone: { base: '#7f8799', top: '#9199aa', detail: '#a9b1c2' },
  polished_flint: { base: '#4b5064', top: '#5a6076', detail: '#7f87a0' },
  verdigris: { base: '#4fae96', top: '#62c0a8', detail: '#a8623a' },
  gilt: { base: '#ffcd55', top: '#ffd868', mortar: '#c07a24' },
  kaolin: { base: '#e6e3de', top: '#f1eee8', detail: '#b9b4b0' },
  rock_salt: { base: '#e6a39c', top: '#edb3aa', detail: '#f7d9d0' },
  frost_brick: { base: '#6fb4dc', top: '#eef8fc', detail: '#f4fbfd' },
};

/** `v` = which of the block's own faces (faceVariants.ts EXTRA_FACES), 0 = the first. */
export interface Ink { b: RGB; d: RGB; m: RGB | null; id: string; seed: number; v: number }
/** The block being drawn joins its neighbours: its edge is not painted here (the land draws it round the group, a room on the loose cube). */
let joined = false;
const JOINT: RGB = [0.21, 0.2, 0.23];

/** Fine soft tufts (moss, snow): two noises that lie across each other, so no grid of squares shows. Wraps. */
const tuft = (u: number, v: number, n: number, seed: number): number => noise(u + v, v - u, n, n, seed) * 0.5 + noise(u + 2 * v, 2 * u - v, Math.round(n * 0.7), Math.round(n * 0.7), seed + 5) * 0.5;

// ---------- building pieces ----------

const jit = (id: number, seed: number): number => { const r = Math.sin((id + 1) * 91.7 + seed * 13.3) * 43758.5; return r - Math.floor(r); };
const scatter = (n: number, seed: number, gap: number): [number, number][] => {
  const r = rng(seed), out: [number, number][] = [];
  for (let t = 0; t < 6000 && out.length < n; t++) {
    const p: [number, number] = [r(), r()];
    const g = gap * (1 - t / 9000);
    if (out.every((q) => Math.hypot(near(p[0] - q[0]), near(p[1] - q[1])) > g)) out.push(p);
  }
  return out;
};

interface StoneOpt { gap?: number; bevel?: number; deep?: number; round?: number; warp?: number; vary?: number; facet?: number; sx?: number; sy?: number; joint?: RGB; g?: number; grain?: number }
/** Laid or natural stones round given hearts. */
function stones(f: Face, pts: readonly (readonly [number, number])[], base: RGB, seed: number, o: StoneOpt = {}): Face {
  const { gap = 0.012, bevel = 0.05, deep = 0.045, round = 60, warp = 0.03, vary = 0.13, facet = 0.02, sx = 1, sy = 1, g = 0, grain = 0.05 } = o;
  const joint = o.joint ?? tone(base, -0.55);
  return f.each((u, v) => {
    const wu = u + (noise(u, v, 4, 4, seed + 1) - 0.5) * warp, wv = v + (noise(u, v, 4, 4, seed + 2) - 0.5) * warp;
    const c = cell(wu, wv, pts, round, sx, sy);
    const d = c.d - gap;
    const a = jit(c.id, seed) * 6.28;
    const lean = (c.dx * Math.cos(a) + c.dy * Math.sin(a)) * facet * 5;
    const face = sm(0, bevel, d);
    const n = fbm(u, v, 5, 5, seed + 5) - 0.5;
    const col = tone(base, (jit(c.id, seed + 3) - 0.5) * 2 * vary + n * grain * 2);
    return { h: d < 0 ? 0 : 0.004 + deep * face + lean * face + n * 0.012 * face, c: mix(joint, col, sm(-0.004, 0.006, d)), g: g * face };
  });
}

/** Courses of bricks: `rows` = the joint places of each course (0..1). */
function bricks(f: Face, rows: readonly (readonly number[])[], base: RGB, joint: RGB, seed: number, o: { gap?: number; r?: number; bevel?: number; deep?: number; vary?: number; g?: number } = {}): Face {
  const { gap = 0.014, r = 0.028, bevel = 0.028, deep = 0.034, vary = 0.12, g = 0 } = o;
  const rh = 1 / rows.length;
  return f.each((u0, v0) => {
    const u = wrap1(u0 + (noise(u0, v0, 5, 5, seed) - 0.5) * 0.016), v = wrap1(v0 + (noise(u0, v0, 5, 5, seed + 1) - 0.5) * 0.014);
    const row = Math.min(rows.length - 1, Math.floor(v / rh)), at = rows[row]!;
    let k = at.length - 1;
    for (let i = 0; i < at.length; i++) if (u >= at[i]!) k = i;
    if (u < at[0]!) k = at.length - 1;
    const x0 = at[k]!, w = at.length === 1 ? 1 : wrap1(at[(k + 1) % at.length]! - x0);
    const d = boxD(wrap1(u - x0) - w / 2, v - (row + 0.5) * rh, w / 2 - gap, rh / 2 - gap, r);
    const id = row * 7 + k;
    const n = fbm(u0, v0, 8, 8, seed + 4) - 0.5;
    const nick = sm(0.62, 0.72, noise(u0, v0, 11, 11, seed + 9)) * 0.006;
    const face = sm(0, bevel, d);
    return { h: d < 0 ? 0.004 * fbm(u0, v0, 14, 14, 3) : 0.004 + deep * face + n * 0.01 * face - nick * face, c: mix(joint, tone(base, (jit(id, seed) - 0.55) * 2 * vary + n * 0.12), sm(-0.003, 0.007, d)), g: g * face };
  });
}

/** Wood grain at `a` along and `x` across (both 0..1, a wraps): -1 dark line .. 1 light. */
function grain(a: number, x: number, seed: number, lines = 7): number {
  const w = x * lines + (noise(a, x * 0.999, 2, 6, seed) - 0.5) * 2.4 + (noise(a, x * 0.999, 5, 9, seed + 3) - 0.5) * 0.7;
  const t = Math.abs(near(w)) * 2;
  return t < 0.2 ? -1 + t * 5 : t * 0.35;
}
interface BoardOpt { n?: number; upright?: boolean; nails?: 'iron' | 'peg' | null; gap?: number; ends?: readonly (number | null)[]; lines?: number; worn?: RGB | null; nail?: RGB }
/** Boards side by side (lying down, or upright), with grain, worn edges and nails near their ends. */
function boards(f: Face, base: RGB, seed: number, o: BoardOpt = {}): Face {
  const { n = 3, upright = false, nails = 'iron', gap = 0.012, ends = [0, null, 0], lines = 4, worn = null } = o;
  const bw = 1 / n;
  f.each((u, v) => {
    const a = upright ? v : u, x = upright ? u : v;
    const k = Math.min(n - 1, Math.floor(x / bw)), lx = x - (k + 0.5) * bw;
    const wob = (noise(a, k / n, 4, n, seed + 5) - 0.5) * 0.012;
    let d = bw / 2 - gap - Math.abs(lx + wob);
    const e = ends[k % ends.length];
    if (e !== null && e !== undefined) d = Math.min(d, Math.abs(near(a - e)) - gap * 0.8);
    const face = sm(0, 0.026, d);
    const gr = grain(a + k * 0.37, (lx / bw + 0.5) * 0.98, seed + k * 11, lines);
    const chip = worn ? sm(0.61, 0.66, noise(a + noise(a, x, 5, 5, seed) * 0.12, x, 4, 13, seed + 21) * 0.8 + noise(a, x, 11, 24, seed + 25) * 0.2 + sm(0.05, 0.0, d) * 0.07) : 0;
    let c = tone(base, (jit(k, seed) - 0.5) * 0.2 + (gr < 0 ? gr * 0.2 : gr * 0.12));
    if (worn) c = mix(c, tone(worn, gr * 0.16), chip);
    return { h: d < 0 ? 0 : 0.036 * face + (gr < 0 ? gr * 0.007 : 0.002) * face - chip * 0.006, c: mix(tone(base, -0.68), c, sm(-0.003, 0.008, d)) };
  });
  if (nails) for (let k = 0; k < n; k++) {
    if (ends[k % ends.length] === null) continue;
    for (const a of [0.1, 0.9]) {
      const [cx, cy] = upright ? [(k + 0.5) * bw, a] : [a, (k + 0.5) * bw];
      rivet(f, cx, cy, nails === 'iron' ? 0.034 : 0.024, 0.036, nails === 'iron' ? (o.nail ?? [0.46, 0.45, 0.5]) : tone(base, -0.45));
    }
  }
  return f;
}
/** A domed nail head with a dark ring round it. */
function rivet(f: Face, cx: number, cy: number, r: number, base: number, col: RGB): void {
  f.lay(cx, cy, r * 1.35, r * 1.35, 0, 0, (a, b) => (Math.hypot(a, b) < 1 ? base - 0.012 : null), () => tone(col, -0.72), { force: true });
  f.lay(cx, cy, r, r, 0, base, (a, b) => { const q = a * a + b * b; return q < 1 ? 0.022 * Math.sqrt(1 - q) : null; }, () => col, { g: 0.6, force: true });
}

/** A twisted rope along a line that crosses the whole face (`across` = lying, else standing) at place p. */
function rope(f: Face, across: boolean, p: number, hw: number, base: number, col: RGB, turns = 9): void {
  f.each((u, v, i) => {
    const a = across ? u : v, x = near((across ? v : u) - p) / hw;
    if (Math.abs(x) > 1.35) return null;
    if (Math.abs(x) > 1) return f.h[i]! < base ? { c: tone(f.col(i), -0.3) } : null;
    const s = Math.abs(near(a * turns + x * 0.55)) * 2; // 0 in a strand's middle, 1 between two
    const h = base + Math.sqrt(1 - x * x) * hw * 0.85 - sm(0.62, 1, s) * 0.02;
    if (h < f.h[i]!) return null;
    return { h, c: tone(col, 0.1 - sm(0.55, 1, s) * 0.42), g: 0 };
  });
}

/** A pointed leaf or a blunt straw end. */
const leafShape = (a: number, b: number): number | null => {
  const t = (b + 1) / 2; // 0 at the stem, 1 at the tip
  const w = t < 0.45 ? 0.72 + 0.28 * Math.sin((t / 0.45) * 1.57) : Math.pow(Math.max(0, 1 - (t - 0.45) / 0.55), 0.62);
  if (Math.abs(a) > w) return null;
  return 0.012 * (1 - (a / w) ** 2) - (Math.abs(a) < 0.09 ? 0.003 : 0) + t * 0.018;
};
/** Leaves hanging over the top edge of a side: two or three rows, the front row longest. `deep` = how far they come down. */
function leafFringe(f: Face, col: RGB, seed: number, deep = 0.32): void {
  const r = rng(seed);
  for (const [row, n, y, len] of [[0, 6, 0.4, 0.62], [1, 7, 0.14, 0.52], [2, 7, -0.12, 0.42]] as const)
    for (let i = 0; i < n; i++) {
      const cx = (i + 0.5 + (row % 2) * 0.5 + (r() - 0.5) * 0.35) / n;
      const c = tone(col, (r() - 0.5) * 0.24 + row * 0.05 - 0.04);
      const hl = (len * deep) / 2 * (0.85 + r() * 0.35);
      f.lay(cx, y * deep + hl * 0.95, 0.098, hl, (r() - 0.5) * 0.5, 0.05 + row * 0.022, leafShape, (a, b) => tone(c, b * -0.05 + (Math.abs(a) < 0.1 ? -0.1 : 0)), { clipY: true });
    }
}
/** Leaves scattered over the whole face (a grass top, a hedge). */
function leafCover(f: Face, col: RGB, seed: number, n: number, size: number, dark = -0.5, spread = 0.22): void {
  f.each(() => ({ h: 0, c: tone(col, dark) }));
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const lift = 0.01 + (i / n) * 0.05;
    const c = tone(col, (i / n - 0.55) * spread * 1.6 + (r() - 0.5) * 0.12);
    f.lay(r(), r(), size * (0.42 + r() * 0.14), size, f.top ? r() * 6.28 : (r() - 0.5) * 2.2, lift, leafShape, (a, b) => tone(c, b * 0.06 + (Math.abs(a) < 0.1 ? -0.12 : 0)));
  }
}
/** Soft moss in the joints and on the lids of the stones that lie there. `share` = how much of the face. */
function moss(f: Face, col: RGB, seed: number, share: number, fromTop: number): void {
  f.each((u, v, i) => {
    const n = fbm(u, v, 3, 3, seed) * 0.86 + noise(u, v, 13, 13, seed + 4) * 0.14;
    const low = sm(0.05, 0.005, f.h[i]!) * 0.1;
    // it gathers on the upper and lower edge of a side (the ledge), so two blocks share one cushion
    const edge = f.top ? 0 : Math.max(sm(fromTop, 0, v), sm(1 - fromTop * 0.55, 1, v) * 0.9) * 0.26;
    const k = n + low + edge - (1 - share);
    if (k < 0) return null;
    const p = tuft(u, v, 17, seed + 9);
    return { h: Math.max(f.h[i]!, 0.036) + sm(0, 0.05, k) * 0.022 + p * 0.012, c: tone(col, (p - 0.5) * 0.4 - sm(0.04, 0, k) * 0.25), g: 0 };
  });
}
function pebbles(f: Face, pts: readonly (readonly [number, number, number])[], col: RGB, base: number, seed = 1, clipY = false): void {
  pts.forEach(([x, y, r], i) => {
    const c = tone(col, (jit(i, seed) - 0.5) * 0.3);
    f.lay(x, y, r, r * 0.8, jit(i, 7) * 3, base, (a, b) => { const q = a * a + b * b; return q < 1 ? r * 0.55 * Math.pow(1 - q, 0.45) : null; }, () => c, { clipY });
  });
}
const earth = (f: Face, c: RGB, seed: number, rough = 0.04): Face => f.each((u, v) => {
  const n = fbm(u, v, 5, 5, seed), m = noise(u, v, 13, 13, seed + 3);
  return { h: n * rough + m * 0.008, c: tone(c, (n - 0.5) * 0.24 + (m - 0.5) * 0.08) };
});

/** Straw or reed: many thin stalks laid in coats, each coat with a ragged foot over the one below. */
function coats(f: Face, col: RGB, dark: RGB, seed: number, n: number, blunt = true): void {
  const r = rng(seed);
  f.each(() => ({ h: 0, c: dark }));
  const strip = (cx: number, y0: number, len: number, w: number, ang: number, lift: number, c: RGB): void => {
    f.lay(cx, y0 + len / 2, w, len / 2, ang, lift, (a, b) => {
      const end = blunt ? 1 - 0.1 * Math.abs(a) : 1 - Math.abs(a) * 0.5;
      if (b > end) return null;
      return 0.014 * (1 - a * a * a * a) + (b + 1) * 0.02 - (Math.abs(near(a * 1.5)) < 0.08 ? 0.0035 : 0);
    }, (a, b) => tone(c, (b < -0.35 ? (b + 0.35) * 0.55 : b * 0.05) - (Math.abs(near(a * 1.5)) < 0.09 ? 0.16 : 0)));
  };
  // the coats wrap: the lowest one first, every next one above it; the last again so the tile closes
  for (let k = n; k >= -1; k--) {
    const y = (k / n) - 0.02;
    for (let i = 0; i < 9; i++) {
      const c = tone(col, (r() - 0.45) * 0.3);
      // a coat is the same on both sides of the seam: its seed follows its place
      const rr = rng(seed + 50 + (((k % n) + n) % n) * 31 + i);
      strip((i + rr() * 0.5 + (k & 1) * 0.5) / 9, y, (1 / n) * (1.22 + rr() * 0.36), 0.066 + rr() * 0.018, (rr() - 0.5) * 0.22, 0.012 + (n - k) * 0.0001, tone(c, (rr() - 0.5) * 0.16));
    }
  }
}

/** Frame and facets of a cut stone or a glass block: eight sides, light ones above. `w` = the width of the slanting edge. */
function cut(f: Face, ramp: { deep: RGB; mid: RGB; light: RGB; glint: RGB }, w = 0.105, ch = 0.115): void {
  if (joined) return;
  f.each((u, v, i) => {
    const s = octD(u, v, ch);
    const d = s.d;
    if (d > w + 0.022) return null;
    const cheek = { t: 0.62, tl: 0.95, tr: 0.75, l: 0.3, r: 0.12, bl: 0.5, br: 0.3, b: 0 }[s.side]!;
    let c = cheek < 0.5 ? mix(ramp.deep, ramp.mid, cheek * 2) : mix(ramp.mid, ramp.light, cheek * 2 - 1);
    c = tone(c, (0.5 - v) * 0.12 + (fbm(u, v, 3, 3, 4) - 0.5) * 0.16);
    if (d < 0) return { h: 0, c: tone(ramp.deep, -0.16), g: 0, e: 0 }; // the notch where four corners meet
    // the crisp line where the slant meets the flat face, light above, soft below
    const line = sm(0.013, 0.002, Math.abs(d - w - 0.004));
    if (d > w && line < 0.05) return null;
    const lit = v < 0.5 ? 0.85 : 0.5;
    const seam = sm(0.012, 0.0, s.gap) * 0.55;
    c = mix(mix(c, ramp.glint, seam), ramp.glint, line * lit);
    const outer = sm(0.012, 0, d) * 0.55;
    return { h: d > w ? f.h[i]! : 0.05 * sm(0, w, d), c: tone(c, -outer), g: 0.4, e: 0 };
  });
}
type Side = 't' | 'b' | 'l' | 'r' | 'tl' | 'tr' | 'bl' | 'br';
function octD(u: number, v: number, ch: number): { d: number; side: Side; gap: number } {
  const all: [Side, number][] = [['t', v], ['b', 1 - v], ['l', u], ['r', 1 - u], ['tl', (u + v - ch) * 0.7071], ['tr', (1 - u + v - ch) * 0.7071], ['bl', (u + 1 - v - ch) * 0.7071], ['br', (2 - u - v - ch) * 0.7071]];
  all.sort((a, b) => a[1] - b[1]);
  return { d: all[0]![1], side: all[0]![0], gap: all[1]![1] - all[0]![1] };
}

/** Big glassy planes (obsidian, the inside of a cut stone): flat facets that lean away from each other. */
function planes(f: Face, pts: readonly (readonly [number, number])[], cols: (id: number, k: number) => RGB, seed: number, o: { lean?: number; line?: RGB; lineK?: number; g?: number } = {}): Face {
  const { lean = 0.16, line = [1, 1, 1], lineK = 0.5, g = 0.5 } = o;
  return f.each((u, v) => {
    const c = cell(u, v, pts, 400);
    const a = jit(c.id, seed) * 6.28;
    const h = (c.dx * Math.cos(a) + c.dy * Math.sin(a)) * lean;
    return { h: 0.05 + h, c: mix(cols(c.id, jit(c.id, seed + 2) + (c.dy + c.dx * 0.4) * 1.2), line, sm(0.012, 0.001, c.d) * lineK * (0.4 + 0.6 * jit(c.id, 5))), g };
  });
}

function star4(x: number, y: number, r: number): number { // 1 inside a four-point star, soft edge
  const a = Math.abs(x) / r, b = Math.abs(y) / r;
  return sm(1.04, 0.94, Math.pow(a, 0.5) + Math.pow(b, 0.5));
}
const sparks = (f: Face, list: readonly (readonly [number, number, number])[], c: RGB, e: number): void => {
  f.each((u, v, i) => {
    let k = 0;
    for (const [x, y, r] of list) k = Math.max(k, star4(near(u - x), near(v - y), r));
    return k > 0.02 ? { c: mix(f.col(i), c, k), e: Math.max(f.e[i]!, k * e) } : null;
  });
};

// ---------- the 32 x 32 drawing as a relief ----------

const BLUES: ReadonlySet<string> = new Set(['navy', 'sky', 'cyan']);
const GREYS: Readonly<Record<string, PaletteName>> = { navy: 'dusk', sky: 'slate', cyan: 'silver' };
const NAMES = new Map(PALETTE.map((h, i) => [h.toLowerCase(), PALETTE_NAMES[i]!]));
export function drawing(look: BlockLook, top: boolean): string[] {
  const px: string[] = new Array<string>(1024).fill('#000000');
  const g = {
    fillStyle: '#000000',
    fillRect(x: number, y: number, w: number, h: number) {
      for (let j = Math.max(0, Math.round(y)); j < Math.min(32, Math.round(y + h)); j++) for (let i = Math.max(0, Math.round(x)); i < Math.min(32, Math.round(x + w)); i++) px[j * 32 + i] = String(this.fillStyle).toLowerCase();
    },
    clearRect() {}, save() {}, restore() {},
  };
  let s = 7;
  drawPattern(g as unknown as CanvasRenderingContext2D, () => (s = (s * 16807) % 2147483647) / 2147483647, look, top, false);
  return px;
}
export function sketch(f: Face, look: BlockLook, top: boolean, o: { own?: ReadonlyMap<string, RGB>; relief?: number } = {}): Face {
  const px = drawing(look, top);
  const col = new Map<string, RGB>();
  // the pixel ramps shade white and grey with blue: on a painted face that reads as a blue outline, so a block without blue gets greys
  const blue = [look.base, look.detail, look.top, look.mortar ?? ''].some((n) => BLUES.has(n));
  for (const h of new Set(px)) {
    const n = NAMES.get(h);
    col.set(h, o.own?.get(h) ?? (n ? paint(blue ? n : (GREYS[n] ?? n)) : rgb(h)));
  }
  const lum = (c: RGB): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
  return f.each((u, v) => {
    const x = u * 32 - 0.5, y = v * 32 - 0.5, xi = Math.round(x), yi = Math.round(y);
    const w = new Map<string, number>();
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      const h = px[((yi + j + 32) % 32) * 32 + ((xi + i + 32) % 32)]!;
      w.set(h, (w.get(h) ?? 0) + Math.exp(-((x - xi - i) ** 2 + (y - yi - j) ** 2) * 1.35));
    }
    let r = 0, g = 0, b = 0, t = 0;
    for (const [h, k0] of w) { const k = k0 ** 5, c = col.get(h)!; r += c[0] * k; g += c[1] * k; b += c[2] * k; t += k; }
    const c: RGB = [r / t, g / t, b / t];
    const n = fbm(u, v, 7, 7, 5) - 0.5;
    return { h: lum(c) * 0.05 * (o.relief ?? 1) + n * 0.008, c: tone(c, n * 0.12), g: 0 };
  });
}

// ---------- the patterns ----------

const ROWS4 = [[0.12, 0.68], [0.4, 0.94], [0.2, 0.74], [0.48, 0.02]].map((r) => [...r].sort((a, b) => a - b));
const BIG = [[0.2, 0.16], [0.66, 0.2], [0.28, 0.66], [0.62, 0.62], [0.93, 0.84]] as const;
const BIG_TOP = [[0.24, 0.28], [0.72, 0.34], [0.3, 0.76], [0.78, 0.86]] as const;

type Draw = (f: Face, k: Ink, look: BlockLook) => void | { relief?: number; edge?: number; ao?: number };
const P: Record<string, Draw> = {
  // ----- stone and earth
  stone: (f, k) => { stones(f, f.top ? BIG_TOP : BIG, k.b, k.seed, { bevel: 0.045, round: 70, facet: 0.012 }); },
  cobble: (f, k) => { stones(f, scatter(12, k.seed + (f.top ? 3 : 1), 0.25), k.b, k.seed, { gap: 0.014, bevel: 0.08, deep: 0.06, round: 55, joint: k.m ?? undefined, vary: 0.14 }); },
  gravel: (f, k) => {
    stones(f, scatter(26, k.seed + (f.top ? 3 : 1), 0.17), k.b, k.seed, { gap: 0.01, bevel: 0.06, deep: 0.045, round: 80, vary: 0.2, facet: 0.006 });
    f.each((u, v, i) => { const c = cell(u, v, scatter(26, k.seed + (f.top ? 3 : 1), 0.17), 200); return c.id % 5 === 2 ? { c: mix(f.col(i), k.d, 0.6) } : null; });
  },
  knapped: (f, k) => { stones(f, scatter(14, k.seed + (f.top ? 3 : 1), 0.23), tone(k.b, 0.06), k.seed, { gap: 0.02, bevel: 0.035, deep: 0.045, joint: k.m ?? undefined, g: 0.8, facet: 0.05, vary: 0.2 }); },
  nodule: (f, k) => { stones(f, scatter(7, k.seed + (f.top ? 3 : 2), 0.33), tone(k.b, 0.05), k.seed, { gap: 0.028, bevel: 0.11, deep: 0.075, round: 40, joint: k.m ?? undefined, g: 0.9, vary: 0.16 }); },
  ashlar: (f, k) => { bricks(f, f.top ? [[0.3, 0.85], [0.05, 0.6]] : [[0.12, 0.72], [0.42, 0.98]], k.b, k.m ?? tone(k.b, -0.45), k.seed, { gap: 0.012, r: 0.04, bevel: 0.035, deep: 0.036, vary: 0.09 }); },
  brick: (f, k) => { bricks(f, ROWS4, k.b, k.m ?? tone(k.b, -0.45), k.seed); },
  tile: (f, k) => { bricks(f, [[0.25, 0.75], [0, 0.5]], k.b, k.m ?? tone(k.b, -0.45), k.seed); },
  sea_brick: (f, k) => { bricks(f, ROWS4, k.b, k.m ?? tone(k.b, -0.45), k.seed, { g: 0.9, vary: 0.2 }); f.each((u, v, i) => (f.h[i]! > 0.01 && noise(u, v, 3, 4, 8) > 0.6 ? { c: mix(f.col(i), k.d, 0.45) } : null)); },
  icebrick: (f, k) => {
    if (f.top) { snow(f, k.b, 5); f.each((u, v, i) => { const s = flake(u - 0.5, v - 0.5, 0.36); return s > 0 ? { c: mix(f.col(i), [0.5, 0.78, 0.93], s * 0.8), h: f.h[i]! - s * 0.02 } : null; }); return; }
    bricks(f, ROWS4.slice(0, 3), k.b, rgb('#3f86b8'), k.seed, { g: 0.9, vary: 0.16, bevel: 0.05, deep: 0.045 });
    icicles(f, [0.95, 0.98, 1], k.seed, 0.2);
  },
  strata: (f, k) => {
    // sandstone: broad slabs with rolling joints, the drift of the sand in every face
    const pts = f.top ? ([[0.3, 0.2], [0.75, 0.48], [0.25, 0.8]] as const) : ([[0.35, 0.14], [0.9, 0.36], [0.4, 0.55], [0.95, 0.72], [0.45, 0.92]] as const);
    f.each((u, v) => {
      const wv = v + Math.sin(u * 6.283) * 0.035 + (noise(u, v, 3, 3, k.seed) - 0.5) * 0.08;
      const c = cell(u + (noise(u, v, 3, 3, k.seed + 2) - 0.5) * 0.09, wv, pts, 60, 0.62, 1.5);
      const d = c.d - 0.006;
      const face = sm(0, 0.05, d);
      const lay = near(wv * 5 + noise(u, v, 2, 3, 9) * 1.2);
      return { h: 0.042 * face + Math.abs(lay) * 0.012 * face, c: mix(k.d, tone(k.b, (jit(c.id, 3) - 0.5) * 0.18 + lay * 0.12 + (fbm(u, v, 5, 5, 4) - 0.5) * 0.14), sm(-0.01, 0.012, d)) };
    });
  },
  fleck: (f, k) => {
    stones(f, f.top ? BIG_TOP : BIG, k.b, k.seed + 3, { bevel: 0.045, round: 70, facet: 0.012 });
    const q = scatter(46, k.seed + 8, 0.11);
    f.each((u, v, i) => {
      if (f.h[i]! < 0.02) return null;
      const c = cell(u, v, q, 300);
      const s = 0.012 + jit(c.id, 2) * 0.02;
      if (Math.hypot(c.dx, c.dy * 1.3) > s) return null;
      return { c: mix(f.col(i), c.id % 3 === 0 ? tone(k.b, 0.45) : k.d, 0.75) };
    });
  },
  slab: (f, k) => {
    // polished: one smooth slab per block side with a soft reflection
    f.each((u, v) => {
      const d = Math.min(0.5 - Math.abs(near(u - 0.5)), 0.5 - Math.abs(near(v - 0.5)));
      const n = fbm(u, v, 3, 3, k.seed);
      const shine = sm(0.16, 0, Math.abs(near(u + v - 0.78 + (n - 0.5) * 0.12)) - 0.03) * 0.22 + sm(0.022, 0, Math.abs(near(u + v - 1.08))) * 0.16;
      const vein = sm(0.02, 0, Math.abs(near(u - v * 2 + (fbm(u, v, 3, 3, k.seed + 5) - 0.5) * 0.9)));
      return { h: 0.03 * sm(0.004, 0.03, d), c: mix(tone(k.m ?? k.b, -0.35), tone(mix(k.b, k.d, vein * 0.25 + (n - 0.5) * 0.25), shine + 0.03), sm(0.002, 0.01, d)), g: 0.5 };
    });
  },
  mosaic: (f, k) => { tiles(f, 4, (x, y) => tone((x + y) % 2 ? k.b : mix(k.b, k.d, 0.42), (jit(x * 5 + y, 3) - 0.5) * 0.14), k.m ?? tone(k.b, -0.4), 0.012, 0.8); },
  hextile: (f, k) => {
    // eight-sided glazed tiles with a small square set between them
    f.each((u, v) => {
      const x = Math.abs(near(u * 2 - 0.5)) / 2, y = Math.abs(near(v * 2 - 0.5)) / 2;
      const big = Math.min(0.25 - x, 0.25 - y, (0.385 - x - y) * 0.7071) - 0.011;
      const small = (x + y - 0.385) * 0.7071 - 0.011;
      const d = Math.max(big, small);
      const dot = small > big;
      const id = Math.floor(u * 2) + Math.floor(v * 2) * 2;
      const c = dot ? k.d : tone(k.b, (jit(id, k.seed) - 0.5) * 0.12 + sm(0.1, 0, Math.abs(near(u * 2 + v * 2 - 0.6)) * 0.5) * 0.12);
      return { h: d < 0 ? 0 : 0.032 * sm(0, 0.03, d), c: mix(k.m ?? tone(k.b, -0.4), c, sm(-0.003, 0.006, d)), g: 0.9 };
    });
  },
  soil: (f, k) => {
    if (k.id === 'kaolin') { // potter's white clay: big soft cut slabs, the wire's drag in every one
      P.plain!(f, { ...k, seed: 11 }, {} as BlockLook);
      f.each((u, v, i) => { const w = Math.sin((v * 7 + u + noise(u, v, 3, 3, 8) * 1.4) * 6.283); return { h: f.h[i]! + w * 0.004, c: tone(f.col(i), w * 0.03) }; });
      return { edge: 0.8 };
    }
    if (k.id === 'dirt' && f.top) { leafCover(f, k.b, 12, 120, 0.13, -0.3, 0.16); return { ao: 0.8 }; }
    earth(f, k.b, k.seed);
    const stone: RGB = k.id === 'dirt' ? [0.66, 0.5, 0.4] : mix(k.b, k.d, 0.5);
    pebbles(f, f.top ? [[0.2, 0.25, 0.05], [0.7, 0.15, 0.036], [0.52, 0.55, 0.06], [0.14, 0.76, 0.036], [0.84, 0.68, 0.05], [0.42, 0.88, 0.032]] : [[0.2, 0.52, 0.05], [0.72, 0.5, 0.062], [0.46, 0.78, 0.08], [0.12, 0.84, 0.036], [0.86, 0.82, 0.044], [0.46, 0.46, 0.03], [0.93, 0.6, 0.028], [0.26, 0.96, 0.03]], stone, 0.016);
    if (k.id === 'dirt') leafFringe(f, rgb('#7db424'), 5);
  },
  tilled: (f, k) => {
    if (!f.top) { earth(f, tone(k.b, -0.12), 4); pebbles(f, [[0.24, 0.5, 0.05], [0.7, 0.62, 0.06], [0.4, 0.82, 0.045], [0.9, 0.9, 0.035]], tone(k.b, 0.12), 0.014); leafFringe(f, paint('forest'), 8, 0.2); return; }
    f.each((u, v) => { const r = Math.cos(v * 3 * 6.283), n = fbm(u, v, 6, 6, 3); return { h: r * 0.05 + n * 0.035, c: tone(paint('walnut'), r * 0.1 + (n - 0.5) * 0.3 - 0.12) }; });
    for (const [x, y] of [[0.22, 0.16], [0.72, 0.5], [0.3, 0.83], [0.8, 0.16]] as const)
      for (const a of [-1.1, 0, 1.1]) f.lay(x + Math.sin(a) * 0.05, y - Math.cos(a) * 0.045, 0.035, 0.065, a + Math.PI, 0.08, leafShape, () => paint('lime'));
  },
  plain: (f, k) => {
    // clay: soft low facets with a few deeper creases, no straight line
    const q = scatter(f.top ? 6 : 7, k.seed + (f.top ? 5 : 2), 0.3);
    f.each((u, v) => {
      const wu = u + (noise(u, v, 4, 4, 2) - 0.5) * 0.1, wv = v + (noise(u, v, 4, 4, 5) - 0.5) * 0.1;
      const c = cell(wu, wv, q, 90), a = jit(c.id, 4) * 6.28;
      const n = fbm(u, v, 4, 4, 9) - 0.5;
      return { h: 0.013 * sm(0, 0.04, c.d) + (c.dx * Math.cos(a) + c.dy * Math.sin(a)) * 0.1 + n * 0.035, c: tone(mix(k.d, k.b, 0.55 + 0.45 * sm(0, 0.03, c.d)), (jit(c.id, 8) - 0.5) * 0.14 + n * 0.2) };
    });
    return { edge: 0.8 };
  },
  trowel: (f, k) => { f.each((u, v) => { const w = Math.sin((v * 4 + Math.sin(u * 6.283) * 0.22 + noise(u, v, 3, 3, 4) * 0.7) * 6.283), n = fbm(u, v, 9, 9, 2) - 0.5; return { h: w * 0.016 + n * 0.012, c: tone(k.b, w * 0.07 + n * 0.14), g: k.id === 'glaze' ? 0.9 : 0 }; }); },
  ripple: (f, k) => { f.each((u, v) => { const t = wrap1(v * 5 + Math.sin(u * 6.283) * 0.35 + noise(u, v, 3, 3, 6) * 0.9), h = t < 0.7 ? t / 0.7 : (1 - t) / 0.3, n = noise(u, v, 30, 30, 2) - 0.5; return { h: h * 0.022, c: tone(mix(k.b, k.d, 0.18), (h - 0.5) * 0.14 + n * 0.06) }; }); },
  plaster: (f, k) => {
    f.each((u, v) => { const n = fbm(u, v, 3, 3, k.seed), m = noise(u, v, 9, 9, 4); return { h: n * 0.05 + m * 0.012, c: tone(k.b, (n - 0.5) * 0.26) }; });
    if (!f.top) f.each((u, v, i) => { // a stencilled frieze along the foot
      const y = (v - 0.84) / 0.075, x = near(u * 4) * 2;
      if (Math.abs(y) > 1.25) return null;
      const line = sm(0.12, 0, Math.abs(Math.abs(y) - 1.1)), dia = sm(0.1, -0.05, Math.abs(x) + Math.abs(y) - 0.72);
      return { c: mix(f.col(i), line > dia ? (k.m ?? k.d) : k.d, Math.max(line * 0.8, dia * 0.85)) };
    });
  },
  limewash: (f, k) => { bricks(f, ROWS4, mix(k.b, [1, 1, 1], 0.25), tone(k.b, -0.16), k.seed, { gap: 0.009, r: 0.03, bevel: 0.04, deep: 0.018, vary: 0.05 }); f.each((u, v, i) => (fbm(u, v, 3, 3, 7) > 0.63 ? { c: mix(f.col(i), k.d, 0.55 * sm(0.63, 0.67, fbm(u, v, 3, 3, 7))), h: f.h[i]! - 0.008 } : null)); },
  marble: (f, k) => {
    f.each((u, v) => {
      const w = (fbm(u, v, 3, 3, k.seed) - 0.5) * 0.7;
      const a = Math.abs(near(u + v * 2 + w)), b = Math.abs(near(u * 2 + v * 3 + w * 1.6 + 0.4));
      const s = sm(0.1, 0, a) * 0.42 + sm(0.022, 0, a) * 0.5 + sm(0.03, 0, b) * 0.28;
      return { h: 0.02 - s * 0.004, c: tone(mix(k.b, k.d, clamp(s)), (fbm(u, v, 2, 2, 5) - 0.5) * 0.08), g: 0.4 };
    });
  },
  snow: (f, k) => { snow(f, f.top ? k.b : [0.93, 0.96, 1], k.seed); },
  metal: (f, k) => {
    f.each((u, v) => {
      const d = Math.min(u, v, 1 - u, 1 - v), n = fbm(u, v, 6, 6, 4) - 0.5;
      const rim = sm(0.085, 0.075, d);
      const beat = cell(u, v, HAMMER, 60);
      const sheen = sm(0.2, 0, Math.abs(u + v - 0.86)) * 0.22 * (1 - rim);
      return { h: sm(0, 0.02, d) * 0.02 + rim * 0.028 + (1 - rim) * beat.d * 0.1, c: tone(rim ? mix(k.b, k.d, 0.35) : k.b, n * 0.18 + sheen), g: 0.8 };
    });
    for (const [x, y] of [[0.13, 0.13], [0.87, 0.13], [0.13, 0.87], [0.87, 0.87]] as const) rivet(f, x, y, 0.052, 0.04, mix(k.b, [1, 0.8, 0.45], 0.5));
  },
  // ----- wood and plants
  planks: (f, k) => { boards(f, k.b, k.seed, { upright: f.top }); },
  steps: (f, k) => { boards(f, k.b, k.seed, { ends: [null, null, null], nails: null }); if (f.top) f.each((u, v, i) => (v > 0.76 ? { c: mix(f.col(i), k.d, 0.4 * sm(0.76, 0.8, v)), h: f.h[i]! + 0.012 } : null)); },
  painted: (f, k) => { boards(f, k.b, k.seed, { n: 4, upright: true, worn: k.m, nails: 'peg', ends: [0, 0, 0, 0], gap: 0.009 }); },
  dock: (f, k) => { boards(f, k.b, k.seed, { n: 4, ends: [null], nails: null, gap: 0.014 }); for (const x of [0.25, 0.75]) rope(f, false, x, 0.052, 0.04, k.d, 8); },
  landing: (f, k) => { boards(f, k.b, k.seed, { n: 4, ends: [null], nails: null, gap: 0.014 }); for (const x of [0.25, 0.75]) rope(f, false, x, 0.052, 0.04, k.d, 8); },
  timber: (f, k) => {
    f.each((u, v) => { const n = fbm(u, v, 4, 4, 6); return { h: n * 0.025, c: tone(k.b, (n - 0.5) * 0.18) }; });
    const beam = (d: number, a: number, x: number, hw: number, lift: number) => (Math.abs(d) < hw ? { h: lift + 0.03 * sm(hw, hw - 0.025, Math.abs(d)), c: tone(k.d, grain(a, x * 0.98, 5, 3) * 0.16) } : null);
    if (f.top) { f.each((u, v) => beam(near(v - 0.5), u, near(v - 0.5) / 0.3 + 0.5, 0.14, 0.05)); return; }
    f.each((u, v) => { const d = (u + v - 1) * 0.7071; return beam(d, wrap1((u - v) * 0.5), d / 0.2 + 0.5, 0.075, 0.03); });
    f.each((u, v) => { const d = near(v); return beam(d, u, d / 0.24 + 0.5, 0.1, 0.05); });
    for (const x of [0.12, 0.88]) for (const y of [0.05, 0.95]) rivet(f, x, y, 0.018, 0.078, tone(k.d, 0.3));
  },
  logs: (f, k, look) => {
    const bark = k.id === 'driftwood_log' || k.id === 'weathered_oak' ? paint(look.base) : tone(paint(look.base), 0.02);
    if (f.top) {
      f.each((u, v) => {
        const x = u - 0.5, y = v - 0.5, a = Math.atan2(y, x), r = Math.hypot(x, y) * (1 + 0.05 * Math.sin(a * 3 + 1) + 0.03 * Math.sin(a * 5));
        const sq = Math.max(Math.abs(x), Math.abs(y));
        const rim = Math.max(r * 0.92, sq); // the bark fills the corners of the block
        if (rim > 0.435) return { h: 0.05 + noise(u, v, 11, 11, 3) * 0.03, c: tone(bark, (noise(u, v, 11, 11, 3) - 0.5) * 0.4) };
        const g = Math.abs(near(r * 11 + noise(u, v, 4, 4, 2) * 0.5)) * 2, crack = sm(0.02, 0, Math.abs(Math.sin(a * 1.5 + 0.6)) * r) * sm(0.05, 0.12, r) * sm(0.4, 0.25, r);
        return { h: 0.03 + g * 0.006 - crack * 0.02 - sm(0.41, 0.435, rim) * 0.02, c: tone(mix(k.b, k.d, sm(0.5, 0, g) * 0.35 + crack * 0.5), (0.3 - r) * 0.2) };
      });
      return;
    }
    f.each((u, v) => {
      const w = u * 6 + (noise(u, v, 3, 2, k.seed) - 0.5) * 1.3 + (noise(u, v, 6, 5, 9) - 0.5) * 0.5, t = Math.abs(near(w)) * 2, n = noise(u, v, 12, 4, 5);
      return { h: 0.055 * Math.pow(sm(0, 0.75, t), 0.8) + n * 0.02, c: tone(mix(k.d, bark, 0.72), (t - 0.6) * 0.32 + (n - 0.5) * 0.24) };
    });
    f.lay(0.4, 0.42, 0.075, 0.095, 0.1, 0.05, (a, b) => { const q = Math.hypot(a, b); return q < 1 ? 0.018 * Math.abs(Math.cos(q * 7)) : null; }, (a, b) => tone(mix(bark, k.d, 0.5), Math.hypot(a, b) < 0.35 ? -0.5 : -0.05));
  },
  parquet: (f, k) => {
    f.each((u, v) => {
      const cx = Math.floor(u * 2), cy = Math.floor(v * 2), turn = (cx + cy) % 2 === 1;
      const lu = wrap1(u * 2), lv = wrap1(v * 2), a = turn ? lv : lu, x = turn ? lu : lv;
      const s = Math.min(2, Math.floor(x * 3)), d = Math.min(1 / 6 - Math.abs(x - (s + 0.5) / 3), Math.min(a, 1 - a)) / 2 - 0.004;
      const g = grain(a * 0.5 + s * 0.3, (x * 3 - s) * 0.98, s + cx * 3 + cy * 7, 3);
      return { h: 0.018 * sm(0, 0.014, d), c: mix(tone(k.b, -0.6), tone(mix(k.b, k.d, jit(s + cx * 5 + cy * 9, 3) * 0.4), g * 0.12), sm(-0.002, 0.005, d)), g: 0.6 };
    });
  },
  herringbone: (f, k) => {
    f.each((u, v) => {
      // two columns of slanting blocks that meet in a zigzag
      const half = u < 0.5 ? 0 : 1, x = wrap1(u * 2), t = v * 4 + (half ? x : 1 - x) * 1;
      const id = Math.floor(t) % 4, y = wrap1(t), d = Math.min(Math.min(y, 1 - y) * 0.177, Math.min(x, 1 - x) * 0.5) - 0.01;
      const g = grain(wrap1(x * 0.5 + id * 0.2), y * 0.98, id + half * 9, 3);
      return { h: d < 0 ? 0 : 0.032 * sm(0, 0.024, d), c: mix(tone(k.b, -0.62), tone(mix(k.b, k.d, (jit(id + half * 4, 2)) * 0.5), g * 0.16), sm(-0.002, 0.007, d)) };
    });
  },
  lattice: (f, k) => {
    f.each((u, v) => ({ h: 0, c: tone(k.d, (fbm(u, v, 4, 4, 2) - 0.5) * 0.2 - 0.25) }));
    for (const s of [1, -1]) f.each((u, v, i) => {
      const w = near((u + s * v) * 2) / 2 * 0.7071 * 2, hw = 0.062;
      if (Math.abs(w) > hw) return null;
      const h = (s > 0 ? 0.03 : 0.052) + 0.018 * sm(hw, hw - 0.022, Math.abs(w));
      return h > f.h[i]! ? { h, c: tone(k.b, grain(wrap1((u - s * v) * 0.5 + 0.5), (w / hw + 1) * 0.49, 3 + s, 2) * 0.14 + (s > 0 ? -0.06 : 0.04)) } : null;
    });
  },
  reed: (f, k) => { coats(f, k.b, tone(k.d, -0.25), k.seed, f.top ? 2 : 3); return { ao: 1.1 }; },
  straw: (f, k) => { coats(f, k.b, tone(k.d, -0.2), k.seed, 2, false); if (!f.top) rope(f, true, 0.5, 0.05, 0.06, k.d, 8); },
  bale: (f, k) => {
    const r = rng(k.seed);
    f.each(() => ({ h: 0, c: tone(k.b, -0.28) }));
    for (let i = 0; i < 260; i++) {
      const c = tone(k.b, (r() - 0.5) * 0.34);
      f.lay(r(), r(), 0.02 + r() * 0.012, 0.1 + r() * 0.09, (r() - 0.5) * (f.top ? 6 : 0.9), 0.008 + r() * 0.04, (a, b) => (Math.abs(a) > 1 - Math.max(0, b - 0.5) ? null : 0.013 * (1 - a * a)), (a, b) => tone(c, b * 0.1));
    }
    rope(f, true, 0.5, 0.052, 0.06, tone(k.d, 0.12), 8);
    rope(f, false, 0.5, 0.052, 0.075, tone(k.d, 0.12), 8);
  },
  cloth: (f, k) => {
    // wicker: withies woven over and under upright stakes
    const S = 4, R = 8;
    f.each((u, v) => {
      const su = near(u * S - 0.5) / S, col = Math.floor(u * S), row = Math.floor(v * R), y = wrap1(v * R) - 0.5;
      const over = (col + row) % 2 === 0;
      const stake = Math.abs(su) < 0.046 ? 0.03 + 0.03 * Math.sqrt(1 - (su / 0.046) ** 2) : -1;
      const wave = Math.cos(su * S * Math.PI) * (over ? 1 : -1);
      const withy = Math.abs(y) < 0.47 ? 0.035 + wave * 0.026 + 0.03 * Math.sqrt(1 - (y / 0.47) ** 2) - (Math.abs(near(y * 2)) < 0.07 ? 0.008 : 0) : -1;
      if (Math.max(stake, withy) < 0) return { h: 0, c: tone(k.d, -0.6) };
      return stake > withy ? { h: stake, c: tone(k.d, 0.05) } : { h: withy, c: tone(k.b, wave * 0.12 + (jit(row, 4) - 0.5) * 0.14 - (Math.abs(near(y * 2)) < 0.09 ? 0.18 : 0)) };
    });
  },
  hedge: (f, k) => { leafCover(f, k.b, k.seed, 170, 0.095, -0.62, 0.34); return { ao: 1.1 }; },
  leaves: (f, k) => { leafCover(f, k.b, k.seed, 150, 0.1, -0.55, 0.3); },
  moss: (f, k) => {
    const q = scatter(11, k.seed + 2, 0.26);
    f.each((u, v) => { const c = cell(u, v, q, 30), p = tuft(u, v, 16, 3), n = fbm(u, v, 7, 7, 2) - 0.5; return { h: 0.075 * Math.pow(sm(-0.01, 0.16, c.d), 0.7) + p * 0.016 + n * 0.01, c: tone(mix(k.d, k.b, sm(0, 0.09, c.d)), (p - 0.5) * 0.34 + (jit(c.id, 2) - 0.5) * 0.14) }; });
  },
  flowers: (f, k) => {
    if (f.top) leafCover(f, k.b, 4, 120, 0.1, -0.5, 0.26);
    else { if (k.id === 'wildflowers') earth(f, paint('oak'), 3); else boards(f, paint('oak'), 3, { upright: true, nails: 'iron' }); leafFringe(f, k.b, 6, 0.42); }
    const bloom = (x: number, y: number, r: number, c: RGB): void => {
      for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283 + x * 9; f.lay(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.46, r * 0.56, a - Math.PI / 2, 0.125, (p, q) => { const d = p * p + q * q; return d < 1 ? 0.018 * Math.sqrt(1 - d) : null; }, (_p, q) => tone(c, q * 0.12)); }
      f.lay(x, y, r * 0.36, r * 0.36, 0, 0.14, (p, q) => { const d = p * p + q * q; return d < 1 ? 0.022 * Math.sqrt(1 - d) : null; }, () => paint('gold'));
    };
    const cs = [k.d, paint('white'), paint('butter'), tone(k.d, 0.3)];
    (f.top ? [[0.24, 0.28, 0.12], [0.7, 0.22, 0.1], [0.55, 0.62, 0.125], [0.16, 0.76, 0.1], [0.86, 0.82, 0.1]] : [[0.2, 0.16, 0.095], [0.56, 0.12, 0.085], [0.84, 0.2, 0.095]]).forEach(([x, y, r], i) => bloom(x!, y!, r!, cs[i % 4]!));
  },
  toadstool: (f, k) => {
    const spot = (x: number, y: number, r: number): void => { f.lay(x, y, r, r * 0.9, 0, 0.04, (a, b) => { const q = a * a + b * b; return q < 1 ? 0.02 * Math.pow(1 - q, 0.4) : null; }, () => k.d, { force: true, e: k.id === 'fairy_cap' ? 0.8 : 0 }); };
    if (f.top) { f.each((u, v) => { const n = fbm(u, v, 3, 3, 2); return { h: n * 0.05, c: tone(k.b, (n - 0.5) * 0.2), g: 0.5 }; }); for (const s of [[0.25, 0.27, 0.12], [0.7, 0.32, 0.09], [0.4, 0.72, 0.1], [0.8, 0.78, 0.075], [0.08, 0.6, 0.05]] as const) spot(...s); return; }
    f.each((u, v) => {
      const lip = 0.53 + 0.03 * Math.cos(u * 6.283 * 2);
      if (v < lip) return { h: 0.09 * Math.sqrt(clamp((lip - v) / 0.16)) + 0.02, c: tone(k.b, 0.06 - sm(lip - 0.12, lip, v) * 0.24), g: 0.5 };
      const g = Math.abs(near(u * 12)) * 2;
      if (v < 0.68) return { h: 0.02 * g * sm(0.68, 0.6, v), c: tone(rgb('#f0d6a8'), -0.3 + g * 0.2) };
      return { h: 0.02 + fbm(u, v, 5, 2, 4) * 0.03, c: tone(rgb('#f6e6c4'), (fbm(u, v, 5, 2, 4) - 0.5) * 0.24 - sm(0.76, 0.68, v) * 0.2) };
    });
    for (const s of [[0.22, 0.2, 0.09], [0.66, 0.26, 0.08], [0.9, 0.08, 0.05], [0.44, 0.42, 0.045]] as const) spot(...s);
  },
  // ----- roofs
  shingles: (f, k) => { roof(f, k, k.id === 'slate_roof' ? 'point' : k.id === 'wood_shingles' ? 'square' : 'round'); },
  pantile: (f, k) => { roof(f, k, 'round'); },
  scallop: (f, k) => { roof(f, k, 'shell'); },
  // ----- cloth and sweets
  gingerbread: (f, k) => {
    f.each((u, v) => { const n = fbm(u, v, 7, 7, 4); return { h: n * 0.035, c: tone(rgb('#c4783c'), (n - 0.5) * 0.3) }; });
    const ice = (u: number, v: number): number => (f.top ? 0.055 - Math.abs(near((v + Math.sin(u * 12.566) * 0.07) * 2) / 2) : 0.2 + Math.abs(Math.sin(u * 12.566)) * 0.12 - v);
    f.each((u, v) => { const d = ice(u, v); return d > 0 ? { h: 0.04 + 0.04 * Math.sqrt(clamp(d / 0.05)), c: k.d, g: 0.4 } : null; });
    for (const [x, y, c] of [[0.25, 0.62, 'red'], [0.72, 0.56, 'lime'], [0.48, 0.84, 'gold'], [0.95, 0.86, 'red']] as const) if (!f.top) rivet(f, x, y, 0.05, 0.045, paint(c));
  },
  gift: (f, k) => {
    f.each((u, v) => { const s = sm(0.25, 0.2, Math.abs(near((u + v) * 3))), n = fbm(u, v, 5, 5, 2) - 0.5; return { h: 0.01 + n * 0.008, c: tone(k.b, s * 0.16 + n * 0.08), g: 0.3 }; });
    for (const across of [true, false]) f.each((u, v, i) => { const x = Math.abs(near((across ? v : u) - 0.5)); return x < 0.1 && f.h[i]! < 0.06 ? { h: 0.045 - sm(0.075, 0.1, x) * 0.01, c: tone(k.d, x > 0.076 ? -0.18 : 0.04 - x), g: 0.6 } : null; });
    if (f.top) {
      for (const [a, s] of [[0.8, 1], [0.8 + 1.57, 1], [0.8 + 3.14, 1], [0.8 + 4.71, 1]] as const) f.lay(0.5 + Math.cos(a) * 0.17, 0.5 + Math.sin(a) * 0.17, 0.115, 0.17 * s, a - Math.PI / 2, 0.06, (p, q) => { const d = p * p + q * q; return d < 1 ? 0.06 * Math.sqrt(1 - d) - (d < 0.28 ? 0.035 : 0) : null; }, (p, q) => tone(k.d, p * p + q * q < 0.28 ? -0.35 : 0.05), { g: 0.6 });
      rivet(f, 0.5, 0.5, 0.075, 0.1, k.d);
    }
  },
  window: (f, k) => {
    if (f.top) { boards(f, k.d, 3, { upright: true, nails: 'iron' }); return; }
    boards(f, k.d, 3, { ends: [null], nails: null });
    f.each((u, v) => {
      const x = Math.abs(u - 0.5), y = v - 0.47;
      const d = Math.min(0.34 - x, 0.34 - y, y + 0.34, (0.55 - x - Math.max(0, -y)) * 0.8);
      if (d < -0.035) return null;
      if (d < 0.02) return { h: 0.06, c: tone(k.d, 0.14) };
      const lead = Math.min(Math.abs(near((u + v * 1.02) * 3.6)) / 3.6, Math.abs(near((u - v * 1.02) * 3.6)) / 3.6);
      const g = sm(0.1, 0, Math.abs(u + v - 0.8)) * 0.5;
      return lead < 0.011 ? { h: 0.03, c: [0.36, 0.38, 0.46], g: 0 } : { h: 0.015, c: tone(mix(rgb('#6fc0e2'), [1, 0.93, 0.7], 0.22 * jit(Math.floor((u + v) * 3.6) + 7 * Math.floor((u - v) * 3.6), 2)), g), g: 0.6 };
    });
  },
  // ----- glass and light
  glass: (f, k, look) => {
    if (look.mortar === 'walnut') { // a pane in a wooden frame
      glassIn(f, k, 3);
      f.each((u, v) => { const d = Math.min(u, v, 1 - u, 1 - v); return d < 0.12 ? { h: 0.05 * sm(0, 0.02, d) - sm(0.1, 0.12, d) * 0.02, c: tone(k.m!, grain(u + v, 0.4 + d, 3, 5) * 0.14), g: 0 } : null; });
      return;
    }
    glassIn(f, k, k.seed);
    if (look.mortar === 'ink') { // stained glass: one big lozenge in lead
      f.each((u, v, i) => { const d = Math.abs(u - 0.5) + Math.abs(v - 0.5); return Math.abs(d - 0.36) < 0.018 ? { h: 0.045, c: [0.3, 0.3, 0.36], g: 0.3 } : d < 0.36 ? { c: tone(f.col(i), 0.14) } : null; });
      cut(f, { deep: rgb('#4a4a5a'), mid: rgb('#7c7d90'), light: rgb('#b8bac8'), glint: rgb('#e4e6ee') }, 0.06, 0.09);
      return;
    }
    cut(f, { deep: tone(k.b, -0.12), mid: mix(k.b, [1, 1, 1], 0.28), light: mix(k.b, [1, 1, 1], 0.78), glint: [1, 1, 1] }, 0.1);
  },
  lamp: (f, k) => {
    const wood = rgb('#7a4d30');
    f.each((u, v) => { const r = Math.hypot(u - 0.5, v - 0.54), w = clamp(1 - r * 1.5); return { h: 0, c: mix(rgb('#f6a52a'), rgb('#fff2a8'), sm(0.1, 0.9, w)), e: 1 }; });
    const bar = (d: number, hw: number, a: number, h: number) => (Math.abs(d) < hw ? { h: h + 0.02 * sm(hw, hw - 0.015, Math.abs(d)), c: tone(wood, grain(a, clamp(d / hw / 2 + 0.5), 4, 2) * 0.14), e: 0 } : null);
    f.each((u, v) => bar(u - 0.5, 0.026, v, 0.03));
    f.each((u, v) => bar(v - 0.56, 0.022, u, 0.026));
    if (!f.top) for (const s of [-1, 1]) f.each((u, v) => (v < 0.56 ? bar(Math.hypot(u - 0.5 - s * 0.3, (v - 0.56) * 0.92) - 0.3, 0.02, v, 0.028) : null)); // the pointed arches
    f.each((u, v) => {
      const x = Math.abs(u - 0.5), arch = f.top ? 0 : Math.max(0, 0.3 - Math.min(v, 1)) * 0;
      const d = Math.min(u, v, 1 - u, 1 - v), cor = (x + Math.abs(v - 0.5) - 0.62) * 0.7071 + arch;
      const k0 = Math.max(0.14 - d, cor);
      if (k0 < 0) return null;
      return { h: 0.03 + 0.045 * sm(0, 0.03, k0) * sm(0, 0.03, d + 0.008), c: tone(wood, grain(x > Math.abs(v - 0.5) ? v : u, d * 3, 7, 2) * 0.16 - 0.04), e: 0 };
    });
    for (const [x, y] of [[0.12, 0.12], [0.88, 0.12], [0.12, 0.88], [0.88, 0.88]] as const) {
      f.lay(x, y, 0.13, 0.13, 0, 0.075, (a, b) => { const q = Math.max(Math.abs(a), Math.abs(b), (Math.abs(a) + Math.abs(b)) * 0.68); return q < 1 ? 0.03 * sm(1, 0.72, q) : null; }, () => rgb('#a8764a'), { g: 0.2 });
      rivet(f, x, y, 0.03, 0.105, rgb('#d99a4a'));
    }
  },
  starlight: (f, k) => {
    f.each((u, v) => { const n = fbm(u, v, 4, 4, 3) - 0.5; return { h: 0.03 + n * 0.01, c: tone(k.b, n * 0.2), g: 0.4 }; });
    if (k.v) { f.each((u, v) => { const a = Math.hypot(u - 0.47, v - 0.5), b = Math.hypot(u - 0.58, v - 0.44); return a < 0.29 && b > 0.235 ? { h: 0, c: mix(rgb('#fffbe0'), rgb('#ffcf52'), sm(0.1, 0.3, a)), e: 1 } : a < 0.32 && b > 0.205 ? { h: 0.05, c: paint('gold'), g: 0.8 } : null; }); sparks(f, [[0.66, 0.38, 0.12], [0.74, 0.62, 0.07], [0.24, 0.22, 0.06]], rgb('#fff3b8'), 1); }
    else f.each((u, v) => { const x = u - 0.5, y = v - 0.52, r = Math.hypot(x, y), a = Math.abs(near((Math.atan2(x, -y) / 6.283) * 5)) * 2, e = 0.37 - 0.2 * Math.pow(a, 0.8), d = e - r; return d > 0 ? { h: 0, c: mix(rgb('#ffcf52'), rgb('#fffbe0'), sm(0.25, 0, r)), e: 1 } : d > -0.03 ? { h: 0.05, c: paint('gold'), g: 0.8 } : null; });
    brassEdge(f, paint('gold'));
  },
  rune: (f, k) => {
    stones(f, scatter(9, 21, 0.3), k.b, k.seed, { gap: 0.008, bevel: 0.05, deep: 0.05, round: 90, facet: 0.05, vary: 0.16 });
    moss(f, rgb('#8aa82a'), 6, 0.22, 0.1);
    // a set of cut signs (our own), light in the groove; over the sides one ruled line runs on round the block and into the next
    const set = f.top ? TOP_RUNES : RUNES, sign = set[k.v % set.length]!, S = f.top ? 0.29 : 0.25, cy = f.top ? 0.5 : 0.45;
    f.each((u, v, i) => {
      const rule = f.top ? 9 : Math.abs(v - 0.86 + 0.006 * Math.sin(u * 6.283)) + 0.007;
      const d = Math.min(strokes((u - 0.5) / S, (v - cy) / S, sign) * S, rule);
      if (d < 0.021) return { h: 0.012, c: mix(k.d, [0.9, 1, 1], sm(0.02, 0.004, d) * 0.7), e: d === rule ? 0.7 : 1 };
      if (d < 0.036) return { h: 0.02, c: tone(k.b, -0.5), e: 0 };
      return d < 0.12 ? { c: mix(f.col(i), k.d, 0.26 * sm(0.12, 0.036, d)), e: 0.16 * sm(0.12, 0.036, d) } : null;
    });
  },
  honey: (f, k) => {
    glow2(f, rgb('#ffbe3c'), rgb('#e2760f'), 5);
    f.each((u, v, i) => { const s = near(u * 1 + v * 2 + (fbm(u, v, 2, 2, 7) - 0.5) * 1.2); return { c: tone(f.col(i), sm(0.1, 0, Math.abs(s)) * 0.3 - sm(0.2, 0.5, s) * 0.14) }; });
    if (k.v === 1) { // a little fern
      const c = rgb('#a34a10');
      f.each((u, v) => { const d = Math.abs(u - 0.5 - Math.sin(v * 4) * 0.05) - 0.008; return d < 0 && v > 0.24 && v < 0.8 ? { c } : null; });
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const y = 0.7 - i * 0.075, l = 0.12 - i * 0.013; f.lay(0.5 + Math.sin(y * 4) * 0.05 + s * l * 0.8, y - 0.03, 0.022, l, s * -1.15, 0.02, (a, b) => (Math.abs(a) < Math.cos(b * 1.5) ? 0.004 : null), () => tone(c, i * 0.03)); }
    } else if (k.v === 0) f.lay(0.5, 0.5, 0.14, 0.25, 0.7, 0.02, (a, b) => { const w = Math.cos(b * 1.5) * (0.92 + 0.08 * Math.cos(b * 22)); return Math.abs(a) < w ? 0.004 : null; }, (a, b) => tone(rgb('#a34a10'), Math.abs(a) < 0.06 || Math.abs(near(b * 3.4 - Math.abs(a) * 1.1)) < 0.07 ? 0.24 : -0.05));
    if (k.v === 0) f.each((u, v) => { const d = seg(u, v, 0.34, 0.69, 0.28, 0.77).d; return d < 0.012 ? { c: rgb('#8f3d0c') } : null; });
    for (const [x, y, r] of k.v === 2 ? ([[0.42, 0.6, 0.085], [0.62, 0.42, 0.055], [0.3, 0.36, 0.035], [0.7, 0.66, 0.03], [0.55, 0.24, 0.022], [0.24, 0.68, 0.02]] as const) : ([[0.7, 0.27, 0.035], [0.78, 0.36, 0.018], [0.27, 0.32, 0.024], [0.72, 0.72, 0.022]] as const)) f.lay(x, y, r, r, 0, 0.02, (a, b) => { const q = Math.hypot(a, b); return q < 1 ? 0.004 : null; }, (a, b) => mix(rgb('#ffd25e'), [1, 0.97, 0.8], sm(0.5, 0.95, Math.hypot(a, b)) * (b + a < 0 ? 1 : 0.35)));
    cut(f, { deep: rgb('#c65f0c'), mid: rgb('#f39a22'), light: rgb('#ffd566'), glint: rgb('#fff2b8') });
  },
  // ----- precious
  cinder: (f, k) => {
    stones(f, scatter(7, 31, 0.34), rgb('#4d4653'), k.seed, { gap: 0.012, bevel: 0.06, deep: 0.055, round: 100, facet: 0.07, joint: rgb('#ff6a14'), vary: 0.2, g: 0.25 });
    f.each((u, v, i) => (f.h[i]! < 0.012 ? { c: mix(rgb('#f0480c'), rgb('#ffc24a'), sm(0.008, 0, f.h[i]!)), e: 1 } : f.h[i]! < 0.034 ? { c: mix(f.col(i), rgb('#e8481a'), 0.4 * sm(0.034, 0.012, f.h[i]!)), e: 0.25 * sm(0.034, 0.012, f.h[i]!) } : null));
    cut(f, { deep: rgb('#2b2633'), mid: rgb('#4e4656'), light: rgb('#857c8c'), glint: rgb('#c5b7b7') }, 0.085);
  },
  lava: (f, k) => {
    planes(f, scatter(7, 8, 0.3), (_i, t) => mix(rgb('#5e0f14'), rgb('#c32b1c'), clamp(t)), 4, { line: rgb('#ff7a4a'), lineK: 0.35 });
    // every river leaves the block where the next one takes it up: halfway each side
    const main = k.v ? [[-0.1, 0.5], [0.16, 0.5], [0.3, 0.72], [0.55, 0.78], [0.72, 0.56], [0.88, 0.5], [1.1, 0.5]] as const : [[-0.1, 0.5], [0.14, 0.5], [0.32, 0.34], [0.52, 0.46], [0.7, 0.62], [0.88, 0.5], [1.1, 0.5]] as const;
    river(f, main, 0.05);
    river(f, k.v ? [[0.5, -0.1], [0.5, 0.12], [0.36, 0.3], [0.44, 0.5], [0.55, 0.78]] : [[0.5, -0.1], [0.5, 0.1], [0.62, 0.24], [0.52, 0.46]], 0.03);
    river(f, k.v ? [[0.55, 0.78], [0.5, 0.9], [0.5, 1.1]] : [[0.32, 0.34], [0.28, 0.6], [0.42, 0.78], [0.5, 0.9], [0.5, 1.1]], 0.03);
    cut(f, { deep: rgb('#6d1218'), mid: rgb('#b0271f'), light: rgb('#ee6a4a'), glint: rgb('#ffc0a0') });
  },
  quartz: (f, k) => {
    planes(f, scatter(9, 17, 0.27), (_i, t) => mix(rgb('#c06aa6'), rgb('#f2a9cf'), clamp(t)), 6, { lineK: 0.5 });
    const crystal = (x: number, y: number, w: number, h: number, a: number, lift: number): void => { f.lay(x, y, w, h, a, lift, (p, q) => { const tip = q < -0.45 ? (1 + q) / 0.55 : 1; return Math.abs(p) > tip ? null : 0.03 - Math.abs(p - 0.1) * 0.022; }, (p, q) => { const left = p < -0.12, mid = p < 0.45; return tone(mix(left ? rgb('#ffe9f3') : mid ? rgb('#f7b4d6') : rgb('#cc6fae'), rgb('#ffffff'), clamp(-q) * 0.35), q < -0.45 ? 0.2 : (q > 0.2 ? -(q - 0.2) * 0.22 : 0)); }, { g: 0.4 }); };
    if (k.v) { crystal(0.72, 0.8, 0.07, 0.18, 0.55, 0.09); crystal(0.22, 0.78, 0.075, 0.2, -0.6, 0.09); crystal(0.58, 0.62, 0.1, 0.34, 0.28, 0.11); crystal(0.36, 0.5, 0.115, 0.44, -0.12, 0.1); crystal(0.46, 0.82, 0.07, 0.16, 0.1, 0.13); crystal(0.88, 0.26, 0.05, 0.15, 0.7, 0.08); }
    else { crystal(0.2, 0.74, 0.085, 0.24, -0.5, 0.09); crystal(0.82, 0.74, 0.085, 0.24, 0.5, 0.09); crystal(0.34, 0.66, 0.09, 0.3, -0.22, 0.11); crystal(0.68, 0.64, 0.09, 0.31, 0.2, 0.11); crystal(0.5, 0.56, 0.12, 0.42, 0, 0.1); }
    cut(f, { deep: rgb('#a04a90'), mid: rgb('#e08cc0'), light: rgb('#ffd9ec'), glint: [1, 1, 1] }, 0.06, 0.1);
  },
  conch: (f) => { // obsidian: black-violet glass, broken in big shells
    planes(f, [[0.2, 0.18], [0.62, 0.3], [0.3, 0.62], [0.78, 0.68], [0.95, 0.2], [0.5, 0.95]], (_i, t) => mix(rgb('#32195a'), rgb('#8148c4'), clamp(t * 0.9)), 9, { line: rgb('#dcb8ff'), lineK: 0.85, lean: 0.2, g: 1 });
    f.each((u, v, i) => { const s = sm(0.035, 0, Math.abs(u - v * 0.6 - 0.22 + (noise(u, v, 3, 3, 2) - 0.5) * 0.1)) * sm(0.05, 0.3, v) * sm(0.75, 0.4, v); return s > 0 ? { c: mix(f.col(i), rgb('#a98cf0'), s * 0.55) } : null; });
    cut(f, { deep: rgb('#2a1550'), mid: rgb('#6236a0'), light: rgb('#b88af0'), glint: rgb('#ecdcff') }, 0.075);
  },
  sunburst: (f, k) => {
    const c0 = rgb('#e2954e');
    if (k.v) return risingSun(f);
    f.each((u, v) => {
      const x = u - 0.5, y = v - 0.5, r = Math.hypot(x, y), a = wrap1(Math.atan2(y, x) / 6.283 + 1 / 32) * 16, ray = Math.floor(a), t = near(a - 0.5) + 0.0;
      const d = Math.min((0.5 - Math.abs(t)) * r * 0.39, r - 0.2, u, v, 1 - u, 1 - v) - 0.008, up = ray % 2 === 0;
      const n = fbm(u, v, 6, 6, 3) - 0.5;
      return { h: d < 0 ? 0 : (up ? 0.06 : 0.034) * sm(0, 0.03, d), c: d < 0 ? rgb('#9a5423') : tone(up ? rgb('#f0ac62') : c0, n * 0.2) };
    });
    f.lay(0.5, 0.5, 0.2, 0.2, 0, 0.03, (a, b) => { const q = Math.hypot(a, b); return q < 1 ? (q > 0.82 ? 0.035 : 0.02 + 0.07 * Math.sqrt(1 - (q / 0.85) ** 2 * 0.99)) : null; }, (a, b) => { const q = Math.hypot(a, b); return q > 0.82 ? rgb('#c9731f') : mix(rgb('#fff6b0'), rgb('#ffa81e'), sm(0, 0.95, Math.hypot(a + 0.2, b + 0.25))); }, { force: true });
    f.each((u, v) => { const r = Math.hypot(u - 0.5, v - 0.5); return r < 0.164 ? { e: 1 } : r < 0.3 && r > 0.2 ? { e: 0.2 * sm(0.3, 0.2, r) } : null; });
    cut(f, { deep: rgb('#a8602c'), mid: rgb('#d88d49'), light: rgb('#f8cc8c'), glint: rgb('#ffeec4') }, 0.055, 0.1);
  },
  starfield: (f, k) => {
    glow2(f, rgb('#5a4ae0'), rgb('#2c2494'), 6);
    f.each((u, v, i) => { const s = near(u - v + (fbm(u, v, 2, 2, 4) - 0.5) * 0.9 - 0.4); return { c: mix(f.col(i), rgb('#a86af0'), sm(0.16, 0, Math.abs(s)) * 0.4 + sm(0.02, 0, Math.abs(s)) * 0.3) }; });
    if (k.v) { // the quiet sky between the big stars: a constellation, a comet
      const at = k.v === 1 ? ([[0.2, 0.3, 0.1], [0.42, 0.18, 0.06], [0.58, 0.42, 0.13], [0.82, 0.36, 0.07], [0.72, 0.72, 0.1], [0.36, 0.78, 0.06]] as const) : ([[0.66, 0.32, 0.2], [0.24, 0.7, 0.07], [0.8, 0.74, 0.09], [0.2, 0.2, 0.05], [0.5, 0.86, 0.045]] as const);
      if (k.v === 1) f.each((u, v, i) => { const d = strokes(u, v, [at.map(([x, y]) => [x, y] as const)]); return d < 0.007 ? { c: mix(f.col(i), rgb('#d9c8ff'), 0.6), e: 0.4 } : null; });
      else f.each((u, v, i) => { const s = seg(u, v, 0.66, 0.32, 0.16, 0.6), w = 0.05 * (1 - s.t); return s.d < w ? { c: mix(f.col(i), rgb('#ffe9a6'), (1 - s.t) * (1 - s.d / w)), e: 0.8 * (1 - s.t) * (1 - s.d / w) } : null; });
      sparks(f, at, rgb('#fff0b4'), 1);
      return;
    }
    f.each((u, v, i) => { const r = Math.hypot(u - 0.5, v - 0.5); return r < 0.3 ? { c: mix(f.col(i), rgb('#ffc9a0'), 0.5 * sm(0.3, 0, r) ** 2), e: 0.35 * sm(0.3, 0, r) } : null; });
    sparks(f, [[0.5, 0.5, 0.42]], rgb('#ffe98a'), 1);
    sparks(f, [[0.25, 0.29, 0.085], [0.76, 0.28, 0.06], [0.24, 0.74, 0.06], [0.75, 0.75, 0.09], [0.63, 0.2, 0.035], [0.18, 0.52, 0.03]], rgb('#fff8dc'), 0.9);
    cut(f, { deep: rgb('#4a2fb4'), mid: rgb('#8a68ee'), light: rgb('#d2b8ff'), glint: rgb('#f3e6ff') });
  },
  tide: (f, k) => {
    // ONE stream over a tide-worn stone: 0 = a loose block (lip and foot), 1 = the lip, 2 = the middle, 3 = the foot. Long streaks that wrap both
    // ways, so a wall is one fall; the running itself is light in the shader (realmGems.ts STREAM).
    const deep = rgb('#0f6f9e'), mid = rgb('#2fa8d2'), pale = rgb('#bdf2f8'), foam: RGB = [0.95, 1, 1];
    if (f.top) { // the pool above: slow rings of light on deep water, and the pull toward the edge
      f.each((u, v) => {
        const wu = u + (noise(u, v, 3, 3, 5) - 0.5) * 0.22, wv = v + (noise(u, v, 3, 3, 9) - 0.5) * 0.22;
        const c = cell(wu, wv, POOL, 60), net = sm(0.045, 0.004, c.d), n = fbm(u, v, 3, 3, 2);
        return { h: 0.02 + net * 0.008, c: mix(mix(deep, mid, 0.45 + n * 0.55), pale, net * 0.62), g: 0.5, e: net * 0.2 };
      });
      return { relief: 0.6 };
    }
    const lip = k.v <= 1, foot = k.v === 0 || k.v === 3;
    f.each((u, v) => {
      const wu = u + Math.sin(v * 6.283) * 0.012;
      const s = noise(wu, v, 9, 1, 4) * 0.55 + noise(wu, v, 21, 2, 7) * 0.45, fold = noise(wu, v, 4, 1, 11);
      let c = mix(mix(deep, mid, sm(0.15, 0.7, fold)), pale, sm(0.52, 0.8, s) * 0.8);
      let h = 0.03 + s * 0.03 + fold * 0.03, e = 0.08 + sm(0.6, 0.85, s) * 0.18;
      if (lip) { // it rolls over the edge: a round white crest that breaks into threads
        const y = 0.13 + 0.05 * Math.sin(u * 12.566 + 1) + 0.09 * noise(u, 0.5, 13, 1, 3), w = sm(y + 0.07, y - 0.03, v);
        c = mix(c, foam, w * 0.9);
        h += 0.05 * Math.sqrt(clamp(1 - v / (y + 0.05)));
        e = Math.max(e, w * 0.3);
      }
      return { h, c, g: 0.4, e };
    });
    if (foot) { // wet stones, and the water that breaks white on them
      pebbles(f, [[0.1, 0.99, 0.13], [0.36, 1.0, 0.1], [0.62, 0.98, 0.14], [0.87, 1.01, 0.1]], rgb('#2f5668'), 0.07, 5, true);
      const r = rng(41);
      for (let i = 0; i < 26; i++) { const x = (i + r() * 0.7) / 26, y = 0.8 + Math.sin(x * 12.566 + 0.6) * 0.035 + r() * 0.07, q = 0.032 + r() * 0.036; f.lay(x, y, q, q, 0, 0.09, (a, b) => { const d = a * a + b * b; return d < 1 ? 0.03 * Math.sqrt(1 - d) : null; }, (_a, b) => mix(foam, rgb('#9fdcec'), sm(-0.2, 1, b)), { e: 0.28, clipY: true }); }
    }
    return { relief: 0.8 };
  },
  hearth: (f, k) => {
    // a black iron-stone cube, a gold band drawn in to four points, fire behind it
    glow2(f, rgb('#e8501a'), rgb('#8c1c12'), 4);
    f.each((u, v) => { const n = noise(u, v, 9, 9, 6); return n > 0.8 && Math.abs(u - 0.5) + Math.abs(v - 0.5) < 0.3 ? { c: rgb('#ffc05a'), e: 0.8 } : { e: 0.3 * sm(0.4, 0.05, Math.hypot(u - 0.5, v - 0.55)) }; });
    if (k.v) { // the other sides show the coals: a star of eight short flames
      f.each((u, v, i) => { const x = u - 0.5, y = v - 0.5, r = Math.hypot(x, y), a = Math.atan2(y, x), R = 0.13 + 0.07 * Math.abs(Math.cos(a * 4)) ; return r < R ? { h: 0.06, c: mix(rgb('#fff2b0'), rgb('#ff7d16'), sm(0.03, R, r)), e: 1 } : r < R + 0.05 ? { c: mix(f.col(i), rgb('#ff5a14'), 0.6), e: 0.6 } : null; });
    } else for (const [s, c, e] of [[1, '#ff7d16', 1], [0.7, '#ffc03a', 1], [0.4, '#fff6c4', 1]] as const) f.lay(0.5, 0.5 + (1 - s) * 0.14, 0.19 * s, 0.25 * s, 0, 0.05 + (1 - s) * 0.02, (a, b) => { const t = (b + 1) / 2, w = Math.sin(Math.pow(t, 1.35) * 3.0) * (0.86 + 0.14 * Math.sin(t * 9)) + 0.02; return Math.abs(a - Math.sin(t * 5) * 0.16 * (1 - t)) < w ? 0.004 : null; }, () => rgb(c), { e });
    const astroid = (u: number, v: number): number => Math.pow(Math.abs(u - 0.5), 0.72) + Math.pow(Math.abs(v - 0.5), 0.72);
    f.each((u, v) => {
      const d = astroid(u, v) - 0.545;
      if (d < 0) return null;
      if (d < 0.085) return { h: 0.05 + 0.045 * Math.sin((d / 0.085) * 3.14), c: rgb('#ffd45c'), g: 1, e: 0 };
      const n = fbm(u, v, 5, 5, 3) - 0.5;
      return { h: 0.045 + n * 0.02, c: tone(rgb('#e39a26'), n * 0.3), g: 0.6, e: 0 };
    });
    brassEdge(f, rgb('#ffcb4a'), 0.04);
    for (const [x, y] of [[0.13, 0.13], [0.87, 0.13], [0.13, 0.87], [0.87, 0.87]] as const) rivet(f, x, y, 0.045, 0.07, rgb('#ffe27a'));
  },
  moon: (f, k) => {
    if (f.top) { // the coping ring; the sunken water is its own geometry in a room (gemShapes 'well') and is painted here
      const q: [number, number][] = [];
      for (let i = 0; i < 12; i++) q.push([0.5 + Math.cos((i / 12) * 6.283) * 0.43, 0.5 + Math.sin((i / 12) * 6.283) * 0.43]);
      f.each((u, v) => {
        const r = Math.hypot(u - 0.5, v - 0.5);
        if (r < 0.335) { const w = Math.sin(r * 44 - 1) * 0.5 + 0.5; return { h: 0, c: mix(mix(rgb('#2467c8'), rgb('#7fe2ff'), sm(0.36, 0.1, r)), [0.9, 1, 1], w * 0.14), e: 0.55, g: 0 }; }
        const a = wrap1(Math.atan2(v - 0.5, u - 0.5) / 6.283) * 12, id = Math.floor(a), t = 0.5 - Math.abs(near(a - 0.5)), d = Math.min(t * r * 0.52, r - 0.345) - 0.008;
        const n = fbm(u, v, 6, 6, 3) - 0.5;
        return { h: d < 0 ? 0.035 : 0.04 + 0.05 * sm(0, 0.035, d), c: d < 0 ? rgb('#4e4660') : tone(rgb('#948ba6'), (jit(id, 3) - 0.5) * 0.2 + n * 0.16), e: 0 };
      });
      f.each((u, v) => { const a = Math.hypot(u - 0.5, v - 0.5), b = Math.hypot(u - 0.57, v - 0.46); return a < 0.2 && b > 0.165 ? { c: rgb('#fdfbe2'), e: 1 } : null; });
      sparks(f, [[0.62, 0.42, 0.05], [0.34, 0.66, 0.035], [0.66, 0.64, 0.03]], [1, 1, 1], 1);
    } else {
      // an arch of cut stones over the water that falls inside
      f.each((u, v) => { const w = Math.exp(-(((u - 0.5) / 0.06) ** 2)), pool = sm(0.72, 0.76, v); const ring = Math.abs(near(Math.hypot((u - 0.5) * 1, (v - 0.82) * 3) * 7)); return { h: 0, c: mix(mix(rgb('#1d3f9a'), rgb('#4f8df0'), sm(0.2, 0.7, v)), rgb('#c9f6ff'), Math.max(w * 0.95, pool * (0.3 + 0.5 * sm(0.2, 0, ring)))), e: 0.35 + w * 0.6 + pool * 0.3 }; });
      if (k.v) { // the still side: the moon over the water in place of the fall
        f.each((u, v) => { const n = fbm(u, v, 3, 3, 8), ring = Math.abs(near(Math.hypot(u - 0.5, (v - 0.8) * 3) * 6)); return { h: 0, c: mix(mix(rgb('#16286f'), rgb('#3f74dc'), sm(0.15, 0.75, v) + (n - 0.5) * 0.3), rgb('#c9f6ff'), sm(0.7, 0.74, v) * (0.25 + 0.55 * sm(0.22, 0, ring))), e: 0.35 + sm(0.7, 0.76, v) * 0.3 }; });
        f.each((u, v) => { const a = Math.hypot(u - 0.48, v - 0.45), b = Math.hypot(u - 0.55, v - 0.41); return a < 0.15 && b > 0.125 ? { c: rgb('#fdfbe2'), e: 1 } : null; });
        sparks(f, [[0.62, 0.34, 0.06], [0.36, 0.64, 0.035], [0.66, 0.56, 0.035]], [1, 1, 1], 1);
      } else sparks(f, [[0.36, 0.42, 0.045], [0.65, 0.36, 0.035], [0.62, 0.6, 0.03], [0.38, 0.62, 0.03]], [1, 1, 1], 1);
      f.each((u, v) => {
        const x = u - 0.5, y = v - 0.5, r = Math.hypot(x, y), arch = y < 0 ? r - 0.31 : Math.abs(x) - 0.31, foot = v - 0.86;
        const k0 = Math.max(arch, foot);
        if (k0 < 0) return null;
        let d: number, id: number;
        if (foot >= 0) { const a = u * 3 + 0.5; id = 40 + Math.floor(a); d = Math.min(foot, 1 - v + 0.02, (0.5 - Math.abs(near(a - 0.5))) / 3); }
        else if (arch < 0.115) { const a = y < 0 ? (Math.atan2(y, x) / 3.1416 + 1) * 7 : 0; id = y < 0 ? Math.floor(a) : 20 + Math.floor(v * 4) + (x > 0 ? 7 : 0); d = Math.min(arch, 0.115 - arch, y < 0 ? (0.5 - Math.abs(near(a - 0.5))) * 0.16 : (0.5 - Math.abs(near(v * 4 - 0.5))) / 4); }
        else { const c = cell(u, v, SPANDREL, 90); id = 60 + c.id; d = Math.min(c.d, arch - 0.115); }
        d -= 0.008;
        const n = fbm(u, v, 6, 6, 3) - 0.5;
        return { h: d < 0 ? 0.03 : 0.04 + 0.05 * sm(0, 0.03, d), c: d < 0 ? rgb('#443c56') : tone(id < 20 || (id >= 20 && id < 40) ? rgb('#a39ab4') : rgb('#857c98'), (jit(id, 3) - 0.5) * 0.18 + n * 0.16), e: 0 };
      });
    }
    // ivy in the corners
    const leaf = paint('green');
    for (const [x, y, s] of f.top ? [[0.1, 0.1, 1], [0.9, 0.12, 1], [0.1, 0.9, 1], [0.9, 0.88, 1]] as const : [[0.1, 0.08, 1.05], [0.9, 0.08, 1.05]] as const)
      for (let i = 0; i < 6; i++) { const a = i * 1.047 + x * 5; f.lay(x + Math.cos(a) * 0.055 * s, y + Math.sin(a) * 0.055 * s + 0.01, 0.042, 0.062, a - Math.PI / 2, 0.1 + i * 0.004, leafShape, (p, q) => tone(mix(leaf, paint('lime'), 0.35), q * 0.1 + (Math.abs(p) < 0.12 ? -0.12 : 0) + (i % 2) * 0.08)); }
  },
  glowshroom: (f, k) => {
    stones(f, scatter(8, 12, 0.3), rgb('#4c4663'), 5, { gap: 0.01, bevel: 0.05, deep: 0.04, round: 90, facet: 0.03 });
    const shroom = (x: number, y: number, s: number): void => {
      f.lay(x, y + s * 0.62, s * 0.22, s * 0.62, 0, 0.07, (a) => 0.02 * Math.sqrt(1 - a * a), (_a, b) => tone(rgb('#d9f6ec'), b * -0.2), { e: 0.5 });
      f.lay(x, y, s, s * 0.72, 0, 0.09, (a, b) => { const q = a * a + b * b; return q < 1 && b < 0.42 + 0.1 * Math.cos(a * 9) ? 0.06 * Math.sqrt(1 - q) : null; }, (a, b) => mix(rgb('#c4fff6'), rgb('#1fb4d0'), sm(-0.7, 0.6, b + a * 0.2)), { e: 0.9 });
      for (const [p, q, r] of [[-0.4, -0.15, 0.17], [0.3, -0.35, 0.14], [0.45, 0.12, 0.12]] as const) f.lay(x + p * s, y + q * s, r * s, r * s, 0, 0.155, (a, b) => (a * a + b * b < 1 ? 0.004 : null), () => [0.97, 1, 1], { e: 1, force: true });
    };
    if (f.top) { shroom(0.36, 0.34, 0.17); shroom(0.68, 0.56, 0.1); shroom(0.32, 0.7, 0.1); }
    else if (k.v === 1) { shroom(0.3, 0.56, 0.13); shroom(0.52, 0.34, 0.12); shroom(0.72, 0.56, 0.17); }
    else if (k.v === 2) { shroom(0.6, 0.62, 0.11); shroom(0.36, 0.72, 0.075); shroom(0.76, 0.76, 0.06); sparks(f, [[0.3, 0.3, 0.05], [0.66, 0.24, 0.035], [0.5, 0.42, 0.03]], rgb('#9ff4f4'), 0.9); }
    else { shroom(0.42, 0.4, 0.22); shroom(0.74, 0.62, 0.1); shroom(0.2, 0.7, 0.09); }
    f.each((u, v, i) => (f.e[i]! < 0.05 ? { c: mix(f.col(i), rgb('#2ec6d8'), 0.32 * sm(0.42, 0.1, Math.hypot(u - 0.46, v - 0.5))) } : null));
    moss(f, rgb('#4c8f6c'), 9, 0.2, 0.1);
    cut(f, { deep: rgb('#2b2740'), mid: rgb('#554e70'), light: rgb('#8d86a8'), glint: rgb('#b9e8ea') }, 0.055, 0.1);
  },
  aurora: (f, k) => {
    glow2(f, rgb('#1f6a6a'), rgb('#0f2b4a'), 6);
    ([['#5df08a', 0.3, 0], ['#45dff0', 0.5, 1.7], ['#c27af0', 0.7, 3.1]] as const).forEach(([c, y, p]) => f.each((u, v, i) => { const m = y + Math.sin(u * 6.283 + p) * 0.08 + (k.v ? Math.sin(Math.PI * u) ** 2 * Math.sin(u * 12.566 + p) * 0.13 : 0), t = v - m; if (t > 0.045 || t < -0.26) return null; const s0 = t > 0 ? sm(0.045, 0, t) : Math.pow(1 + t / 0.26, 1.6) * (0.72 + 0.28 * noise(u, 0.5, 24, 2, 3)); return { c: mix(f.col(i), mix(rgb(c), [1, 1, 1], s0 * s0 * 0.35), s0 * 0.85), e: Math.max(f.e[i]!, s0 * 0.8) }; }));
    sparks(f, k.v ? [[0.5, 0.14, 0.05], [0.16, 0.9, 0.035], [0.66, 0.92, 0.04]] : [[0.28, 0.2, 0.05], [0.72, 0.18, 0.035], [0.82, 0.82, 0.045], [0.2, 0.8, 0.035]], [1, 1, 1], 1);
    cut(f, { deep: rgb('#12504e'), mid: rgb('#2f9a86'), light: rgb('#9af0c8'), glint: rgb('#effff4') });
  },
  crystal: (f, k) => { planes(f, scatter(10, k.seed + 2, 0.26), (_i, t) => tone(mix(k.b, k.d, clamp(t) * 0.6), (t - 0.5) * 0.24), 4, { lineK: 0.7, lean: 0.24 }); },
  gem: (f, k, look) => { gem(f, look, k.v); },
  // the red carpet: one cloth with a border round the whole group, medallions that take turns
  rug: (f, k) => {
    const pale = rgb('#e8c48c'), gold = paint('gold'), dark = tone(k.b, -0.38);
    f.each((u, v) => {
      const x = u - 0.5, y = v - 0.5, r = Math.abs(x) + Math.abs(y), q = Math.max(Math.abs(x), Math.abs(y)), c0 = Math.abs(near(u)) + Math.abs(near(v));
      const weave = 0.5 + 0.5 * Math.sin(u * 6.283 * 28) * Math.sin(v * 6.283 * 28), n = fbm(u, v, 5, 5, 4) - 0.5;
      let c = tone(k.b, n * 0.14);
      if (c0 < 0.17) c = c0 < 0.06 ? gold : c0 < 0.12 ? dark : pale; // the small lozenge where four blocks meet
      if (k.v || f.top) { const s = Math.max(Math.min(q, r * 0.7071)); if (s < 0.3) c = s > 0.265 ? pale : s > 0.17 ? dark : s > 0.14 ? gold : s > 0.05 ? k.b : pale; }
      else if (r < 0.4) c = r > 0.355 ? pale : r > 0.25 ? dark : r > 0.215 ? pale : r > 0.08 ? k.b : gold;
      return { h: 0.02 + weave * 0.006, c: tone(c, (weave - 0.5) * 0.08) };
    });
  },
};

const POOL = scatter(8, 77, 0.3);
/** The second sunstone: the sun low over the hills, its rays wide. */
function risingSun(f: Face): void {
  f.each((u, v) => {
    const x = u - 0.5, y = v - 0.72, r = Math.hypot(x, y), a = (Math.atan2(-y, x) / 3.1416) * 9, up = Math.floor(a) % 2 === 0, n = fbm(u, v, 6, 6, 3) - 0.5;
    const edge = Math.min(u, v, 1 - u, 1 - v) - 0.008;
    if (v > 0.72) { const d = Math.min(edge, v - 0.72, 0.5 - Math.abs(near((v - 0.72) * 7.2)) > 0.08 ? 1 : 0) - 0.006; return { h: d < 0 ? 0.01 : 0.045, c: tone(d < 0 ? rgb('#9a5423') : rgb('#d98a45'), n * 0.2) }; }
    const d = Math.min(edge, r - 0.23, Math.abs(near(a)) * r * 0.35 - 0.006);
    return { h: d < 0 ? 0 : (up ? 0.06 : 0.034) * sm(0, 0.03, d), c: d < 0 ? rgb('#9a5423') : tone(up ? rgb('#f0ac62') : rgb('#e2954e'), n * 0.2) };
  });
  f.each((u, v) => { const r = Math.hypot(u - 0.5, v - 0.72); return v < 0.72 && r < 0.23 ? (r > 0.195 ? { h: 0.06, c: rgb('#c9731f') } : { h: 0.03 + 0.06 * Math.sqrt(1 - (r / 0.2) ** 2 * 0.98), c: mix(rgb('#fff6b0'), rgb('#ffa81e'), sm(0, 0.2, Math.hypot(u - 0.46, v - 0.6))), e: 1 }) : null; });
}
const HAMMER = scatter(26, 5, 0.17);
const SPANDREL = [[0.1, 0.1], [0.9, 0.1], [0.05, 0.36], [0.95, 0.36], [0.5, 0.04], [0.3, 0.03], [0.7, 0.03], [0.05, 0.66], [0.95, 0.66]] as const;

function snow(f: Face, c: RGB, seed: number): void {
  // wind-laid drifts: long soft folds with a blue hollow under each, and a few glints of frost
  const q = scatter(16, seed + 60, 0.2);
  f.each((u, v) => {
    const n = noise(u + v, v - u, 2, 2, seed) * 0.6 + noise(u, v, 4, 4, seed + 3) * 0.4, w = Math.sin((v * 2 + u + n * 0.7) * 6.283) * 0.5 + 0.5, g = tuft(u, v, 24, 2) - 0.5, s = cell(u, v, q, 200);
    return { h: w * 0.022 + n * 0.06 + g * 0.003, c: Math.hypot(s.dx, s.dy) < 0.008 + jit(s.id, 3) * 0.006 ? [1, 1, 1] : mix(tone(c, g * 0.04), rgb('#a9cdee'), sm(0.6, 0, w) * 0.24) };
  });
}
const flake = (x: number, y: number, R: number): number => {
  let k = 0;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI + Math.PI / 2, s = Math.abs(x * Math.cos(a) + y * Math.sin(a)), o = Math.abs(-x * Math.sin(a) + y * Math.cos(a));
    if (s > R) continue;
    k = Math.max(k, sm(0.024, 0.014, o), s > R * 0.45 ? sm(0.022, 0.012, Math.abs(s - R * 0.62 - o * 0.7)) * sm(R * 0.4, R * 0.34, o) : 0);
  }
  return k;
};
function icicles(f: Face, c: RGB, seed: number, deep: number): void {
  const r = rng(seed + 77), tips: [number, number, number][] = [];
  for (let i = 0; i < 9; i++) tips.push([(i + r() * 0.6) / 9, 0.035 + r() * 0.02, deep * (0.5 + r())]);
  f.each((u, v) => {
    let d = 0.09 + 0.02 * Math.sin(u * 12.566) - v;
    for (const [x, w, l] of tips) { const a = Math.abs(near(u - x)) / w; if (a < 1) d = Math.max(d, 0.06 + l * Math.sqrt(1 - a) - v); }
    return d > 0 ? { h: 0.055 + 0.035 * Math.sqrt(clamp(d / 0.05)), c: mix(rgb('#bfe2f4'), c, sm(0, 0.05, d)), g: 0.8, e: 0 } : null;
  });
}
function tiles(f: Face, n: number, col: (x: number, y: number) => RGB, joint: RGB, gap: number, g: number): void {
  f.each((u, v) => { const x = Math.floor(u * n), y = Math.floor(v * n), d = boxD(wrap1(u * n) / n - 0.5 / n, wrap1(v * n) / n - 0.5 / n, 0.5 / n - gap, 0.5 / n - gap, 0.02); return { h: d < 0 ? 0 : 0.028 * sm(0, 0.022, d), c: mix(joint, col(x, y), sm(-0.003, 0.006, d)), g }; });
}
/** Rows of roof tiles, each row over the next; round, pointed, square or a fluted shell. */
function roof(f: Face, k: Ink, kind: 'round' | 'point' | 'square' | 'shell'): void {
  const rows = 3, n = kind === 'shell' ? 3 : kind === 'square' ? 4 : 3;
  const r0 = rows;
  f.each(() => ({ h: 0, c: tone(k.m ?? k.b, -0.45) }));
  for (let r = r0; r >= -1; r--) for (let i = 0; i < n; i++) {
    const id = (((r % rows) + rows) % rows) * 7 + i, off = (((r % rows) + rows) % rows) % 2 ? 0.5 : 0;
    const j = kind === 'square' ? (jit(id, 9) - 0.5) * 0.05 : 0;
    const c = tone(k.b, (jit(id, k.seed) - 0.5) * 0.26);
    const hl = (1 / rows) * 0.78, cy = (r + 0.62) / rows + j;
    f.lay((i + 0.5 + off * (n % 2 ? 1 : 1)) / n, cy, 0.5 / n - 0.004, hl, 0, 0.001 * (r0 - r), (a, b) => {
      const end = kind === 'round' || kind === 'shell' ? 0.35 + 0.65 * Math.sqrt(1 - a * a) : kind === 'point' ? 1 - Math.max(0, Math.abs(a) - 0.25) * 0.62 : 1;
      if (b > end) return null;
      const flute = kind === 'shell' ? Math.abs(Math.sin((a / (1.25 - b * 0.25)) * 7)) * 0.012 : 0;
      return 0.02 + (b + 1) * 0.022 - sm(end - 0.1, end, b) * 0.012 - sm(0.86, 1, Math.abs(a)) * 0.014 + (kind === 'round' ? (1 - a * a) * 0.02 : 0) + flute;
    }, (a, b) => tone(kind === 'shell' ? mix(c, k.d, 0.3 * sm(0.4, -0.6, b)) : c, (b > 0 ? 0.04 : b * 0.3) + (kind === 'square' ? grain(b * 0.5 + 0.5, (a + 1) * 0.49, id, 3) * 0.12 : 0)), { g: kind === 'round' ? 0.35 : 0 });
  }
}
function glassIn(f: Face, k: Ink, seed: number): void {
  f.each((u, v) => {
    const s = u + v;
    const gleam = sm(0.16, 0.12, Math.abs(s - 0.78)) * 0.42 + sm(0.035, 0.02, Math.abs(s - 1.06)) * 0.34;
    const c = mix(tone(k.b, (0.5 - v) * 0.12), rgb('#d9b8f4'), 0.22 * sm(1.25, 1.7, s) + 0.08 * noise(u, v, 2, 2, seed));
    return { h: 0.03, c: mix(c, k.d, gleam), g: 0 };
  });
}
/** Deep glass with light in its heart. */
function glow2(f: Face, heart: RGB, rim: RGB, seed: number): void {
  f.each((u, v) => { const r = Math.hypot(u - 0.5, v - 0.5), n = fbm(u, v, 3, 3, seed) - 0.5; return { h: 0.02, c: tone(mix(rim, heart, clamp(sm(0.62, 0.05, r) + n * 0.5)), n * 0.14) }; });
}
function river(f: Face, pts: readonly (readonly [number, number])[], w0: number): void {
  f.each((u, v, i) => {
    let d = 9;
    const wu = u + (noise(u, v, 5, 5, 3) - 0.5) * 0.09, wv = v + (noise(u, v, 5, 5, 8) - 0.5) * 0.09;
    for (let j = 0; j + 1 < pts.length; j++) d = Math.min(d, seg(wu, wv, ...pts[j]! as [number, number], ...pts[j + 1]! as [number, number]).d);
    const w = w0 * (0.75 + noise(u, v, 4, 4, 5) * 0.8);
    if (d < w) return { h: 0.03, c: mix(rgb('#ff7a14'), rgb('#fff09a'), sm(w, w * 0.25, d)), e: Math.max(f.e[i]!, 0.6 + 0.4 * sm(w, 0, d)), g: 0 };
    return d < w + 0.1 ? { c: mix(f.col(i), rgb('#ff4a14'), 0.55 * sm(w + 0.1, w, d)), e: Math.max(f.e[i]!, 0.35 * sm(w + 0.1, w, d)) } : null;
  });
}
function brassEdge(f: Face, c: RGB, w = 0.05): void {
  f.each((u, v) => { const d = Math.min(u, v, 1 - u, 1 - v); return d < w ? { h: 0.05 + 0.03 * Math.sin((d / w) * 3.14), c, g: 0.8, e: 0 } : null; });
}

const GEMS: Readonly<Record<string, { heart: string; rim: string; deep: string; mid: string; light: string }>> = {
  ruby: { heart: '#ff5a5a', rim: '#8c1230', deep: '#7c1030', mid: '#d62f4a', light: '#ff9d9a' },
  sapphire: { heart: '#3f8ae8', rim: '#142f7c', deep: '#122a70', mid: '#2f6fd0', light: '#a0d4ff' },
  emerald: { heart: '#4fd06a', rim: '#0f5a40', deep: '#0e4e3a', mid: '#2aa05a', light: '#b8f5a4' },
  amethyst: { heart: '#b070f0', rim: '#4a1f8c', deep: '#3f1c7a', mid: '#8a4fd4', light: '#e2c0ff' },
  crystal: { heart: '#e2f8ff', rim: '#8fc0de', deep: '#7fb0d0', mid: '#bfe2f2', light: '#ffffff' },
  topaz: { heart: '#ffd24a', rim: '#d97a10', deep: '#b8620c', mid: '#f2a52a', light: '#ffeaa0' },
  prism: { heart: '#ffffff', rim: '#c4b8ee', deep: '#7a6ad0', mid: '#d8c8f4', light: '#ffffff' },
};
/** The full gem: facets that meet round a table, its own light sign in the heart. */
function gem(f: Face, look: BlockLook, v0 = 0): void {
  const g = GEMS[look.gem ?? 'crystal'] ?? GEMS.crystal!;
  const prism = look.gem === 'prism';
  const hue = (t: number): RGB => { const c = [0, 2 / 3, 1 / 3].map((o) => 0.5 + 0.5 * Math.cos((t + o) * 6.283)); return mix([1, 1, 1], c as unknown as RGB, 0.55); };
  f.each((u, v) => {
    const x = u - 0.5, y = v - 0.5, a = wrap1(Math.atan2(y, x) / 6.283 + 1 / 16) * 8, k = Math.floor(a), r = Math.max(Math.abs(x), Math.abs(y), (Math.abs(x) + Math.abs(y)) * 0.7071);
    const inTable = r < 0.2;
    const lit = [0.32, 0.12, 0.0, 0.2, 0.55, 0.95, 0.8, 0.55][k]!;
    const base = prism ? mix(hue(k / 8 + r * 0.5 + v0 * 0.45), [1, 1, 1], inTable ? 0.45 : 0.05) : mix(rgb(g.rim), rgb(g.heart), inTable ? 0.72 + (0.2 - r) : 0.12 + lit * 0.7);
    const line = Math.max(sm(0.012, 0.002, Math.abs(r - 0.2)), inTable ? 0 : sm(0.016, 0.002, Math.min(wrap1(a), 1 - wrap1(a)) * r * 0.78));
    return { h: 0.04, c: mix(base, rgb(g.light), line * 0.55 + sm(0.05, 0, Math.abs(x + y + 0.16)) * (inTable ? 0.4 : 0)), e: 0.1 + (inTable ? 0.12 : 0), g: 0 };
  });
  // the mark is on every other face; between them the stone shows a bare table with a fine star in it
  if (look.heart && !v0) heart(f, look.heart, rgb(g.light));
  else if (look.heart) sparks(f, [[0.5, 0.5, 0.13], [0.61, 0.4, 0.045], [0.4, 0.62, 0.035]], mix(rgb(g.light), [1, 1, 1], 0.5), 0.8);
  cut(f, { deep: rgb(g.deep), mid: rgb(g.mid), light: rgb(g.light), glint: [1, 1, 1] }, 0.1);
  if (prism) f.each((u, v, i) => { const o = octD(u, v, 0.15); return o.d > 0 && o.d < 0.1 ? { c: mix(f.col(i), hue(Math.atan2(v - 0.5, u - 0.5) / 6.283), 0.6) } : null; });
  sparks(f, v0 ? [[0.74, 0.24, 0.07], [0.22, 0.76, 0.05]] : [[0.33, 0.31, 0.09]], [1, 1, 1], 0.5);
}
function heart(f: Face, kind: string, light: RGB): void {
  const at = (u: number, v: number): number => { // 1 inside the sign
    const x = u - 0.52, y = v - 0.53, r = Math.hypot(x, y);
    if (kind === 'ember') { const t = (y + 0.17) / 0.32, w = t > 0 && t < 1 ? 0.12 * Math.sin(Math.pow(t, 1.35) * 3) : 0; return sm(-0.006, 0.006, w - Math.abs(x - Math.sin(t * 5) * 0.02)); }
    if (kind === 'tide') { let k = 0; for (const o of [-0.08, 0.01, 0.1]) k = Math.max(k, sm(0.026, 0.014, Math.abs(y - o - Math.sin(x * 26) * 0.024)) * sm(0.16, 0.13, Math.abs(x))); return k; }
    if (kind === 'fern' || kind === 'leaf') { const a = (x + y) * 0.7071, b = (x - y) * 0.7071, w = 0.085 * Math.cos((b / 0.17) * 1.5); const vein = Math.min(Math.abs(a), Math.abs(near((b + Math.abs(a) * 0.8) * 16)) / 16); return Math.abs(b) < 0.17 ? sm(-0.006, 0.006, w - Math.abs(a)) * (vein < 0.007 ? 0.35 : 1) : 0; }
    if (kind === 'vault') return Math.max(sm(0.075, 0.062, r), sm(0.03, 0.02, Math.abs(near((Math.atan2(y, x) / 6.283) * 8)) * r * 0.8) * sm(0.095, 0.105, r) * sm(0.16, 0.15, r));
    return flake(x, y, 0.16);
  };
  f.each((u, v, i) => {
    const k = at(u, v), r = Math.hypot(u - 0.52, v - 0.53), halo = 0.42 * sm(0.24, 0.04, r);
    if (k < 0.02 && halo < 0.01) return null;
    return { c: mix(mix(f.col(i), light, halo * 0.6), mix(light, [1, 1, 1], 0.55), k), e: Math.max(f.e[i]!, k, halo) };
  });
}

// ---------- blocks with a face of their own (1 Jan, the weakest twenty: twins told apart, calmer faces) ----------

/** Split slate: thin plates of uneven height lying on each other, some a little further out; from above a few broad flags. */
function cleft(f: Face, base: RGB, joint: RGB, seed: number): void {
  if (f.top) { stones(f, [[0.28, 0.3], [0.8, 0.62], [0.3, 0.86]], base, seed, { bevel: 0.03, deep: 0.03, round: 90, facet: 0.006, joint, vary: 0.1 }); return; }
  const at = [0, 0.15, 0.27, 0.46, 0.58, 0.78, 0.89, 1];
  f.each((u, v0) => {
    const v = wrap1(v0 + (noise(u, v0, 4, 3, seed) - 0.5) * 0.045);
    let r = 0;
    while (v >= at[r + 1]!) r++;
    const cut1 = jit(r, seed + 2), cut2 = wrap1(cut1 + 0.42 + jit(r, seed + 4) * 0.2), wu = u + (noise(u, v0, 5, 7, seed + 6) - 0.5) * 0.03;
    const du = Math.min(Math.abs(near(wu - cut1)), Math.abs(near(wu - cut2)));
    const id = r * 2 + (wrap1(wu - cut1) < wrap1(cut2 - cut1) ? 0 : 1);
    const d = Math.min(v - at[r]!, at[r + 1]! - v, du) - 0.009;
    const face = sm(0, 0.02, d), lay = Math.sin((v * 26 + noise(u, v0, 3, 5, seed + 8) * 2) * 6.283);
    return { h: d < 0 ? 0 : 0.012 + face * (0.022 + jit(id, seed + 5) * 0.03) + lay * 0.0012, c: mix(joint, tone(base, (jit(id, seed + 7) - 0.5) * 0.26 + lay * 0.025), sm(-0.003, 0.006, d)) };
  });
}
/** Fire under the stone: it shows only in the block's own joints, in stretches, so the stones stay readable. `share` = how much of the joints burns. */
function emberJoints(f: Face, seed: number, share: number, deep = 0.012): void {
  const open = f.h.map((h) => (h < deep ? 1 : 0)), near1 = f.blur(open, 4);
  f.each((u, v, i) => {
    const hot = sm(1 - share, 1 - share + 0.14, fbm(u, v, 3, 3, seed));
    if (open[i]) return { c: mix(rgb('#3a1614'), mix(rgb('#ff6a12'), rgb('#ffdc7a'), sm(0.5, 0.95, near1[i]!)), hot), e: hot, g: 0 };
    const k = hot * sm(0.06, 0.5, near1[i]!);
    return k > 0.01 ? { c: mix(f.col(i), rgb('#ff5a1a'), 0.5 * k), e: 0.25 * k } : null;
  });
}
/** A vein across the tile that closes on all sides (a, b = whole turns): 1 in its heart .. 0. */
const veinAt = (u: number, v: number, a: number, b: number, off: number, seed: number, w: number, bend = 0.9): number =>
  sm(w, w * 0.35, Math.abs(near(u * a + v * b + off + (fbm(u, v, 2, 2, seed) - 0.5) * bend)) / Math.hypot(a, b));

const emberMasonry: Draw = (f, k) => {
  bricks(f, ROWS4, k.b, rgb('#23222d'), k.seed, { gap: 0.016, vary: 0.14 });
  emberJoints(f, 4, 0.5);
};

const MADE: Record<string, Draw> = {
  whetstone: (f, k) => {
    // honing stones on a stack: long smooth bars, blue grey and pale buff in turn, each worn a little hollow
    const rows = 4, at = [0.5, 0.15, 0.72, 0.3];
    f.each((u, v) => {
      const r = Math.min(rows - 1, Math.floor(v * rows)), x = near(u - at[r]! - 0.5), y = (v * rows - r - 0.5) / rows;
      const d = boxD(x, y, 0.5 - 0.009, 0.5 / rows - 0.009, 0.022), n = fbm(u, v, 4, 6, k.seed) - 0.5;
      const scratch = sm(0.86, 0.98, noise(wrap1(u + v * 2), wrap1(v), 30, 2, 9)) * 0.1;
      const c = r % 2 ? rgb('#d6c8a6') : f.top ? rgb('#8b98b4') : rgb('#74819f');
      return { h: d < 0 ? 0 : 0.034 * sm(0, 0.028, d) - 0.012 * (1 - (x / 0.5) ** 2) * sm(0, 0.05, d), c: mix(rgb('#3d4358'), tone(c, n * 0.14 + scratch), sm(-0.003, 0.007, d)), g: 0.25 };
    });
  },
  weathered_chalk: (f, k) => {
    // soft white chalk washed round by the rain, flints sitting in it
    stones(f, f.top ? [[0.3, 0.28], [0.78, 0.7]] : [[0.26, 0.24], [0.76, 0.3], [0.5, 0.74]], f.top ? rgb('#f4f2ec') : rgb('#ebe7dd'), k.seed + 2, { gap: 0.004, bevel: 0.15, deep: 0.05, round: 34, warp: 0.09, vary: 0.05, facet: 0.006, joint: rgb('#c3b9a8') });
    f.each((u, v, i) => { const n = fbm(u, v, 6, 9, 31) - 0.5; return { h: f.h[i]! + n * 0.02, c: tone(f.col(i), n * 0.1) }; });
    for (const [x, y, r] of f.top ? [[0.56, 0.44, 0.045], [0.14, 0.78, 0.034]] as const : [[0.5, 0.45, 0.05], [0.13, 0.57, 0.04], [0.86, 0.6, 0.046], [0.3, 0.94, 0.03]] as const) {
      // a long chipped splinter, never a round dot (that read as an eye)
      f.lay(x, y, r * 1.9, r * 0.75, jit(r * 1000, 3) * 0.9 - 0.45, 0.03, (a, b) => { const e = 1 - Math.abs(a) * 0.75 - Math.abs(b) * 0.6 + 0.1 * Math.sin(a * 9); return e > 0.25 ? 0.03 * sm(0.25, 0.6, e) : null; }, (a, b) => tone(rgb('#8a8f9c'), a + b < 0 ? 0.12 : -0.12), { force: true });
    }
  },
  rimed_slate: (f) => { cleft(f, rgb('#5d6f92'), rgb('#232a3e'), 5); },
  ember_slate: (f) => { cleft(f, f.top ? rgb('#56607a') : rgb('#4a536c'), rgb('#1c1e2b'), 5); emberJoints(f, 12, 0.56); },
  ember_granite: (f, k, look) => { P.fleck!(f, { ...k, b: rgb(f.top ? '#a0596c' : '#8d4c60'), d: rgb('#4b2436') }, look); emberJoints(f, 7, 0.6); },
  ember_brick: emberMasonry,
  ember_stone_bricks: emberMasonry,
  ember_flint: (f, k) => {
    // big black glassy nodules, the fire deep between them
    stones(f, scatter(8, k.seed + (f.top ? 9 : 6), 0.32), rgb(f.top ? '#414861' : '#363c54'), k.seed, { gap: 0.013, bevel: 0.1, deep: 0.085, round: 46, joint: rgb('#201a22'), g: 1, vary: 0.16 });
    emberJoints(f, 21, 0.72);
  },
  carved_brick: (f, k) => {
    // rubbed brick: a border of bricks round one raised diamond point
    const B = 0.15, red = rgb(f.top ? '#c84f42' : '#bd453b'), joint = rgb('#e0c8b4');
    f.each((u, v) => {
      const e = Math.min(u, v, 1 - u, 1 - v), x = Math.abs(u - 0.5), y = Math.abs(v - 0.5), n = fbm(u, v, 7, 7, k.seed) - 0.5;
      if (e < B) {
        const lying = Math.min(v, 1 - v) < Math.min(u, 1 - u), a = (lying ? u : v) * 4, id = Math.floor(a) + (lying ? 0 : 4);
        const d = Math.min(e, B - e, Math.abs(near(a)) / 4, Math.abs(Math.min(u, 1 - u) - Math.min(v, 1 - v)) * 0.7071) - 0.008;
        return { h: d < 0 ? 0.006 : 0.008 + 0.03 * sm(0, 0.022, d), c: mix(joint, tone(red, (jit(id, 5) - 0.5) * 0.2 + n * 0.14), sm(-0.003, 0.006, d)) };
      }
      const d = 0.31 - x - y; // the diamond, its four slopes each catch their own light
      if (d < 0) return { h: 0.004, c: tone(rgb('#7c2b2a'), n * 0.14) };
      return { h: 0.012 + 0.03 * sm(0, 0.02, d) + d * 0.16, c: tone(rgb('#d8644c'), n * 0.12 + (d > 0.02 && Math.min(x, y) < 0.006 ? 0.18 : 0)) };
    });
  },
  glazed_marble: (f) => {
    // broad polished plates with one vein running on through all of them, a small dark inlay in a gold rim where four meet
    f.each((u, v) => {
      const d = Math.min(Math.abs(near(u)), Math.abs(near(v))) - 0.006, q = Math.abs(near(u)) + Math.abs(near(v));
      if (q < 0.24) return q < 0.165 ? { h: 0.03, c: rgb('#2f5f96'), g: 1 } : { h: 0.036, c: rgb('#e8b244'), g: 1 };
      const a = veinAt(u, v, 1, 1, 0.3, 21, 0.055), b = veinAt(u, v, 1, 2, 0.72, 33, 0.022), c = veinAt(u, v, 2, -1, 0.1, 8, 0.014);
      const shine = sm(0.12, 0, Math.abs(near(u - v * 0.999 + 0.3))) * 0.3;
      return { h: 0.03 * sm(0, 0.018, d), c: mix(rgb('#a9b0c0'), tone(mix(rgb(f.top ? '#f7f8fb' : '#eef0f5'), rgb('#7f8ca8'), clamp(a * 0.6 + b * 0.75 + c * 0.5)), shine), sm(-0.002, 0.005, d)), g: 0.8 };
    });
  },
  gilded_marble: (f) => {
    // white marble mended with gold: the gold runs in the veins themselves, no net over it
    f.each((u, v) => {
      const n = (fbm(u, v, 2, 2, 5) - 0.5) * 0.08, grey = clamp(veinAt(u, v, 1, 1, 0.1, 17, 0.1) * 0.35 + veinAt(u, v, 1, -2, 0.55, 29, 0.035) * 0.6);
      const gold = Math.max(veinAt(u, v, 1, 1, 0.45, 12, 0.042, 0.5), veinAt(u, v, 2, -1, 0.2, 40, 0.022, 0.5));
      return gold > 0.3 ? { h: 0.02 + 0.03 * gold, c: tone(rgb('#f2b233'), gold < 0.6 ? -0.25 : 0.06), g: 1 } : { h: 0.02, c: tone(mix(rgb(f.top ? '#f8f9fb' : '#eff1f5'), rgb('#7d8aa6'), grey), n), g: 0.5 };
    });
  },
  purple_planks: (f, k, look) => { P.painted!(f, { ...k, b: tone(k.b, f.top ? 0.1 : 0.05), m: rgb('#9a7a86') }, look); },
  sunvault: (f, k) => {
    // pale sun crystal: long rays cut from edge to edge round one bright dome (Honeyknot beside it is amber with a leaf)
    const n = k.v ? 12 : 16, cy = 0.5;
    f.each((u, v) => {
      const x = u - 0.5, y = v - cy, r = Math.hypot(x, y), a = wrap1(Math.atan2(y, x) / 6.283 + 0.5 / n) * n, up = Math.floor(a) % 2 === 0;
      const line = sm(0.014, 0.003, Math.min(wrap1(a), 1 - wrap1(a)) * r * 6.283 / n), R = k.v ? 0.13 : 0.19;
      if (r < R) { const t = r / R; return { h: 0.05, c: mix(rgb('#ffffff'), rgb('#fff0a0'), sm(0.1, 0.95, t)), e: 0.85 - 0.3 * t, g: 0 }; }
      const lit = (-x * 0.5 - y) * 0.5;
      const c = tone(mix(rgb(up ? '#fff3a6' : '#ffdb3c'), rgb(up ? '#ffe35a' : '#f3bd14'), sm(R, 0.68, r)), clamp(lit, -0.16, 0.2));
      return { h: 0.04, c: mix(mix(c, rgb('#fffdf0'), line * 0.6), rgb('#fffdf0'), sm(0.014, 0.002, r - R) * 0.9), e: 0.12 + 0.3 * sm(0.4, R, r), g: 0 };
    });
  },
};
/** These draw their overlay themselves. */
const OWN_OVERLAY: ReadonlySet<string> = new Set(['weathered_chalk', 'ember_slate', 'ember_granite', 'ember_brick', 'ember_stone_bricks', 'ember_flint', 'gilded_marble', 'glazed_marble', 'carved_brick']);

// ---------- overlays ----------

function overlay(f: Face, look: BlockLook, k: Ink): void {
  const s = k.seed + 40;
  switch (look.overlay) {
    case 'moss': moss(f, k.d, s, f.top ? 0.5 : 0.34, 0.3); break;
    case 'overgrown': moss(f, rgb('#7fa52a'), s, f.top ? 0.46 : 0.32, 0.26); break;
    case 'speckle': {
      if (look.pattern === 'fleck') break;
      const berry = look.pattern === 'hedge', q = scatter(berry ? 14 : 30, s, berry ? 0.2 : 0.13);
      if (berry) { q.forEach(([x, y]) => rivet(f, x, y, 0.034, 0.07, k.d)); break; }
      f.each((u, v, i) => { if (f.h[i]! < 0.016) return null; const c = cell(u, v, q, 200); return Math.hypot(c.dx, c.dy) < 0.012 + jit(c.id, 2) * 0.016 ? { c: mix(f.col(i), c.id % 3 ? k.d : tone(k.b, 0.4), 0.6) } : null; });
      break;
    }
    case 'veins':
      if (look.pattern !== 'marble') f.each((u, v, i) => { const a = Math.abs(near(u + v * 2 + (fbm(u, v, 3, 3, 5) - 0.5) * 0.9)); return { c: mix(f.col(i), rgb('#b9b2cd'), sm(0.05, 0, a) * 0.5) }; });
      goldLine(f);
      break;
    case 'frost': f.each((u, v, i) => { const n = fbm(u, v, 5, 5, s) + (f.top ? 0.12 : sm(0.4, 0, v) * 0.3) - 0.56; return n > 0 ? { c: mix(f.col(i), [0.96, 0.99, 1], sm(0, 0.12, n) * 0.85), h: f.h[i]! + sm(0, 0.1, n) * 0.012 } : null; }); break;
    case 'bands': f.each((u, v, i) => { if (f.top) return null; const w = near(v * 3 + Math.sin(u * 6.283) * 0.16 + noise(u, v, 3, 3, s) * 0.5); return { c: mix(f.col(i), k.d, 0.42 * sm(0.14, 0.04, Math.abs(w))), h: f.h[i]! - 0.012 * sm(0.09, 0, Math.abs(w)) }; }); break;
    case 'lichen': for (const [x, y, r] of [[0.28, 0.3, 0.15], [0.72, 0.62, 0.17], [0.2, 0.82, 0.09], [0.86, 0.16, 0.08]] as const) f.lay(x, y, r, r, 0, 0.05, (a, b) => { const q = Math.hypot(a, b) * (1 + 0.14 * Math.sin(Math.atan2(b, a) * 7)); return q < 1 ? 0.012 * Math.abs(Math.cos(q * 5)) + 0.004 : null; }, (a, b) => tone(mix(k.d, rgb('#d5dc9a'), 0.4), Math.hypot(a, b) < 0.4 ? -0.1 : 0.12), { force: true }); break;
    case 'weathered': {
      const pit = scatter(18, s, 0.17);
      f.each((u, v, i) => {
        const c = cell(u, v, pit, 200), r = 0.018 + jit(c.id, 3) * 0.024, d = Math.hypot(c.dx, c.dy * 1.2);
        const salt = f.top ? 0 : sm(0.72, 1, v + (fbm(u, v, 4, 4, 3) - 0.5) * 0.4) * 0.45;
        const o = c.id % 2 && d < r ? { h: f.h[i]! - 0.03 * sm(r, r * 0.5, d), c: tone(f.col(i), -0.3 * sm(r, r * 0.6, d)) } : { c: f.col(i) };
        return { ...o, c: mix(o.c, [0.95, 0.94, 0.9], salt * (0.4 + fbm(u, v, 9, 9, 5))) };
      });
      break;
    }
    case 'silvered': f.each((u, v, i) => { const n = fbm(u, v, 6, 6, s); const c = f.col(i), l = (c[0] + c[1] + c[2]) / 3; return { c: mix(c, [l * 1.04, l * 1.02, l], 0.35 + n * 0.3) }; }); break;
    case 'rime':
      if (f.top) { snow(f, [0.95, 0.98, 1], s); break; }
      icicles(f, [0.96, 0.99, 1], s, 0.26);
      f.each((u, v, i) => { const n = fbm(u, v, 6, 6, s) - 0.5; return n > 0.06 ? { c: mix(f.col(i), rgb('#dff2ff'), sm(0.06, 0.2, n) * 0.6) } : null; });
      break;
    case 'embers': {
      const q = scatter(6, s + 1, 0.34);
      f.each((u, v, i) => {
        const c = cell(u + (noise(u, v, 6, 6, 4) - 0.5) * 0.09, v + (noise(u, v, 6, 6, 9) - 0.5) * 0.09, q, 300);
        if (c.d < 0.013) return { h: 0, c: mix(rgb('#ff7414'), rgb('#ffe88a'), sm(0.011, 0.002, c.d)), e: 1, g: 0 };
        return c.d < 0.07 ? { c: mix(f.col(i), rgb('#ff5a1a'), 0.4 * sm(0.07, 0.013, c.d)), e: 0.22 * sm(0.07, 0.013, c.d) } : null;
      });
      break;
    }
    case 'fireflies': for (const [x, y] of [[0.24, 0.3], [0.72, 0.22], [0.54, 0.7], [0.12, 0.8]] as const) { f.lay(x, y, 0.1, 0.1, 0, 0.09, (a, b) => (Math.hypot(a, b) < 1 ? 0 : null), (a, b) => mix(rgb('#ffe27a'), k.b, sm(0.25, 1, Math.hypot(a, b))), { e: 0.5, force: true }); f.lay(x, y, 0.042, 0.042, 0, 0.1, (a, b) => (Math.hypot(a, b) < 1 ? 0 : null), () => rgb('#fffbd8'), { e: 1, force: true }); } break;
    case 'gilt': {
      const gold = rgb('#f2b233');
      // a net of gold bars that runs on over the whole group (its broad edge goes round the outside: FRAMED), a boss where the bars meet
      f.each((u, v) => { const d = Math.abs(Math.abs(u - 0.5) + Math.abs(v - 0.5) - 0.5) * 0.7071; return d < 0.03 ? { h: 0.06 + 0.02 * sm(0.03, 0.004, d), c: tone(gold, d > 0.024 ? -0.2 : 0.04), g: 1, e: 0 } : null; });
      for (const [x, y] of [[0.5, 0], [0, 0.5]] as const) f.lay(x, y, 0.075, 0.075, 0, 0.08, (p, q) => { const z = Math.max(Math.abs(p), Math.abs(q), (Math.abs(p) + Math.abs(q)) * 0.72); return z < 1 ? 0.035 * sm(1, 0.5, z) : null; }, () => tone(gold, 0.08), { g: 1 });
      break;
    }
  }
}
function goldLine(f: Face): void {
  f.each((u, v, i) => {
    const a = Math.abs(near(u * 1 - v + (fbm(u, v, 3, 3, 12) - 0.5) * 0.8 + 0.3)), w = 0.012 + 0.012 * noise(u, v, 5, 5, 3);
    return a < w && f.h[i]! > 0.012 ? { c: tone(rgb('#e3a83a'), sm(w, 0, a) * 0.2), g: 1, h: f.h[i]! + 0.004 } : null;
  });
}

/** The light in the heart of a legendary block (what its face and frame catch). */
const CORE: Readonly<Record<string, string>> = { hearthstar: '#ff9a2a', moonwell: '#48c4ff', sevenfold: '#f3b8ff' };
/** RANK (24 Dec, owner: a legendary must feel special). Ultra rare: a thin line of lit gold round the cut. Legendary: the light of the core
 *  falls over the whole face, and a broad gold frame (raised in the model, gemShapes 'framed') with a burning inner edge and four studs. */
function precious(f: Face, id: string, look: BlockLook, k0: number): void {
  if (!isBlockId(id)) return;
  const rank = getBlockType(id).rank;
  if (rank === 'ultra_rare' && look.gem && !joined) f.each((u, v) => { const d = Math.min(u, v, 1 - u, 1 - v); return d < 0.034 ? { h: 0.07, c: mix(rgb('#ffdf6e'), rgb('#f2a52a'), sm(0.012, 0.034, d)), g: 0, e: 0.6 } : null; });
  if (rank !== 'legendary' || !look.gem) return;
  const core = rgb(CORE[id] ?? '#ffffff');
  f.each((u, v, i) => { const r = Math.hypot(u - 0.5, v - 0.5), k = sm(0.62, 0.08, r); return { c: mix(f.col(i), core, k * k * 0.22), e: Math.max(f.e[i]! * 0.8, 0.08 + k * 0.3) }; });
  sparks(f, k0 ? [[0.36, 0.4, 0.11], [0.63, 0.34, 0.07], [0.6, 0.64, 0.12], [0.34, 0.68, 0.06]] : [[0.5, 0.5, 0.24]], [1, 1, 1], 1);
  f.each((u, v, i) => {
    const d = Math.min(u, v, 1 - u, 1 - v);
    if (d < 0.07) return { h: 0.09, c: mix(rgb('#f5a81c'), rgb('#ffdc62'), sm(0.03, 0, Math.abs(d - 0.032))), g: 0.6, e: 0.3 };
    return d < 0.1 ? { h: 0.05, c: mix(core, [1, 1, 1], 0.3), g: 0, e: 0.75 } : d < 0.17 ? { c: mix(f.col(i), core, 0.5 * sm(0.17, 0.1, d)), e: Math.max(f.e[i]!, 0.6 * sm(0.17, 0.1, d)) } : null;
  });
  for (const [x, y] of [[0.075, 0.075], [0.925, 0.075], [0.075, 0.925], [0.925, 0.925]] as const) f.lay(x, y, 0.07, 0.07, 0, 0.1, (a, b) => { const q = Math.abs(a) + Math.abs(b); return q < 1 ? 0.04 * (1 - q) : null; }, () => mix(core, [1, 1, 1], 0.5), { e: 0.9, force: true });
}

/** One finished face: N x N colours (0..1) and light. */
export function drawFace(look: BlockLook, id: string, top: boolean, v = 0): { rgb: Float32Array; e: Float32Array } {
  const f = new Face(top);
  joined = FRAMED[id] !== undefined;
  const own = OWN[id];
  const col = (k: 'base' | 'detail' | 'top' | 'mortar', n: PaletteName): RGB => (own?.[k] ? rgb(own[k]!) : paint(n));
  let seed = 3;
  for (const ch of look.pattern) seed = (seed * 31 + ch.charCodeAt(0)) % 997;
  const k: Ink = { b: top ? col('top', look.top) : col('base', look.base), d: col('detail', look.detail), m: look.mortar ? col('mortar', look.mortar) : null, id, seed, v };
  const draw = MADE[id] ?? P[look.pattern];
  let o: ReturnType<Draw> = undefined;
  if (draw) o = draw(f, k, look);
  else {
    sketch(f, { ...look, overlay: 'none', rarity: 'none', gem: null }, top, { relief: 1.1 });
    const lit = new Set(look.glowOnly.map((n) => paint(n).join()));
    if (lit.size) f.each((_u, _v, i) => ({ e: [...lit].some((h) => { const c = h.split(',').map(Number), q = f.col(i); return Math.hypot(c[0]! - q[0], c[1]! - q[1], c[2]! - q[2]) < 0.16; }) ? 1 : 0 }));
    if (v) {
      if (look.pattern === 'delft') sprig(f, k.d);
      else if (look.pattern === 'banner') banner(f, v, k.b);
      else if (id === 'campfire_block') fires(f);
      else carve(f, id);
    }
  }
  if (!OWN_OVERLAY.has(id)) overlay(f, look, k);
  if (look.gem && draw && !['gem', 'cinder', 'lava', 'quartz', 'conch', 'sunburst', 'starfield', 'tide', 'hearth', 'moon', 'glowshroom', 'aurora'].includes(look.pattern)) {
    const g = GEMS[look.gem] ?? GEMS.crystal!;
    cut(f, { deep: rgb(g.deep), mid: rgb(g.mid), light: rgb(g.light), glint: [1, 1, 1] }, 0.08);
  }
  precious(f, id, look, id === 'sevenfold' || id === 'moonwell' ? v : 0);
  return { rgb: f.finish(o ?? {}), e: f.e };
}
export { N, mixN };
