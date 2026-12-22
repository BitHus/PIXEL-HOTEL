// CS-1 TOWN WALL (townWall3d.ts): the wall is LOOK ONLY. Guards: nothing of it reaches into the town's walkable rectangle (below head
// height not at all; the wall walk's lip and tower caps above it by at most the old coping's 0.1), the textured bodies stay a small mesh
// (they are drawn in every camera window).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildTownWall, LOW, type WallPlan } from './townWall3d.ts';

const ctx = new Proxy({}, { get: () => () => {}, set: () => true });
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };

const W = 48;
const H = 36;
const plan = (snow: boolean): WallPlan => ({
  w: W, h: H, northH: 3, northGaps: [[20, 28]], sideExits: [{ dir: 'left', row: 22 }, { dir: 'right', row: 15 }], archL: 23, archR: 25, canalOut: [6, 8], snow,
});

/** How far a box reaches into the town rectangle (0 = it stays outside). */
function intrusion(b: THREE.Box3): number {
  const into = Math.min(b.max.x - 0, W - b.min.x, b.max.z - 0, H - b.min.z);
  return Math.max(0, into);
}

describe('town wall', () => {
  for (const snow of [false, true]) {
    it(`stays outside the walkable town ${snow ? '(midwinter)' : ''}`, () => {
      const t = new THREE.Group();
      const mesh = buildTownWall(t, plan(snow));
      t.add(mesh);
      t.updateMatrixWorld(true);
      const pos = mesh.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
        const into = Math.min(x, W - x, z, H - z);
        expect(into, `wall vertex ${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)}`).toBeLessThanOrEqual(y < 1.5 ? 0.001 : 0.1);
      }
      const b = new THREE.Box3();
      for (const o of t.children) {
        if (o === mesh) continue;
        b.setFromObject(o);
        expect(intrusion(b), `piece at ${b.min.x.toFixed(2)},${b.min.y.toFixed(2)},${b.min.z.toFixed(2)}`).toBeLessThanOrEqual(b.min.y < 1.5 ? 0.001 : 0.1);
      }
      // The textured bodies: one small mesh (every camera window draws all of it).
      const tris = (mesh.geometry.getAttribute('position').count) / 3;
      expect(tris).toBeLessThan(700);
    });
  }

  it('is low on the three village sides: you look over it', () => {
    const t = new THREE.Group();
    const mesh = buildTownWall(t, plan(false));
    const pos = mesh.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) if (pos.getZ(i) > 1) expect(pos.getY(i)).toBeLessThan(1.6);
    expect(LOW.h + LOW.walkH).toBeLessThan(1);
  });
});
