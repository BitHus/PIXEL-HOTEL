// SURFACES 24 DEC (owner: floors, walls and ground like his reference sheet, made ourselves): the shared TILE PAINTER. Every surface is a small
// field of whole pixels: `v` = how light (1 = the plain colour, below = shade, above = lit) and `part` = what it is (BODY, GAP = joint or mortar,
// ACCENT = moss, a pebble). A field wraps on both sides, so it repeats without a seam, and it holds a handful of flat values, never noise:
// a calm floor under the dolls, no speckles and no shimmer far away. Row 0 is the TOP (light from the top-left).
// Two ways to use one: paintField() on a canvas (room styles, the crypt), or `v` alone as one channel over a vertex colour (house and nature paint).
// Pure and seeded: no Math.random, no rules.

export const BODY = 0;
export const GAP = 1;
export const ACCENT = 2;

export interface Field {
  w: number;
  h: number;
  v: Float32Array;
  part: Uint8Array;
}

/** 0..1 from three whole numbers. */
export function tileHash(a: number, b: number, c = 0): number {
  let h = Math.imul(a + 0x9e3779b1, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35) ^ Math.imul(c + 77, 0x27d4eb2f);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  return ((h ^ (h >>> 12)) >>> 0) / 4294967296;
}
const mod = (a: number, n: number): number => ((a % n) + n) % n;
const pick = (h: number, a: readonly number[]): number => a[Math.floor(h * a.length) % a.length]!;

const field = (w: number, h: number, v = 1, part = BODY): Field => ({ w, h, v: new Float32Array(w * h).fill(v), part: new Uint8Array(w * h).fill(part) });
const idx = (f: Field, x: number, y: number): number => mod(y, f.h) * f.w + mod(x, f.w);
const put = (f: Field, x: number, y: number, v: number, part = BODY): void => {
  const i = idx(f, x, y);
  f.v[i] = v;
  f.part[i] = part;
};
const mul = (f: Field, x: number, y: number, k: number): void => {
  const i = idx(f, x, y);
  if (f.part[i] === BODY) f.v[i]! *= k;
};

/** Soft noise 0..1 that repeats after w x h pixels; `cell` = how wide a patch is (must divide both). */
export function softNoise(x: number, y: number, w: number, h: number, cell: number, seed: number): number {
  const [nx, ny] = [w / cell, h / cell];
  const [i, j] = [Math.floor(x / cell), Math.floor(y / cell)];
  const s = (t: number): number => t * t * (3 - 2 * t);
  const [u, v] = [s(x / cell - i), s(y / cell - j)];
  const at = (a: number, b: number): number => tileHash(mod(a, nx), mod(b, ny), seed);
  const top = at(i, j) + (at(i + 1, j) - at(i, j)) * u;
  return top + (at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * u - top) * v;
}

/** Long wandering grain lines on one board that lies along x: (x, y) = its top-left inside the seams. */
export function grain(f: Field | null, x: number, y: number, w: number, h: number, seed: number, put2: (x: number, y: number, k: number) => void = (a, b, k) => { if (f) mul(f, a, b, k); }): void {
  const knot = w > 26 && h > 7 && tileHash(seed, 1) < 0.34 ? Math.round(w * (0.25 + tileHash(seed, 2) * 0.5)) : -99;
  const mid = h >> 1;
  for (let row = 1; row < h - 1; row += 2) {
    let at = Math.floor(tileHash(seed, row, 3) * 9);
    for (let n = 0; at < w - 3; n++) {
      const len = Math.min(w - 2 - at, 7 + Math.floor(tileHash(seed, row * 31 + n, 4) * 22));
      const lit = tileHash(seed, row * 17 + n, 5) > 0.72;
      const bend = 3 + Math.floor(tileHash(seed, row * 13 + n, 6) * len);
      const dir = row < mid ? 1 : -1;
      for (let i = 0; i < len; i++) {
        const near = Math.abs(at + i - knot) < 5 ? (row < mid ? -1 : 1) : 0; // the grain runs round a knot
        const yy = row + near + (i > bend ? dir : 0);
        if (yy > 0 && yy < h - 1) put2(x + at + i, y + yy, lit ? 1.07 : 0.87);
      }
      at += len + 5 + Math.floor(tileHash(seed, row * 7 + n, 8) * 12);
    }
  }
  if (knot > 0)
    for (let dy = -1; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) {
      if (Math.abs(dx) + Math.abs(dy) * 1.5 > 2.6) continue;
      put2(x + knot + dx, y + mid + dy, dx === 0 && dy === 0 ? 0.62 : 0.8);
    }
}

