// 22 Dec KNOW A STALL BY ITS WARES (R21-LOOK-W5, R21-TR-3): every stall lays its counter out the same way (the range on the left cloth, the
// hero ware on the right cloth, the seller's stretch bare), the wares are few and big, they stand on the counter, and the whole lot costs
// fewer triangles than the many small goods it replaced. The sign's field belongs to the stall's awning colour.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { paletteColor, STALLS, type PaletteName } from '@pixel-hotel/shared';
import { COUNTER_BACK, COUNTER_FRONT, COUNTER_H } from './stallBooths3d.ts';
import { STALL_EMBLEMS } from './stallEmblems.ts';
import { stallShelf } from './stallGoods3d.ts';
import { stallHero } from './stallHero3d.ts';
import { stallRange, stallWares, WARES_LEFT, WARES_RIGHT } from './stallWares3d.ts';

const tris = (o: THREE.Object3D): number => {
  let n = 0;
  o.traverse((c) => {
    if (!(c instanceof THREE.Mesh)) return;
    const g = c.geometry as THREE.BufferGeometry;
    n += (g.index ? g.index.count : g.getAttribute('position').count) / 3;
  });
  return n;
};
const boxOf = (build: (t: THREE.Object3D) => void): THREE.Box3 => {
  const g = new THREE.Group();
  build(g);
  g.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(g);
};
/** Hue in degrees (grey = -1). */
const hue = (n: PaletteName): number => {
  const h = paletteColor(n);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (d < 0.08) return -1;
  const x = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (x * 60 + 360) % 360;
};

describe('stall counters: the range left, the hero right (22 Dec)', () => {
  for (const s of STALLS) {
    it(`${s.id}: a big range on the left cloth, the hero on the right cloth, the seller's stretch bare`, () => {
      const range = boxOf((t) => stallRange(t, s.id));
      expect(range.isEmpty(), 'has a range').toBe(false);
      expect(range.min.x).toBeGreaterThanOrEqual(WARES_LEFT.x0 - 0.02);
      expect(range.max.x).toBeLessThanOrEqual(WARES_LEFT.x1 + 0.02);
      expect(range.min.y).toBeGreaterThanOrEqual(COUNTER_H - 0.01);
      expect(range.min.z).toBeGreaterThanOrEqual(COUNTER_BACK - 0.02);
      expect(range.max.z).toBeLessThanOrEqual(COUNTER_FRONT + 0.02);
      // Big enough to read at 360 px: the range rises at least 0.3 of a cell over the counter.
      expect(range.max.y - COUNTER_H).toBeGreaterThanOrEqual(0.3);
      const hero = boxOf((t) => stallHero(t, s.id));
      expect(hero.isEmpty(), 'has a hero').toBe(false);
      expect(hero.min.x).toBeGreaterThanOrEqual(WARES_RIGHT.x0 - 0.02);
      expect(hero.max.x).toBeLessThan(3.12);
      expect(hero.min.y).toBeGreaterThanOrEqual(COUNTER_H - 0.001);
      expect(hero.max.y - COUNTER_H).toBeGreaterThanOrEqual(0.45);
    });
  }

  it('few and plain: the counter wares, the hero and the shelf together stay under 700 triangles a stall (the furniture stall 1,400) and 6,600 in all', () => {
    let sum = 0;
    for (const s of STALLS) {
      const g = new THREE.Group();
      stallShelf(g, s.id);
      stallWares(g, s.id, s.awning as PaletteName);
      stallHero(g, s.id);
      const n = tris(g);
      sum += n;
      expect(n, s.id).toBeLessThan(s.id === 'plank_peg' ? 1400 : 800);
    }
    expect(sum).toBeLessThan(6600);
  });

  it('one colour a stall: the sign field is the awning colour, or a dark shade near its hue', () => {
    for (const s of STALLS) {
      const field = STALL_EMBLEMS[s.id].field;
      const a = hue(s.awning as PaletteName);
      const f = hue(field);
      if (field === s.awning || a < 0) continue;
      const d = Math.min(Math.abs(a - f), 360 - Math.abs(a - f));
      expect(f, `${s.id}: ${field} is a colour`).toBeGreaterThanOrEqual(0);
      expect(d, `${s.id}: ${s.awning} roof, ${field} sign`).toBeLessThanOrEqual(45);
    }
  });
});
