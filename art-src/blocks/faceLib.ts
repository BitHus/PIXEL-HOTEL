// BLOCK FACES (24 Dec): the sculpting table. A face is a height field with a colour per point, on a tile that WRAPS on all four sides, so a
// wall of one block has no seam. Patterns (facePatterns.ts) lay stones, boards, leaves and ropes on it; finish() lights it once, softly from
// above, with worn light edges and dark joints, like the owner's sheets Bladen/blocks-basic.png and blocks-rare.png. Pure numbers, no canvas.
export type RGB = readonly [number, number, number];

/** Points across one face while sculpting (twice the baked size: the bake halves it, which smooths every edge). */
export const N = 224;

export const clamp = (v: number, a = 0, b = 1): number => (v < a ? a : v > b ? b : v);
export const sm = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const mixN = (a: number, b: number, t: number): number => a + (b - a) * t;
export const mix = (a: RGB, b: RGB, t: number): RGB => [mixN(a[0], b[0], t), mixN(a[1], b[1], t), mixN(a[2], b[2], t)];
export const mul = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k];
export const rgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as unknown as RGB;
/** Lighter (k > 0; neutral: the warmth is the game's light, never the paint) or deeper and richer (k < 0), never grey. */
export function tone(c: RGB, k: number): RGB {
  if (k >= 0) return mix(c, [1, 0.995, 0.985], k);
  const m = 1 + k;
  const l = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
  return [0, 1, 2].map((i) => clamp((l + (c[i]! - l) * (1 - k * 0.35)) * m)) as unknown as RGB;
}
export const wrap1 = (v: number): number => v - Math.floor(v);
/** The shortest way round the tile, -0.5..0.5. */
export const near = (v: number): number => v - Math.round(v);

export function rng(seed: number): () => number {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

const hash = (x: number, y: number, s: number): number => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Smooth noise 0..1 that wraps: fx, fy whole waves across the tile. */
export function noise(u: number, v: number, fx: number, fy = fx, seed = 1): number {
  const x = wrap1(u) * fx, y = wrap1(v) * fy;
  const xi = Math.floor(x), yi = Math.floor(y);
  const s = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);
  const a = s(x - xi), b = s(y - yi);
  const at = (i: number, j: number): number => hash((xi + i) % fx, (yi + j) % fy, seed);
  return mixN(mixN(at(0, 0), at(1, 0), a), mixN(at(0, 1), at(1, 1), a), b);
}
export const fbm = (u: number, v: number, fx: number, fy = fx, seed = 1): number =>
  noise(u, v, fx, fy, seed) * 0.55 + noise(u, v, fx * 2, fy * 2, seed + 7) * 0.3 + noise(u, v, fx * 4, fy * 4, seed + 13) * 0.15;

export interface Cell { d: number; id: number; dx: number; dy: number }
/** Stones round wrapped points: d = the way to the stone's edge (rounded corners by `round`), dx, dy = from the stone's heart. */
export function cell(u: number, v: number, pts: readonly RGB[] | readonly (readonly [number, number])[], round = 40, sx = 1, sy = 1): Cell {
  let best = Infinity, id = 0, bx = 0, by = 0;
  const all: [number, number, number][] = [];
  pts.forEach((p, i) => {
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
      const dx = (u - p[0] - ox) * sx, dy = (v - p[1] - oy) * sy;
      const d = dx * dx + dy * dy;
      all.push([dx, dy, d]);
      if (d < best) { best = d; id = i; bx = dx; by = dy; }
    }
  });
  let sum = 0;
  for (const [dx, dy, d] of all) {
    if (dx === bx && dy === by) continue;
    const ex = bx - dx, ey = by - dy; // from the heart of this stone to the next one
    const l = Math.hypot(ex, ey);
    if (d > best + 1.2) continue;
    sum += Math.exp(-round * ((d - best) / (2 * l)));
  }
  return { d: -Math.log(sum || 1e-9) / round, id, dx: bx / sx, dy: by / sy };
}

/** Distance to a line piece on the tile (not wrapped), and how far along (0..1). */
export function seg(x: number, y: number, ax: number, ay: number, bx: number, by: number): { d: number; t: number } {
  const t = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1e-9));
  return { d: Math.hypot(x - ax - (bx - ax) * t, y - ay - (by - ay) * t), t };
}
/** Inside distance of a rounded box round 0 (positive inside). */
export const boxD = (x: number, y: number, hw: number, hh: number, r: number): number => {
  const qx = Math.abs(x) - hw + r, qy = Math.abs(y) - hh + r;
  return r - Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - Math.min(Math.max(qx, qy), 0);
};

export class Face {
  readonly h = new Float32Array(N * N);
  readonly c = new Float32Array(N * N * 3);
  /** How strongly a point gives light (0..1). */
  readonly e = new Float32Array(N * N);
  /** Glossy points get a sharper, whiter glint. */
  readonly gloss = new Float32Array(N * N);
  constructor(readonly top: boolean) {}