export interface PlankOpts {
  /** The height of a board in pixels (must divide h). */
  board: number;
  /** The shortest board. */
  min?: number;
  /** How many tones the boards have. */
  tones?: readonly number[];
  seam?: number;
  nails?: boolean;
  seed?: number;
  /** 1 or 2 pixels between the boards. */
  gap?: number;
}
/** OLD PLANKS along x: every board its own tone, wandering grain, a knot here and there, a lit upper edge, nails at the ends. */
export function planksField(w: number, h: number, o: PlankOpts): Field {
  const f = field(w, h);
  const tones = o.tones ?? [0.9, 1, 1.07, 0.95, 1.03];
  const [seam, gap, seed] = [o.seam ?? 0.52, o.gap ?? 1, o.seed ?? 1];
  const min = o.min ?? 48;
  let last = -1;
  for (let r = 0; r * o.board < h; r++) {
    const y = r * o.board;
    const cuts: number[] = [];
    const n = Math.max(1, Math.floor(w / (min * 1.45)));
    const off = Math.floor(tileHash(r, seed, 11) * w * 0.4 + (r % 2) * (w / n) * 0.5);
    for (let i = 0; i < n; i++) cuts.push(off + Math.round((i * w) / n + (n > 1 ? (tileHash(r * 9 + i, seed, 12) - 0.5) * (w / n - min) : 0)));
    for (let i = 0; i < n; i++) {
      const x0 = cuts[i]!;
      const bw = (i + 1 < n ? cuts[i + 1]! : cuts[0]! + w) - x0;
      let k = Math.floor(tileHash(r * 9 + i, seed, 13) * tones.length);
      if (k === last) k = (k + 1) % tones.length;
      last = k;
      for (let dy = 0; dy < o.board; dy++) for (let dx = 0; dx < bw; dx++) put(f, x0 + dx, y + dy, dy >= o.board - gap || dx < gap ? seam : tones[k]!, dy >= o.board - gap || dx < gap ? GAP : BODY);
      grain(f, x0 + gap, y, bw - gap, o.board - gap, r * 131 + i * 17 + seed);
      for (let dx = gap; dx < bw; dx++) mul(f, x0 + dx, y, 1.12);
      for (let dx = gap; dx < bw; dx++) mul(f, x0 + dx, y + o.board - gap - 1, 0.88);
      if (o.nails && o.board >= 10) for (const nx of [gap + 2, bw - 3]) for (const ny of [3, o.board - gap - 4]) put(f, x0 + nx, y + ny, 0.5, BODY);
    }
  }
  return f;
}

/** HERRINGBONE on the diagonal: boards 1 : 4, about 11 pixels wide on 256. n must be a multiple of 64. */
export function herringboneField(n: number, tones: readonly number[] = [0.9, 1, 1.07, 0.95]): Field {
  const f = field(n, n);
  const W = 16; // along the diagonal, so 11.3 px wide
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const [u, v] = [(x + y) / W, (x - y) / W + n];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const k = mod(i - j, 8);
    // k < 4: a board along u that starts at i - k; else one along v that starts at j - (7 - k).
    const along = k < 4;
    const [a, b] = along ? [i - k, j] : [i, j - (7 - k)];
    const long = along ? u - a : v - b;
    const short = along ? v - j : u - i;
    const id = Math.floor(mod(((a + b - n) / 2) * W, n)) * 911 + Math.floor(mod(((a - b + n) / 2) * W, n)) + (along ? 0 : 7);
    const [l, s] = [long * W * 0.7071, short * W * 0.7071];
    if (s < 1 || l < 1) {
      put(f, x, y, 0.55, GAP);
      continue;
    }
    let t = pick(tileHash(id, 3), tones) * (along ? 1.03 : 0.97);
    const g = Math.floor(s);
    if (g === 1) t *= 1.1;
    else if (g >= 10) t *= 0.9;
    else if (g % 3 === 0 && tileHash(id, g, Math.floor((l + tileHash(id, g) * 9) / 11)) > 0.4) t *= 0.9;
    put(f, x, y, t);
  }
  return f;
}

