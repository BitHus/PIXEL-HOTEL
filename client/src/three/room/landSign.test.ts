// PHONE VIEW 20 DEC (tester 20 Dec #9): the garden arch (the kitchen's way out to your land) carries a sprout sign and two lit lanterns,
// inside the door's own width and close to the wall, so it reads as the way out without any HUD text.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DOOR_H, LAND_LANTERN_GLOW, landSign } from './doors3d.ts';

describe('landSign', () => {
  const w = 2;
  const H = DOOR_H - 0.45;
  const g = new THREE.Group();
  landSign(g, w, H);
  g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g);

  it('stays inside the doorway width, within 0.35 of the wall and under the arch crown', () => {
    expect(box.min.x).toBeGreaterThanOrEqual(-w / 2 - 1e-6);
    expect(box.max.x).toBeLessThanOrEqual(w / 2 + 1e-6);
    expect(box.min.z).toBeGreaterThanOrEqual(0);
    expect(box.max.z).toBeLessThanOrEqual(0.35 + 1e-6);
    expect(box.max.y).toBeLessThanOrEqual(H + (w / 2 - 0.12) + 1e-6);
  });

  it('lights the two lantern glasses with ONE material (one draw call); the light behind the sign stands in the arch', () => {
    const lit: THREE.Mesh[] = [];
    const glowing = new Set<THREE.Material>();
    g.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !(o.material instanceof THREE.MeshStandardMaterial) || o.material.emissive.getHex() === 0) return;
      glowing.add(o.material);
      if (o.material.emissiveIntensity === LAND_LANTERN_GLOW) lit.push(o);
    });
    expect(glowing.size).toBe(1);
    expect(lit).toHaveLength(2);
    const posts = lit.filter((m) => Math.abs(m.position.x) > 0.5);
    expect(posts).toHaveLength(2);
    expect(Math.sign(posts[0]!.position.x)).not.toBe(Math.sign(posts[1]!.position.x));
  });
});
