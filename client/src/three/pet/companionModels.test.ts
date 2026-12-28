// L2c the carnival pets: every pet id has a model, small (a tiny companion), cheap, with its legendary sparks and moving parts.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CARNIVAL_PET_IDS, COMPANION_PET_IDS } from '@pixel-hotel/shared';
import { buildCompanion, COMPANION_MODELS, poseCompanion } from './companionModels.ts';

const CALLS_MAX = 40;
const TRIS_MAX = 6_000;

function stats(root: THREE.Object3D): { calls: number; tris: number } {
  let calls = 0;
  let tris = 0;
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    calls++;
    const g = m.geometry as THREE.BufferGeometry;
    tris += (g.index ? g.index.count : (g.getAttribute('position')?.count ?? 0)) / 3;
  });
  return { calls, tris };
}

describe('carnival pet models', () => {
  it('draws every pet that follows and nothing else', () => {
    expect([...COMPANION_MODELS].sort()).toEqual([...COMPANION_PET_IDS].sort());
    expect(buildCompanion('wood')).toBeNull();
  });
  for (const id of CARNIVAL_PET_IDS) {
    it(`${id}: small, cheap, with sparks, and poses without NaN`, () => {
      const p = buildCompanion(id)!;
      expect(p.sparks.children.length).toBe(4);
      const s = stats(p.root);
      expect(s.calls).toBeLessThanOrEqual(CALLS_MAX);
      expect(s.tris).toBeLessThanOrEqual(TRIS_MAX);
      poseCompanion(p, 1, 1.234, false);
      p.root.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(p.body); // the creature itself (the spark ring circles round it)
      const size = b.getSize(new THREE.Vector3());
      for (const v of [size.x, size.y, size.z]) expect(Number.isFinite(v)).toBe(true);
      // Small: about a block at most (the mouse's tail included); a flyer stays below the top of the avatar's head (about 1.7).
      expect(Math.max(size.x, size.z)).toBeLessThan(1.25);
      expect(b.max.y).toBeLessThan(1.7);
      poseCompanion(p, 0, 0, true); // reduced motion: still
      expect(p.sparks.rotation.y).toBe(0);
    });
  }
});
