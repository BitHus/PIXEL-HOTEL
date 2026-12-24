import { describe, expect, it } from 'vitest';
import { addWood, type TriMesh, WOOD_KINDS, WOOD_TRIS_MAX, WOOD_VARIANTS, woodMesh } from './woodlandKit.ts';

describe('woodland kit', () => {
  for (const kind of WOOD_KINDS)
    it(`${kind}: cheap, stands on the ground, every face looks outward or is seen from both sides`, () => {
      for (let v = 0; v < WOOD_VARIANTS; v++) {
        const m = woodMesh(kind, v);
        expect(m.pos.length / 9).toBeLessThanOrEqual(WOOD_TRIS_MAX);
        expect([m.nrm.length, m.col.length]).toEqual([m.pos.length, m.pos.length]);
        expect(m.pos.every(Number.isFinite) && m.nrm.every(Number.isFinite)).toBe(true);
        const ys = m.pos.filter((_, i) => i % 3 === 1);
        expect(Math.min(...ys)).toBeLessThanOrEqual(0.001);
        if (kind === 'grass' || kind === 'fern') continue;
        for (let i = 0; i < m.pos.length; i += 9) {
          const p = (k: number): number[] => m.pos.slice(i + k * 3, i + k * 3 + 3);
          const [a, b, c] = [p(0), p(1), p(2)];
          const e = b.map((n, k) => n - a[k]!);
          const f = c.map((n, k) => n - a[k]!);
          const n = [e[1]! * f[2]! - e[2]! * f[1]!, e[2]! * f[0]! - e[0]! * f[2]!, e[0]! * f[1]! - e[1]! * f[0]!];
          expect(n[0]! * m.nrm[i]! + n[1]! * m.nrm[i + 1]! + n[2]! * m.nrm[i + 2]!).toBeGreaterThan(-1e-6);
        }
      }
    });

  it('addWood moves, turns and scales it', () => {
    const out: TriMesh = { pos: [], nrm: [], col: [] };
    addWood(out, 'spruce', 0, 10, 5, 20, 1, 2);
    expect(out.pos.length).toBe(woodMesh('spruce').pos.length);
    expect(Math.max(...out.pos.filter((_, i) => i % 3 === 1))).toBeCloseTo(5 + 2 * Math.max(...woodMesh('spruce').pos.filter((_, i) => i % 3 === 1)), 5);
  });
});