/** One worn stone (body x0..x0+w-1, y0..y0+h-1) with cut corners, a lit top-left lip, a shaded lower right and one or two flat chisel planes. */
function slab(f: Field, x0: number, y0: number, w: number, h: number, tone: number, seed: number, o: { round?: number; facet?: number; ruled?: boolean } = {}): void {
  const round = o.round ?? 2;
  const facet = o.facet ?? 0.07;
  // The edge wavers one pixel in and out, over runs of 5 to 6 px: hand-cut, not ruled.
  const wob = (k: number, side: number): number => (!o.ruled && w > 11 && h > 9 && tileHash(seed, Math.floor(k / 6), side) > 0.62 ? 1 : 0);
  const slope = (tileHash(seed, 41) - 0.5) * 1.4;
  const cut = (tileHash(seed, 42) - 0.35) * h * 0.8 + h * 0.3;
  const inside = (x: number, y: number): boolean => {
    if (x < wob(y, 1) || y < wob(x, 2) || x > w - 1 - wob(y, 3) || y > h - 1 - wob(x, 4)) return false;
    return Math.min(x, w - 1 - x) + Math.min(y, h - 1 - y) >= round;
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!inside(x, y)) continue;
    let t = tone;
    const line = y - cut - (x - w / 2) * slope - (tileHash(seed, x >> 2, 43) - 0.5) * 2;
    if (line > 0) t *= 1 - facet;
    else if (line > -1.2 && w > 9) t *= 1 + facet;
    if (!inside(x - 1, y) || !inside(x, y - 1)) t = tone * 1.15;
    else if (!inside(x + 1, y) || !inside(x, y + 1)) t = tone * 0.8;
    put(f, x0 + x, y0 + y, t);
  }
}

/** FLAGSTONES: rows of uneven height, now and then two low stones in the place of one. `row` = the usual height, `wide` = the usual width. */
export function flagsField(w: number, h: number, row: number, wide: number, seed = 1, tones: readonly number[] = [0.9, 1, 1.06, 0.95], gapV = 0.55, facet = 0.06): Field {
  const f = field(w, h, gapV, GAP);
  const rows = Math.max(1, Math.round(h / row));
  const ys = Array.from({ length: rows + 1 }, (_, r) => (r === 0 ? 0 : r === rows ? h : Math.round((r * h) / rows + (tileHash(r, seed, 21) - 0.5) * row * 0.32)));
  const n = Math.max(1, Math.round(w / wide));
  for (let r = 0; r < rows; r++) {
    const off = Math.round((r % 2) * (w / n) * 0.5 + tileHash(r, seed, 22) * wide * 0.3);
    const xs = Array.from({ length: n }, (_, i) => off + Math.round((i * w) / n + (n > 1 ? (tileHash(r * 7 + i, seed, 23) - 0.5) * wide * 0.5 : 0)));
    for (let i = 0; i < n; i++) {
      const x0 = xs[i]!;
      const sw = (i + 1 < n ? xs[i + 1]! : xs[0]! + w) - x0;
      const sh = ys[r + 1]! - ys[r]!;
      const id = seed * 977 + r * 31 + i * 7;
      if (sh > 17 && sw < wide * 1.05 && tileHash(id, 24) < 0.3) {
        const a = Math.round(sh * (0.4 + tileHash(id, 25) * 0.2));
        slab(f, x0, ys[r]!, sw - 1, a - 1, pick(tileHash(id, 26), tones), id, { facet });
        slab(f, x0, ys[r]! + a, sw - 1, sh - a - 1, pick(tileHash(id, 27), tones), id + 3, { facet });
      } else slab(f, x0, ys[r]!, sw - 1, sh - 1, pick(tileHash(id, 26), tones), id, { facet });
    }
  }
  return f;
}

/** Even courses: brick, dressed blocks. `bw` x `bh` with the joint; `jitter` = how far a head joint may shift. */
export function coursesField(w: number, h: number, bw: number, bh: number, o: { seed?: number; jitter?: number; tones?: readonly number[]; gapV?: number; round?: number; facet?: number } = {}): Field {
  const f = field(w, h, o.gapV ?? 0.58, GAP);
  const seed = o.seed ?? 1;
  const tones = o.tones ?? [0.9, 1, 1.06, 0.95];
  const n = Math.max(1, Math.round(w / bw));
  let last = -1;
  for (let r = 0; r < Math.round(h / bh); r++)
    for (let i = 0; i < n; i++) {
      const cut = (k: number): number => Math.round((k * w) / n + (r % 2 ? w / n / 2 : 0) + (tileHash(r, mod(k, n), seed + 31) - 0.5) * (o.jitter ?? 0));
      const [x0, x1] = [cut(i), cut(i + 1)];
      let k = Math.floor(tileHash(r * 13 + i, seed, 32) * tones.length);
      if (k === last) k = (k + 1) % tones.length;
      last = k;
      slab(f, x0, r * bh, x1 - x0 - 1, bh - 1, tones[k]!, seed * 71 + r * 19 + i, { round: o.round ?? 1, facet: o.facet ?? 0, ruled: (o.facet ?? 0) === 0 });
    }
  return f;
}

