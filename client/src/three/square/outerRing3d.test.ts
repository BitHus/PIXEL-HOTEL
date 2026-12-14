// CS-1 OUTER RING C3: the ring's layout and its build (headless: geometry only). Budget per build, the bins, the beach and dock where the
// mock has them, nothing under the ground, no shadow casters, the same ring on every build, Midwinter builds too.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildOuterRing } from './outerRing3d.ts';
import { BEACH_X0, BEACH_X1, DOCK, duneZ, openGround, ringBin, ringDetailBin, shoreLine, shoreZ, tideZ } from './ringPlan.ts';

const W = 48;
const H = 36;

function trisOf(o: THREE.Object3D): number {
  const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
  if (!g) return 0;
  return (g.index ? g.index.count : g.getAttribute('position').count) / 3;
}

describe('outer ring layout (ringPlan.ts)', () => {
  it('the shore runs west to east, the beach lies between the dune and the water, the tide line on the sand', () => {
    const s = shoreLine();
    for (let i = 1; i < s.length; i++) expect(s[i]![0]).toBeGreaterThan(s[i - 1]![0]);
    for (let x = BEACH_X0; x <= BEACH_X1; x += 2) {
      expect(duneZ(x)).toBeLessThan(shoreZ(x) - 3);
      expect(tideZ(x)).toBeGreaterThan(duneZ(x));
      expect(tideZ(x)).toBeLessThan(shoreZ(x));
    }
    // The dock starts on the sand under the south gate and runs out over the water.
    expect(DOCK.z0).toBeLessThan(shoreZ(DOCK.x));
    expect(DOCK.z1).toBeGreaterThan(shoreZ(DOCK.x) + 8);
  });

  it('no tree or rock may stand in the town, at the wall foot or on the beach', () => {
    expect(openGround(24, 18, W, H)).toBe(false);
    expect(openGround(-3, 18, W, H)).toBe(false);
    expect(openGround(24, 52, W, H)).toBe(false);
    expect(openGround(-30, 0, W, H)).toBe(true);
  });

  it('bins: the north is cut in depth bands, detail bins are their own', () => {
    expect(ringBin(24, -60)).not.toBe(ringBin(24, -30));
    expect(ringBin(24, -30)).not.toBe(ringBin(24, -10));
    expect(ringBin(-30, 20)).not.toBe(ringBin(80, 20));
    expect(ringDetailBin(10, 50).startsWith('d')).toBe(true);
  });
});

describe('outer ring build (outerRing3d.ts)', () => {
  it('summer and Midwinter: within the triangle budget, no shadow casters, nothing under the ground, the same on every build', () => {
    const stats: Record<string, unknown> = {};
    for (const snow of [false, true]) {
      const a = buildOuterRing(W, H, snow);
      const b = buildOuterRing(W, H, snow);
      expect(b.tris).toBe(a.tris);
      let sum = 0;
      const per: Record<string, number> = {};
      const all = new THREE.Box3();
      for (const m of a.meshes) {
        expect(m.name.startsWith('town-ring-')).toBe(true);
        expect((m as THREE.Mesh).castShadow).toBe(false);
        const n = trisOf(m);
        per[m.name.slice(10)] = n;
        sum += n;
        all.expandByObject(m);
      }
      expect(all.min.y).toBeGreaterThan(-1.2);
      // The land reaches past the widest view of the square on every side.
      expect(all.min.x).toBeLessThan(-100);
      expect(all.max.x).toBeGreaterThan(W + 100);
      expect(all.max.z).toBeGreaterThan(H + 90);
      expect(a.meshes.some((m) => m.name.startsWith('town-ring-d'))).toBe(true);
      // Whole ring (every bin at once: only a far-zoomed desktop window sees most of it).
      expect(sum).toBeLessThan(RING_TRIS_CAP);
      stats[snow ? 'midwinter' : 'summer'] = { tris: Math.round(sum), meshes: a.meshes.length, per };
    }
    console.info('outer ring', JSON.stringify(stats));
  });
});

/** The whole ring's triangles (all bins). */
const RING_TRIS_CAP = 60_000;
