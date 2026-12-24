// BLOCK FACES (24 Dec): one sculpted face per block PATTERN (client/src/three/blocks/blockLooks.ts), in the colours of the block's look, so the
// 200 blocks are one family. Built after the owner's sheets Bladen/blocks-basic.png and blocks-rare.png. Every pattern wraps on all sides.
// What has no pattern of its own here (carvings, rugs, dye cakes ...) is modelled from its 32 x 32 drawing (sketch()).
import { drawPattern } from '../../client/src/three/blocks/blockTextures.ts';
import type { BlockLook } from '../../client/src/three/blocks/blockLooks.ts';
import { PALETTE, PALETTE_NAMES, type PaletteName } from '../../shared/src/palette.ts';
import { getBlockType, isBlockId } from '../../shared/src/index.ts';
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
  sandstone: { base: '#e2d0ac', top: '#e8d8b8', detail: '#b99b74' },
  slate: { base: '#59667f', top: '#617089' },
  granite: { base: '#cf8791', top: '#d8949d' },
  marble: { base: '#f0f1f4', top: '#f3f4f6', detail: '#b2b8c8' },
  cobblestone: { base: '#717681', top: '#797e89', mortar: '#3f434e' },
  mossy_stone: { base: '#80858f', top: '#868b95', detail: '#6da028' },
  rune_stone: { base: '#666b80', top: '#666b80', detail: '#54e6fb' },
  glass: { base: '#36ade8', detail: '#d6f6ff', top: '#36ade8' },
  copper_plate: { base: '#cf7850', top: '#d37e56', detail: '#9a4a25' },
  frost_brick: { base: '#6fb4dc', top: '#eef8fc', detail: '#f4fbfd' },
};