/** COBBLES: rounded river stones of mixed size on a loose grid (nx x ny over the tile, ny even), a dark joint, a lit crown and a shaded foot. */
export function cobbleField(w: number, h: number, nx: number, ny: number, seed = 1, tones: readonly number[] = [0.9, 1, 1.07, 0.95, 1.02], gapV = 0.55, fillK = 0.47): Field {
  const f = field(w, h, gapV, GAP);
  const [cw, ch] = [w / nx, h / ny];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const id = seed * 613 + j * 37 + i;
    const cx = (i + 0.5 + (j % 2 ? 0.25 : -0.25) + (tileHash(id, 1) - 0.5) * 0.14) * cw;
    const cy = (j + 0.5 + (tileHash(id, 2) - 0.5) * 0.14) * ch;
    const rx = cw * (fillK + (tileHash(id, 3) - 0.5) * 0.07);
    const ry = ch * (fillK + 0.02 + (tileHash(id, 4) - 0.5) * 0.07);
    const tone = pick(tileHash(id, 5), tones);
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const [dx, dy] = [(x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry];
      const d = Math.abs(dx) ** 2.5 + Math.abs(dy) ** 2.5; // a pebble, a bit squarer than an egg
      if (d > 1) continue;
      const lean = dx + dy;
      put(f, x, y, tone * (d > 0.62 ? (lean < -0.35 ? 1.12 : lean > 0.35 ? 0.8 : 0.94) : d < 0.3 && lean < -0.1 ? 1.07 : 1));
    }
  }
  return f;
}

/** SQUARE TILES (fired clay, stone): `size` with the joint, soft corners, a lit upper edge, a shaded lower one, each tile its own tone. */
export function tilesField(w: number, h: number, size: number, seed = 1, tones: readonly number[] = [0.93, 1, 1.05, 0.97], gapV = 0.62): Field {
  const f = field(w, h, gapV, GAP);
  for (let j = 0; j * size < h; j++) for (let i = 0; i * size < w; i++) {
    const id = seed * 401 + j * 53 + i;
    slab(f, i * size, j * size, size - 1, size - 1, pick(tileHash(id, 1), tones), id, { round: 1, facet: 0.03, ruled: true });
  }
  return f;
}

/** LIMEWASH: big soft trowel patches in three close tones. */
export function plasterField(w: number, h: number, seed = 1, depth = 0.05): Field {
  const f = field(w, h);
  const cell = Math.min(w, h) / 4;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n = softNoise(x, y, w, h, cell, seed) * 0.72 + softNoise(x, y, w, h, cell / 4, seed + 5) * 0.28;
    f.v[y * w + x] = n > 0.6 ? 1 + depth * 0.6 : n < 0.33 ? 1 - depth : 1;
  }
  return f;
}

/** UPRIGHT BOARDS: `board` wide, a groove with a lit edge, long worn streaks. */
export function panelsField(w: number, h: number, board: number, seed = 1, tones: readonly number[] = [0.95, 1.03, 1, 0.98]): Field {
  const f = field(w, h);
  for (let b = 0; b * board < w; b++) {
    const t = tones[b % tones.length]!;
    for (let y = 0; y < h; y++) for (let x = 0; x < board; x++) put(f, b * board + x, y, x === 0 ? 0.55 : x === 1 ? t * 1.13 : x === board - 1 ? t * 0.88 : t, x === 0 ? GAP : BODY);
    for (let n = 0; n < Math.ceil(board / 4); n++) {
      const x = 3 + Math.floor(tileHash(b, n, seed + 51) * Math.max(1, board - 5));
      const y0 = Math.floor(tileHash(b, n, seed + 52) * h);
      const len = Math.floor(h * (0.25 + tileHash(b, n, seed + 53) * 0.4));
      for (let k = 0; k < len; k++) mul(f, b * board + x + (k > len * 0.6 ? 1 : 0), y0 + k, tileHash(b, n, seed + 54) > 0.65 ? 1.07 : 0.88);
    }
  }
  return f;
}

