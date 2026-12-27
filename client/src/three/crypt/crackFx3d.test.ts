import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { DUNGEON_BLOCK, QUAKE_HIT_PX, QUAKE_LEN_PX } from '@pixel-hotel/shared';
import { CRACK_S, crackAt, CrackFx3d, crackGeo } from './crackFx3d.ts';

describe("the Lid Warden's crack", () => {
  it('lies inside the lane that hurts and runs to its end', () => {
    const g = crackGeo();
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    const half = QUAKE_HIT_PX / DUNGEON_BLOCK + 1e-6;
    expect(Math.max(-min.x, max.x)).toBeLessThanOrEqual(half);
    expect(min.z).toBeGreaterThanOrEqual(0);
    expect(max.z).toBeCloseTo(QUAKE_LEN_PX / DUNGEON_BLOCK);
  });

  it('tears open, stands, and is gone after about a second; reduced motion shows it whole at once', () => {
    expect(crackAt(0, false).open).toBeLessThan(0.5);
    expect(crackAt(0, true)).toEqual({ open: 1, alpha: 1 });
    expect(crackAt(0.5, false)).toEqual({ open: 1, alpha: 1 });
    expect(crackAt(0.9, false).alpha).toBeLessThan(0.5);
    expect(crackAt(CRACK_S, false).alpha).toBe(0);
    expect(CRACK_S).toBeGreaterThanOrEqual(1);
  });

  it('two at once, cut off at a wall, hidden afterwards', () => {
    const scene = new THREE.Scene();
    const fx = new CrackFx3d(scene);
    const shown = (): number => scene.children.filter((c) => c.visible).length;
    fx.play(1, 1, 1, 0, 2, 5);
    fx.play(4, 1, 0, 1, 9, 5.2);
    fx.update(5.5, false);
    expect(shown()).toBe(2);
    expect(scene.children.map((c) => ((c as THREE.Mesh).material as THREE.ShaderMaterial).uniforms.uEnd!.value)).toEqual([2, QUAKE_LEN_PX / DUNGEON_BLOCK]);
    fx.update(6.15, false);
    expect(shown()).toBe(1);
    fx.play(1, 1, 1, 0, 2, 7);
    fx.clear();
    expect(shown()).toBe(0);
  });
});
