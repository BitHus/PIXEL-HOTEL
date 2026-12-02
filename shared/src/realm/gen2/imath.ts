// GEN 2 INTEGER MATHS (RESEARCH-ONE-WORLD-TECH: gen 2 must give bit-identical terrain on every engine and the server). Only integer
// arithmetic here and in every gen 2 terrain decision: Math.imul mixing, whole-number value noise in fixed point, squared distances,
// an integer square root. No float trigonometry, hypot, float roots or random. All values stay far below 2^53, so plain number maths is exact.

/** A 32-bit integer hash of (x, z, salt), unsigned. */
export function ihash(x: number, z: number, salt: number): number {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(z | 0, 0x165667b1) ^ Math.imul(salt | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** A seeded integer rng (mulberry32, integer output). */
export function irng(seed: number): { u32: () => number; int: (n: number) => number } {
  let a = seed >>> 0;
  const u32 = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
  return { u32, int: (n: number) => (n <= 1 ? 0 : u32() % n) };
}

/** Integer floor division (b > 0). */
export const idiv = (a: number, b: number): number => Math.floor(a / b);

/** Value noise in 0..1023 at integer (x, z) with an integer wavelength: hashed lattice corners, fixed-point smoothstep, bilinear. */
export function inoise(x: number, z: number, wl: number, salt: number): number {
  const x0 = idiv(x, wl);
  const z0 = idiv(z, wl);
  const tx = idiv((x - x0 * wl) * 1024, wl);
  const tz = idiv((z - z0 * wl) * 1024, wl);
  const s = (t: number): number => idiv(t * t * (3072 - 2 * t), 1048576);
  const sx = s(tx);
  const sz = s(tz);
  const c = (dx: number, dz: number): number => ihash(x0 + dx, z0 + dz, salt) & 1023;
  const top = c(0, 0) * 1024 + (c(1, 0) - c(0, 0)) * sx;
  const bot = c(0, 1) * 1024 + (c(1, 1) - c(0, 1)) * sx;
  return idiv(top * 1024 + (bot - top) * sz, 1048576);
}

/** The integer square root (floor). */
export function isqrt(n: number): number {
  if (n <= 0) return 0;
  let r = Math.floor(n ** 0.5); // a start guess only: the loops below make it exact on any engine
  while (r * r > n) r--;
  while ((r + 1) * (r + 1) <= n) r++;
  return r;
}

/** Squared distance between two cells. */
export const dist2 = (ax: number, az: number, bx: number, bz: number): number => (ax - bx) * (ax - bx) + (az - bz) * (az - bz);

/** A tiny binary min-heap of (priority, value) for the path search. */
export class IHeap {
  private p: number[] = [];
  private v: number[] = [];
  get size(): number {
    return this.p.length;
  }
  push(pri: number, val: number): void {
    const p = this.p;
    const v = this.v;
    let i = p.length;
    p.push(pri);
    v.push(val);
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (p[up]! <= pri) break;
      p[i] = p[up]!;
      v[i] = v[up]!;
      i = up;
    }
    p[i] = pri;
    v[i] = val;
  }
  pop(): number {
    const p = this.p;
    const v = this.v;
    const top = v[0]!;
    const lp = p.pop()!;
    const lv = v.pop()!;
    if (p.length > 0) {
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        if (l >= p.length) break;
        const r = l + 1;
        const c = r < p.length && p[r]! < p[l]! ? r : l;
        if (p[c]! >= lp) break;
        p[i] = p[c]!;
        v[i] = v[c]!;
        i = c;
      }
      p[i] = lp;
      v[i] = lv;
    }
    return top;
  }
}