/** GRASS: one calm green with broad soft patches and a few fans of blades (ACCENT = the blades). `fans` = how many. */
export function grassField(w: number, h: number, fans: number, seed = 1): Field {
  const f = field(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n = softNoise(x, y, w, h, Math.min(w, h) / 2, seed) * 0.7 + softNoise(x, y, w, h, Math.min(w, h) / 8, seed + 3) * 0.3;
    f.v[y * w + x] = n > 0.58 ? 1.05 : n < 0.38 ? 0.94 : 1;
  }
  const nx = Math.max(1, Math.round(Math.sqrt(fans)));
  for (let i = 0; i < fans; i++) {
    const x = Math.floor(((i % nx) + 0.2 + tileHash(i, seed, 61) * 0.6) * (w / nx));
    const y = Math.floor((Math.floor(i / nx) + 0.2 + tileHash(i, seed, 62) * 0.6) * (h / Math.ceil(fans / nx)));
    for (const [dx, dy, v] of tuftPixels(tileHash(i, seed, 63) > 0.5)) put(f, x + dx, y + dy, v, v > 1 ? ACCENT : BODY);
  }
  return f;
}

/** A fan of grass blades as pixels [dx, dy, value]: five blades bending outward from one foot, a dark foot under them. */
export function tuftPixels(big: boolean): readonly (readonly [number, number, number])[] {
  return big ? BIG_TUFT : SMALL_TUFT;
}
const SMALL_TUFT = [
  [-2, 1, 0.8], [-1, 1, 0.8], [0, 1, 0.8], [1, 1, 0.8], [2, 1, 0.8],
  [-1, 0, 1.12], [0, 0, 1.12], [1, 0, 1.12], [0, -1, 1.2], [0, -2, 1.25], [-2, -1, 1.15], [-3, -2, 1.2], [2, -1, 1.15], [3, -2, 1.2],
] as const;
const BIG_TUFT = [
  [-3, 1, 0.8], [-2, 1, 0.8], [-1, 1, 0.8], [0, 1, 0.8], [1, 1, 0.8], [2, 1, 0.8], [3, 1, 0.8],
  [-1, 0, 1.12], [0, 0, 1.12], [1, 0, 1.12], [0, -1, 1.15], [0, -2, 1.2], [0, -3, 1.25],
  [-2, -1, 1.12], [-2, -2, 1.15], [-3, -3, 1.2], [2, -1, 1.12], [2, -2, 1.15], [3, -3, 1.2],
  [-3, 0, 1.12], [-4, -1, 1.15], [-5, -1, 1.2], [3, 0, 1.12], [4, -1, 1.15], [5, -1, 1.2],
] as const;

/** SAND: two broad tones and a few wind ripples (a lit crest with a soft lee under it); `pebbles` stones lie on it (ACCENT). */
export function sandField(w: number, h: number, seed = 1, pebbles = 0): Field {
  const f = field(w, h);
  ripples(f, seed, Math.round(h / 10), 0.93, 1.06);
  for (let i = 0; i < pebbles; i++) {
    const [x, y] = [Math.floor(tileHash(i, seed, 71) * w), Math.floor(((i + tileHash(i, seed, 72) * 0.7) / pebbles) * h)];
    const [rx, ry] = tileHash(i, seed, 73) > 0.5 ? [3, 2] : [2, 1];
    for (let dy = -ry; dy <= ry + 1; dy++) for (let dx = -rx; dx <= rx; dx++) {
      const d = (dx / (rx + 0.4)) ** 2 + (dy / (ry + 0.4)) ** 2;
      if (d <= 1) put(f, x + dx, y + dy, dx + dy < -1 ? 1.12 : dx + dy > 1 ? 0.84 : 1, ACCENT);
      else if (dy > 0 && (dx / (rx + 0.4)) ** 2 + ((dy - 1) / (ry + 0.4)) ** 2 <= 1) put(f, x + dx, y + dy, 0.8);
    }
  }
  return f;
}