  /** Every point: u, v in 0..1 (v down). Return the height, the colour and, when it shines, its light. */
  each(fn: (u: number, v: number, i: number) => { h?: number; c?: RGB; e?: number; g?: number } | null): this {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const r = fn((x + 0.5) / N, (y + 0.5) / N, i);
      if (!r) continue;
      if (r.h !== undefined) this.h[i] = r.h;
      if (r.c) this.setC(i, r.c);
      if (r.e !== undefined) this.e[i] = r.e;
      if (r.g !== undefined) this.gloss[i] = r.g;
    }
    return this;
  }
  col(i: number): RGB { return [this.c[i * 3]!, this.c[i * 3 + 1]!, this.c[i * 3 + 2]!]; }
  setC(i: number, c: RGB): void { this.c[i * 3] = c[0]; this.c[i * 3 + 1] = c[1]; this.c[i * 3 + 2] = c[2]; }

  /**
   * Lays one loose piece (a leaf, a straw, a pebble, a rope turn) at (cx, cy), wrapped: hw, hl = half its width and length, `ang` = its turn
   * (0 = its length runs down). shape(a, b) with a, b in -1..1 gives the height above `base`, or null outside the piece. It covers what lies lower.
   */
  lay(cx: number, cy: number, hw: number, hl: number, ang: number, base: number, shape: (a: number, b: number) => number | null, col: (a: number, b: number) => RGB, opt: { e?: number; g?: number; clipY?: boolean; force?: boolean } = {}): this {
    const co = Math.cos(ang), si = Math.sin(ang);
    const R = Math.hypot(hw, hl);
    for (let y = Math.floor((cy - R) * N); y <= (cy + R) * N; y++) {
      if (opt.clipY && (y < 0 || y >= N)) continue;
      for (let x = Math.floor((cx - R) * N); x <= (cx + R) * N; x++) {
        const px = (x + 0.5) / N - cx, py = (y + 0.5) / N - cy;
        const a = (px * co + py * si) / hw, b = (-px * si + py * co) / hl;
        if (Math.abs(a) > 1 || Math.abs(b) > 1) continue;
        const s = shape(a, b);
        if (s === null) continue;
        const i = (((y % N) + N) % N) * N + (((x % N) + N) % N);
        if (!opt.force && base + s <= this.h[i]!) continue;
        this.h[i] = base + s;
        this.setC(i, col(a, b));
        this.e[i] = opt.e ?? 0;
        this.gloss[i] = opt.g ?? 0;
      }
    }
    return this;
  }

  /** A soft copy of the heights (radius in points), wrapped. */
  blur(src: Float32Array, r: number): Float32Array {
    let a = src;
    for (let pass = 0; pass < 3; pass++) {
      const w = r * 2 + 1;
      const t = new Float32Array(N * N), o = new Float32Array(N * N);
      for (let y = 0; y < N; y++) {
        let s = 0;
        for (let k = -r; k <= r; k++) s += a[y * N + ((k + N) % N)]!;
        for (let x = 0; x < N; x++) { t[y * N + x] = s / w; s += a[y * N + ((x + r + 1) % N)]! - a[y * N + ((x - r + N) % N)]!; }
      }
      for (let x = 0; x < N; x++) {
        let s = 0;
        for (let k = -r; k <= r; k++) s += t[((k + N) % N) * N + x]!;
        for (let y = 0; y < N; y++) { o[y * N + x] = s / w; s += t[((y + r + 1) % N) * N + x]! - t[((y - r + N) % N) * N + x]!; }
      }
      a = o;
    }
    return a;
  }

  /** Lights the face. Returns N x N rgb (0..1). Heights are in tile units (0.05 = a deep joint). */
  finish(o: { relief?: number; edge?: number; ao?: number } = {}): Float32Array {
    const { relief = 1, edge = 1, ao = 1 } = o;
    const out = new Float32Array(N * N * 3);
    const h1 = this.blur(this.h, 2), h2 = this.blur(this.h, 9);
    const s1 = this.blur(this.h, 1);
    // light from above on a side; on a top face from the far left corner, softer
    const [lx, ly, lz] = this.top ? [-0.3, -0.42, 0.86] : [-0.16, -0.66, 0.73];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const gx = ((s1[y * N + ((x + 1) % N)]! - s1[y * N + ((x + N - 1) % N)]!) * N * relief) / 2;
      const gy = ((s1[((y + 1) % N) * N + x]! - s1[((y + N - 1) % N) * N + x]!) * N * relief) / 2;
      const l = Math.hypot(gx, gy, 1);
      const d = (-gx * lx - gy * ly + lz) / l;
      const curv = (this.h[i]! - h1[i]!) * 34 * edge;
      const cave = (this.h[i]! - h2[i]!) * 9 * ao;
      let s = 1 + (d - lz) * 0.62 + clamp(curv, -0.42, 0.24) + clamp(cave, -0.42, 0.1);
      s = clamp(s, 0.24, 1.62);
      let c = this.col(i);
      c = s < 1 ? tone(c, -(1 - s) * 0.92) : tone(c, Math.min(0.62, (s - 1) * 0.62));
      if (this.gloss[i]) {
        const hx = lx * 0.5, hy = ly * 0.5, hz = (lz + 1) * 0.5;
        const sp = Math.pow(clamp((-gx * hx - gy * hy + hz) / l / Math.hypot(hx, hy, hz)), 60) * this.gloss[i]!;
        c = mix(c, [1, 1, 1], clamp(sp * 0.6));
      }
      if (this.e[i]) c = mix(c, this.col(i), clamp(this.e[i]! * 1.2)); // light has no shade side
      out[i * 3] = clamp(c[0]); out[i * 3 + 1] = clamp(c[1]); out[i * 3 + 2] = clamp(c[2]);
    }
    return out;
  }
}