export interface Ink { b: RGB; d: RGB; m: RGB | null; id: string; seed: number }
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
function pebbles(f: Face, pts: readonly (readonly [number, number, number])[], col: RGB, base: number, seed = 1): void {
  pts.forEach(([x, y, r], i) => {
    const c = tone(col, (jit(i, seed) - 0.5) * 0.3);
    f.lay(x, y, r, r * 0.8, jit(i, 7) * 3, base, (a, b) => { const q = a * a + b * b; return q < 1 ? r * 0.55 * Math.pow(1 - q, 0.45) : null; }, () => c);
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
    f.each((u, v) => { const x = u - 0.5, y = v - 0.52, r = Math.hypot(x, y), a = Math.abs(near((Math.atan2(x, -y) / 6.283) * 5)) * 2, e = 0.37 - 0.2 * Math.pow(a, 0.8), d = e - r; return d > 0 ? { h: 0, c: mix(rgb('#ffcf52'), rgb('#fffbe0'), sm(0.25, 0, r)), e: 1 } : d > -0.03 ? { h: 0.05, c: paint('gold'), g: 0.8 } : null; });
    brassEdge(f, paint('gold'));
  },
  rune: (f, k) => {
    stones(f, scatter(9, 21, 0.3), k.b, k.seed, { gap: 0.008, bevel: 0.05, deep: 0.05, round: 90, facet: 0.05, vary: 0.16 });
    moss(f, rgb('#8aa82a'), 6, 0.22, 0.1);
    // a cut spiral in straight strokes (our own sign), light in the groove
    const pts: [number, number][] = [];
    for (let i = 0; i < 9; i++) { const a = -0.9 + i * 1.047, r = 0.075 + i * 0.027; pts.push([0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r]); }
    f.each((u, v, i) => {
      let d = 9;
      for (let j = 0; j + 1 < pts.length; j++) d = Math.min(d, seg(u, v, ...pts[j]!, ...pts[j + 1]!).d);
      if (d < 0.021) return { h: 0.012, c: mix(k.d, [0.9, 1, 1], sm(0.02, 0.004, d) * 0.7), e: 1 };
      if (d < 0.036) return { h: 0.02, c: tone(k.b, -0.5), e: 0 };
      return d < 0.12 ? { c: mix(f.col(i), k.d, 0.26 * sm(0.12, 0.036, d)), e: 0.16 * sm(0.12, 0.036, d) } : null;
    });
  },
  honey: (f, k) => {
    glow2(f, rgb('#ffbe3c'), rgb('#e2760f'), 5);
    f.each((u, v, i) => { const s = near(u * 1 + v * 2 + (fbm(u, v, 2, 2, 7) - 0.5) * 1.2); return { c: tone(f.col(i), sm(0.1, 0, Math.abs(s)) * 0.3 - sm(0.2, 0.5, s) * 0.14) }; });
    f.lay(0.5, 0.5, 0.14, 0.25, 0.7, 0.02, (a, b) => { const w = Math.cos(b * 1.5) * (0.92 + 0.08 * Math.cos(b * 22)); return Math.abs(a) < w ? 0.004 : null; }, (a, b) => tone(rgb('#a34a10'), Math.abs(a) < 0.06 || Math.abs(near(b * 3.4 - Math.abs(a) * 1.1)) < 0.07 ? 0.24 : -0.05));
    f.each((u, v) => { const d = seg(u, v, 0.34, 0.69, 0.28, 0.77).d; return d < 0.012 ? { c: rgb('#8f3d0c') } : null; });
    for (const [x, y, r] of [[0.7, 0.27, 0.035], [0.78, 0.36, 0.018], [0.27, 0.32, 0.024], [0.72, 0.72, 0.022]] as const) f.lay(x, y, r, r, 0, 0.02, (a, b) => { const q = Math.hypot(a, b); return q < 1 ? 0.004 : null; }, (a, b) => mix(rgb('#ffd25e'), [1, 0.97, 0.8], sm(0.5, 0.95, Math.hypot(a, b)) * (b + a < 0 ? 1 : 0.35)));
    cut(f, { deep: rgb('#c65f0c'), mid: rgb('#f39a22'), light: rgb('#ffd566'), glint: rgb('#fff2b8') });
  },
  // ----- precious
  cinder: (f, k) => {
    stones(f, scatter(7, 31, 0.34), rgb('#3c3644'), k.seed, { gap: 0.02, bevel: 0.05, deep: 0.05, round: 100, facet: 0.05, joint: rgb('#ff8a1e') });
    f.each((u, v, i) => (f.h[i]! < 0.018 ? { c: mix(rgb('#ff6a10'), rgb('#ffe27a'), sm(0.014, 0, f.h[i]!)), e: 1 } : null));
    cut(f, { deep: rgb('#2b2633'), mid: rgb('#4e4656'), light: rgb('#857c8c'), glint: rgb('#c5b7b7') }, 0.085);
  },
  lava: (f) => {
    planes(f, scatter(7, 8, 0.3), (_i, t) => mix(rgb('#5e0f14'), rgb('#c32b1c'), clamp(t)), 4, { line: rgb('#ff7a4a'), lineK: 0.35 });
    river(f, [[-0.05, 0.86], [0.24, 0.74], [0.4, 0.58], [0.62, 0.5], [0.78, 0.3], [1.05, 0.14]], 0.055);
    river(f, [[0.42, 0.58], [0.5, 0.78], [0.72, 0.9], [0.8, 1.05]], 0.034);
    cut(f, { deep: rgb('#6d1218'), mid: rgb('#b0271f'), light: rgb('#ee6a4a'), glint: rgb('#ffc0a0') });
  },
  quartz: (f) => {
    planes(f, scatter(9, 17, 0.27), (_i, t) => mix(rgb('#c06aa6'), rgb('#f2a9cf'), clamp(t)), 6, { lineK: 0.5 });
    const crystal = (x: number, y: number, w: number, h: number, a: number, lift: number): void => { f.lay(x, y, w, h, a, lift, (p, q) => { const tip = q < -0.45 ? (1 + q) / 0.55 : 1; return Math.abs(p) > tip ? null : 0.03 - Math.abs(p - 0.1) * 0.022; }, (p, q) => { const left = p < -0.12, mid = p < 0.45; return tone(mix(left ? rgb('#ffe9f3') : mid ? rgb('#f7b4d6') : rgb('#cc6fae'), rgb('#ffffff'), clamp(-q) * 0.35), q < -0.45 ? 0.2 : (q > 0.2 ? -(q - 0.2) * 0.22 : 0)); }, { g: 0.4 }); };
    crystal(0.2, 0.74, 0.085, 0.24, -0.5, 0.09); crystal(0.82, 0.74, 0.085, 0.24, 0.5, 0.09); crystal(0.34, 0.66, 0.09, 0.3, -0.22, 0.11); crystal(0.68, 0.64, 0.09, 0.31, 0.2, 0.11); crystal(0.5, 0.56, 0.12, 0.42, 0, 0.1);
    cut(f, { deep: rgb('#a04a90'), mid: rgb('#e08cc0'), light: rgb('#ffd9ec'), glint: [1, 1, 1] }, 0.06, 0.1);
  },
  conch: (f) => { // obsidian: black-violet glass, broken in big shells
    planes(f, [[0.2, 0.18], [0.62, 0.3], [0.3, 0.62], [0.78, 0.68], [0.95, 0.2], [0.5, 0.95]], (_i, t) => mix(rgb('#32195a'), rgb('#8148c4'), clamp(t * 0.9)), 9, { line: rgb('#dcb8ff'), lineK: 0.85, lean: 0.2, g: 1 });
    f.each((u, v, i) => { const s = sm(0.035, 0, Math.abs(u - v * 0.6 - 0.22 + (noise(u, v, 3, 3, 2) - 0.5) * 0.1)) * sm(0.05, 0.3, v) * sm(0.75, 0.4, v); return s > 0 ? { c: mix(f.col(i), rgb('#a98cf0'), s * 0.55) } : null; });
    cut(f, { deep: rgb('#2a1550'), mid: rgb('#6236a0'), light: rgb('#b88af0'), glint: rgb('#ecdcff') }, 0.075);
  },
  sunburst: (f) => {
    const c0 = rgb('#e2954e');
    f.each((u, v) => {
      const x = u - 0.5, y = v - 0.5, r = Math.hypot(x, y), a = wrap1(Math.atan2(y, x) / 6.283 + 1 / 32) * 16, ray = Math.floor(a), t = near(a - 0.5) + 0.0;
      const d = Math.min((0.5 - Math.abs(t)) * r * 0.39, r - 0.2) - 0.008, up = ray % 2 === 0;
      const n = fbm(u, v, 6, 6, 3) - 0.5;
      return { h: d < 0 ? 0 : (up ? 0.06 : 0.034) * sm(0, 0.03, d), c: d < 0 ? rgb('#9a5423') : tone(up ? rgb('#f0ac62') : c0, n * 0.2) };
    });
    f.lay(0.5, 0.5, 0.2, 0.2, 0, 0.03, (a, b) => { const q = Math.hypot(a, b); return q < 1 ? (q > 0.82 ? 0.035 : 0.02 + 0.07 * Math.sqrt(1 - (q / 0.85) ** 2 * 0.99)) : null; }, (a, b) => { const q = Math.hypot(a, b); return q > 0.82 ? rgb('#c9731f') : mix(rgb('#fff6b0'), rgb('#ffa81e'), sm(0, 0.95, Math.hypot(a + 0.2, b + 0.25))); }, { force: true });
    f.each((u, v) => { const r = Math.hypot(u - 0.5, v - 0.5); return r < 0.164 ? { e: 1 } : r < 0.3 && r > 0.2 ? { e: 0.2 * sm(0.3, 0.2, r) } : null; });
    cut(f, { deep: rgb('#a8602c'), mid: rgb('#d88d49'), light: rgb('#f8cc8c'), glint: rgb('#ffeec4') }, 0.055, 0.1);
  },
  starfield: (f) => {
    glow2(f, rgb('#5a4ae0'), rgb('#2c2494'), 6);
    f.each((u, v, i) => { const s = near(u - v + (fbm(u, v, 2, 2, 4) - 0.5) * 0.9 - 0.4); return { c: mix(f.col(i), rgb('#a86af0'), sm(0.16, 0, Math.abs(s)) * 0.4 + sm(0.02, 0, Math.abs(s)) * 0.3) }; });
    f.each((u, v, i) => { const r = Math.hypot(u - 0.5, v - 0.5); return r < 0.3 ? { c: mix(f.col(i), rgb('#ffc9a0'), 0.5 * sm(0.3, 0, r) ** 2), e: 0.35 * sm(0.3, 0, r) } : null; });
    sparks(f, [[0.5, 0.5, 0.42]], rgb('#ffe98a'), 1);
    sparks(f, [[0.25, 0.29, 0.085], [0.76, 0.28, 0.06], [0.24, 0.74, 0.06], [0.75, 0.75, 0.09], [0.63, 0.2, 0.035], [0.18, 0.52, 0.03]], rgb('#fff8dc'), 0.9);
    cut(f, { deep: rgb('#4a2fb4'), mid: rgb('#8a68ee'), light: rgb('#d2b8ff'), glint: rgb('#f3e6ff') });
  },
  tide: (f) => {
    f.each((u, v) => { const t = v * 1.0 + Math.sin(u * 6.283) * 0.04, s = near(t * 5 + noise(u, v, 2, 2, 4)); return { h: Math.abs(s) * 0.02, c: tone(mix(rgb('#4fc3e8'), rgb('#1478b4'), sm(0.05, 0.95, v)), s * 0.16), g: 0.4 }; });
    // two curling waves: a rolled arm with a pale crest
    const curl = (cx: number, cy: number, R: number, flip: number, lift: number): void => {
      f.each((u, v, i) => {
        const x = (u - cx) * flip, y = v - cy, r = Math.hypot(x, y);
        let a = Math.atan2(y, x); // 0 = right
        if (a < -0.35) a += 6.283;
        // the spiral runs from the outside foot round over the top into the heart
        const turn = a / 6.283, rr = R * (0.2 + 0.8 * turn), w = R * (0.07 + 0.2 * turn);
        const d = Math.min(Math.abs(r - rr), r < R * 0.24 ? 9 : 9) / w;
        if (d > 1) return null;
        const inner = (r - rr) / w;
        const h = lift + 0.05 * Math.sqrt(1 - d * d);
        if (h < f.h[i]!) return null;
        return { h, c: inner > 0.15 ? mix(rgb('#d8f3ec'), [1, 1, 1], sm(0.15, 0.7, inner)) : mix(rgb('#2f9fcf'), rgb('#8fdcea'), inner + 1), e: inner > 0.15 ? 0.3 : 0.08, g: 0.4 };
      });
    };
    curl(0.62, 0.46, 0.33, -1, 0.05); curl(0.24, 0.72, 0.17, -1, 0.07);
    f.each((u, v) => { const y = 0.86 + Math.sin(u * 6.283 + 1) * 0.04; return v > y ? { h: 0.13 * sm(0, 0.05, v - y), c: mix(rgb('#bdeef0'), rgb('#1f8cc4'), sm(0, 0.05, v - y)), g: 0.4, e: 0 } : null; });
    cut(f, { deep: rgb('#1a6fa8'), mid: rgb('#3fb0dc'), light: rgb('#a4e8f4'), glint: rgb('#eaffff') }, 0.06, 0.1);
  },
  hearth: (f) => {
    // a black iron-stone cube, a gold band drawn in to four points, fire behind it
    glow2(f, rgb('#e8501a'), rgb('#8c1c12'), 4);
    f.each((u, v) => { const n = noise(u, v, 9, 9, 6); return n > 0.8 && Math.abs(u - 0.5) + Math.abs(v - 0.5) < 0.3 ? { c: rgb('#ffc05a'), e: 0.8 } : { e: 0.3 * sm(0.4, 0.05, Math.hypot(u - 0.5, v - 0.55)) }; });
    for (const [s, c, e] of [[1, '#ff7d16', 1], [0.7, '#ffc03a', 1], [0.4, '#fff6c4', 1]] as const) f.lay(0.5, 0.5 + (1 - s) * 0.14, 0.19 * s, 0.25 * s, 0, 0.05 + (1 - s) * 0.02, (a, b) => { const t = (b + 1) / 2, w = Math.sin(Math.pow(t, 1.35) * 3.0) * (0.86 + 0.14 * Math.sin(t * 9)) + 0.02; return Math.abs(a - Math.sin(t * 5) * 0.16 * (1 - t)) < w ? 0.004 : null; }, () => rgb(c), { e });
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
  moon: (f) => {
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
      sparks(f, [[0.36, 0.42, 0.045], [0.65, 0.36, 0.035], [0.62, 0.6, 0.03], [0.38, 0.62, 0.03]], [1, 1, 1], 1);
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
  glowshroom: (f) => {
    stones(f, scatter(8, 12, 0.3), rgb('#4c4663'), 5, { gap: 0.01, bevel: 0.05, deep: 0.04, round: 90, facet: 0.03 });
    const shroom = (x: number, y: number, s: number): void => {
      f.lay(x, y + s * 0.62, s * 0.22, s * 0.62, 0, 0.07, (a) => 0.02 * Math.sqrt(1 - a * a), (_a, b) => tone(rgb('#d9f6ec'), b * -0.2), { e: 0.5 });
      f.lay(x, y, s, s * 0.72, 0, 0.09, (a, b) => { const q = a * a + b * b; return q < 1 && b < 0.42 + 0.1 * Math.cos(a * 9) ? 0.06 * Math.sqrt(1 - q) : null; }, (a, b) => mix(rgb('#c4fff6'), rgb('#1fb4d0'), sm(-0.7, 0.6, b + a * 0.2)), { e: 0.9 });
      for (const [p, q, r] of [[-0.4, -0.15, 0.17], [0.3, -0.35, 0.14], [0.45, 0.12, 0.12]] as const) f.lay(x + p * s, y + q * s, r * s, r * s, 0, 0.155, (a, b) => (a * a + b * b < 1 ? 0.004 : null), () => [0.97, 1, 1], { e: 1, force: true });
    };
    if (f.top) { shroom(0.36, 0.34, 0.17); shroom(0.68, 0.56, 0.1); shroom(0.32, 0.7, 0.1); }
    else { shroom(0.42, 0.4, 0.22); shroom(0.74, 0.62, 0.1); shroom(0.2, 0.7, 0.09); }
    f.each((u, v, i) => (f.e[i]! < 0.05 ? { c: mix(f.col(i), rgb('#2ec6d8'), 0.32 * sm(0.42, 0.1, Math.hypot(u - 0.46, v - 0.5))) } : null));
    moss(f, rgb('#4c8f6c'), 9, 0.2, 0.1);
    cut(f, { deep: rgb('#2b2740'), mid: rgb('#554e70'), light: rgb('#8d86a8'), glint: rgb('#b9e8ea') }, 0.055, 0.1);
  },
  aurora: (f) => {
    glow2(f, rgb('#1f6a6a'), rgb('#0f2b4a'), 6);
    ([['#5df08a', 0.3, 0], ['#45dff0', 0.5, 1.7], ['#c27af0', 0.7, 3.1]] as const).forEach(([c, y, p]) => f.each((u, v, i) => { const m = y + Math.sin(u * 6.283 + p) * 0.08, t = v - m; if (t > 0.045 || t < -0.26) return null; const k = t > 0 ? sm(0.045, 0, t) : Math.pow(1 + t / 0.26, 1.6) * (0.72 + 0.28 * noise(u, 0.5, 24, 2, 3)); return { c: mix(f.col(i), mix(rgb(c), [1, 1, 1], k * k * 0.35), k * 0.85), e: Math.max(f.e[i]!, k * 0.8) }; }));
    sparks(f, [[0.28, 0.2, 0.05], [0.72, 0.18, 0.035], [0.82, 0.82, 0.045], [0.2, 0.8, 0.035]], [1, 1, 1], 1);
    cut(f, { deep: rgb('#12504e'), mid: rgb('#2f9a86'), light: rgb('#9af0c8'), glint: rgb('#effff4') });
  },
  crystal: (f, k) => { planes(f, scatter(10, k.seed + 2, 0.26), (_i, t) => tone(mix(k.b, k.d, clamp(t) * 0.6), (t - 0.5) * 0.24), 4, { lineK: 0.7, lean: 0.24 }); },
  gem: (f, k, look) => { gem(f, look); },
};

const HAMMER = scatter(26, 5, 0.17);
const SPANDREL = [[0.1, 0.1], [0.9, 0.1], [0.05, 0.36], [0.95, 0.36], [0.5, 0.04], [0.3, 0.03], [0.7, 0.03], [0.05, 0.66], [0.95, 0.66]] as const;

function snow(f: Face, c: RGB, seed: number): void {
  f.each((u, v) => { const n = fbm(u, v, 3, 3, seed), g = tuft(u, v, 20, 2) - 0.5; return { h: n * 0.09 + g * 0.004, c: mix(tone(c, g * 0.05), rgb('#b8d4ee'), sm(0.55, 0.3, n) * 0.55) }; });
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
function gem(f: Face, look: BlockLook): void {
  const g = GEMS[look.gem ?? 'crystal'] ?? GEMS.crystal!;
  const prism = look.gem === 'prism';
  const hue = (t: number): RGB => { const c = [0, 2 / 3, 1 / 3].map((o) => 0.5 + 0.5 * Math.cos((t + o) * 6.283)); return mix([1, 1, 1], c as unknown as RGB, 0.55); };
  f.each((u, v) => {
    const x = u - 0.5, y = v - 0.5, a = wrap1(Math.atan2(y, x) / 6.283 + 1 / 16) * 8, k = Math.floor(a), r = Math.max(Math.abs(x), Math.abs(y), (Math.abs(x) + Math.abs(y)) * 0.7071);
    const inTable = r < 0.2;
    const lit = [0.32, 0.12, 0.0, 0.2, 0.55, 0.95, 0.8, 0.55][k]!;
    const base = prism ? mix(hue(k / 8 + r * 0.5), [1, 1, 1], inTable ? 0.45 : 0.05) : mix(rgb(g.rim), rgb(g.heart), inTable ? 0.72 + (0.2 - r) : 0.12 + lit * 0.7);
    const line = Math.max(sm(0.012, 0.002, Math.abs(r - 0.2)), inTable ? 0 : sm(0.016, 0.002, Math.min(wrap1(a), 1 - wrap1(a)) * r * 0.78));
    return { h: 0.04, c: mix(base, rgb(g.light), line * 0.55 + sm(0.05, 0, Math.abs(x + y + 0.16)) * (inTable ? 0.4 : 0)), e: 0.1 + (inTable ? 0.12 : 0), g: 0 };
  });
  if (look.heart) heart(f, look.heart, rgb(g.light));
  cut(f, { deep: rgb(g.deep), mid: rgb(g.mid), light: rgb(g.light), glint: [1, 1, 1] }, 0.1);
  if (prism) f.each((u, v, i) => { const o = octD(u, v, 0.15); return o.d > 0 && o.d < 0.1 ? { c: mix(f.col(i), hue(Math.atan2(v - 0.5, u - 0.5) / 6.283), 0.6) } : null; });
  sparks(f, [[0.33, 0.31, 0.09]], [1, 1, 1], 0.5);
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
      f.each((u, v) => { const d = Math.min(u, v, 1 - u, 1 - v); return d < 0.095 ? { h: 0.05 + 0.04 * Math.pow(Math.sin(clamp(d / 0.095) * 3.14), 0.6), c: tone(gold, d > 0.07 ? -0.12 : 0.05), g: 1, e: 0 } : null; });
      f.each((u, v) => { const x = Math.abs(u - 0.5), y = Math.abs(v - 0.5), d = Math.abs(x + y - 0.36); return d < 0.017 && x < 0.4 && y < 0.4 ? { h: 0.06 + 0.015 * sm(0.017, 0, d), c: gold, g: 1 } : null; });
      for (const [x, y, r] of [[0.075, 0.075, 0.09], [0.925, 0.075, 0.09], [0.075, 0.925, 0.09], [0.925, 0.925, 0.09], [0.5, 0.14, 0.04], [0.5, 0.86, 0.04], [0.14, 0.5, 0.04], [0.86, 0.5, 0.04]] as const) f.lay(clamp(x, r, 1 - r), clamp(y, r, 1 - r), r, r, 0, 0.08, (a, b) => { const q = Math.max(Math.abs(a), Math.abs(b), (Math.abs(a) + Math.abs(b)) * 0.72); return q < 1 ? 0.035 * sm(1, 0.6, q) : null; }, () => tone(gold, 0.06), { g: 1 });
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
function precious(f: Face, id: string, look: BlockLook): void {
  if (!isBlockId(id)) return;
  const rank = getBlockType(id).rank;
  if (rank === 'ultra_rare' && look.gem) f.each((u, v) => { const d = Math.min(u, v, 1 - u, 1 - v); return d < 0.034 ? { h: 0.07, c: mix(rgb('#ffdf6e'), rgb('#f2a52a'), sm(0.012, 0.034, d)), g: 0, e: 0.6 } : null; });
  if (rank !== 'legendary' || !look.gem) return;
  const core = rgb(CORE[id] ?? '#ffffff');
  f.each((u, v, i) => { const r = Math.hypot(u - 0.5, v - 0.5), k = sm(0.62, 0.08, r); return { c: mix(f.col(i), core, k * k * 0.22), e: Math.max(f.e[i]! * 0.8, 0.08 + k * 0.3) }; });
  sparks(f, [[0.5, 0.5, 0.24]], [1, 1, 1], 1);
  f.each((u, v, i) => {
    const d = Math.min(u, v, 1 - u, 1 - v);
    if (d < 0.07) return { h: 0.09, c: mix(rgb('#f5a81c'), rgb('#ffdc62'), sm(0.03, 0, Math.abs(d - 0.032))), g: 0.6, e: 0.3 };
    return d < 0.1 ? { h: 0.05, c: mix(core, [1, 1, 1], 0.3), g: 0, e: 0.75 } : d < 0.17 ? { c: mix(f.col(i), core, 0.5 * sm(0.17, 0.1, d)), e: Math.max(f.e[i]!, 0.6 * sm(0.17, 0.1, d)) } : null;
  });
  for (const [x, y] of [[0.075, 0.075], [0.925, 0.075], [0.075, 0.925], [0.925, 0.925]] as const) f.lay(x, y, 0.07, 0.07, 0, 0.1, (a, b) => { const q = Math.abs(a) + Math.abs(b); return q < 1 ? 0.04 * (1 - q) : null; }, () => mix(core, [1, 1, 1], 0.5), { e: 0.9, force: true });
}

/** One finished face: N x N colours (0..1) and light. */
export function drawFace(look: BlockLook, id: string, top: boolean): { rgb: Float32Array; e: Float32Array } {
  const f = new Face(top);
  const own = OWN[id];
  const col = (k: 'base' | 'detail' | 'top' | 'mortar', n: PaletteName): RGB => (own?.[k] ? rgb(own[k]!) : paint(n));
  let seed = 3;
  for (const ch of look.pattern) seed = (seed * 31 + ch.charCodeAt(0)) % 997;
  const k: Ink = { b: top ? col('top', look.top) : col('base', look.base), d: col('detail', look.detail), m: look.mortar ? col('mortar', look.mortar) : null, id, seed };
  const draw = P[look.pattern];
  let o: ReturnType<Draw> = undefined;
  if (draw) o = draw(f, k, look);
  else {
    sketch(f, { ...look, overlay: 'none', rarity: 'none', gem: null }, top, { relief: 1.1 });
    const lit = new Set(look.glowOnly.map((n) => paint(n).join()));
    if (lit.size) f.each((_u, _v, i) => ({ e: [...lit].some((h) => { const c = h.split(',').map(Number), q = f.col(i); return Math.hypot(c[0]! - q[0], c[1]! - q[1], c[2]! - q[2]) < 0.16; }) ? 1 : 0 }));
  }
  overlay(f, look, k);
  if (look.gem && draw && !['gem', 'cinder', 'lava', 'quartz', 'conch', 'sunburst', 'starfield', 'tide', 'hearth', 'moon', 'glowshroom', 'aurora'].includes(look.pattern)) {
    const g = GEMS[look.gem] ?? GEMS.crystal!;
    cut(f, { deep: rgb(g.deep), mid: rgb(g.mid), light: rgb(g.light), glint: [1, 1, 1] }, 0.08);
  }
  precious(f, id, look);
  return { rgb: f.finish(o ?? {}), e: f.e };
}
export { N, mixN };