/** Long low wind ridges: a wavy line each, `lee` under it fading out, `lit` on its crest. Ends taper, so no ridge crosses the whole tile. */
function ripples(f: Field, seed: number, n: number, lee: number, lit: number): void {
  for (let i = 0; i < n; i++) {
    const len = Math.round(f.w * (0.35 + tileHash(i, seed, 81) * 0.35));
    const x0 = Math.floor(tileHash(i, seed, 82) * f.w);
    const y0 = Math.round(((i + 0.5) * f.h) / n);
    const amp = 1.5 + tileHash(i, seed, 83) * 2;
    for (let k = 0; k < len; k++) {
      const t = k / len;
      const y = y0 + Math.round(Math.sin(t * Math.PI * 1.6 + tileHash(i, seed, 84) * 6) * amp);
      const thick = Math.round(Math.sin(t * Math.PI) * 3);
      if (thick < 1) continue;
      mul(f, x0 + k, y, lit);
      for (let d = 1; d <= thick; d++) mul(f, x0 + k, y + d, lee);
    }
  }
}

/** Turns a field a quarter: boards along x become boards along y. */
export function turned(f: Field): Field {
  const o = field(f.h, f.w);
  for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
    o.v[x * f.h + y] = f.v[y * f.w + x]!;
    o.part[x * f.h + y] = f.part[y * f.w + x]!;
  }
  return o;
}

/** The colours of a painted field as #rrggbb: the body, what the shade leans to, what the light leans to, the joint, the accent. */
export interface FieldTone {
  body: string;
  shade: string;
  lit: string;
  gap: string;
  accent?: string;
  /** Some stones lean this much (0..1) to a second colour. */
  body2?: string;
}
const rgbOf = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

/** The colour of a value over a body: shade leans to the shade colour and light to the light one, so stone and wood keep their hue. */
export function toneAt(body: readonly number[], v: number, shade: readonly number[], lit: readonly number[], out: number[]): number[] {
  const k = v < 1 ? Math.min(1, (1 - v) * 1.55) : Math.min(1, (v - 1) * 1.5);
  const to = v < 1 ? shade : lit;
  for (let c = 0; c < 3; c++) out[c] = Math.round(body[c]! + (to[c]! - body[c]!) * k);
  return out;
}

/** Paints a field on a canvas at (x0, y0) as whole pixels. */
export function paintField(g: CanvasRenderingContext2D, f: Field, t: FieldTone, x0 = 0, y0 = 0): void {
  const im = g.createImageData(f.w, f.h) as ImageData | undefined;
  if (!im?.data) return; // the stub canvas of the Node tests has no pixels
  const [body, shade, lit, gap] = [rgbOf(t.body), rgbOf(t.shade), rgbOf(t.lit), rgbOf(t.gap)];
  const accent = t.accent ? rgbOf(t.accent) : body;
  const c = [0, 0, 0];
  for (let i = 0; i < f.v.length; i++) {
    const p = f.part[i];
    if (p === GAP) [c[0], c[1], c[2]] = gap;
    else toneAt(p === ACCENT ? accent : body, f.v[i]!, shade, lit, c);
    im.data[i * 4] = c[0]!;
    im.data[i * 4 + 1] = c[1]!;
    im.data[i * 4 + 2] = c[2]!;
    im.data[i * 4 + 3] = 255;
  }
  g.putImageData(im, x0, y0);
}

/** A texture array read as crisp pixels: flat inside a texel, one screen pixel soft on its edge, and the usual mip levels far away. Close by a
 * plain linear read is blurry and a nearest read crawls while the camera moves; this does neither. `n` = texels a side. */
export const CRISP_GLSL = `
vec4 crispTile(sampler2DArray t, vec2 uv, float layer, float n) {
  vec2 p = uv * n;
  vec2 s = floor(p + 0.5);
  vec2 w = clamp(fwidth(p), 0.001, 1.0);
  return textureGrad(t, vec3((s + clamp((p - s) / w, -0.5, 0.5)) / n, layer), dFdx(uv) * 0.75, dFdy(uv) * 0.75);
}
/** Stone is grey and old wood is brown: takes some of a vertex colour's own tint away, so the warmth comes from the light. */
vec3 trueTone(vec3 c, float k) { return mix(c, vec3(dot(c, vec3(0.3, 0.55, 0.15))), k); }
`;

/** The same on a #rrggbb colour. */
export function trueHex(h: string, k: number): string {
  const c = rgbOf(h);
  const g = c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15;
  return `#${c.map((v) => Math.round(v + (g - v) * k).toString(16).padStart(2, '0')).join('')}`;
}
