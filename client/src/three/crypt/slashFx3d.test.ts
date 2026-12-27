import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ACTION_CONE_DEG } from '@pixel-hotel/shared';
import { createSlashFx3d, SLASH_ARC_DEG, SLASH_ECHO_MS, SLASH_LOOKS, SLASH_MS, slashMs, slashShape } from './slashFx3d.ts';

describe('C1 slash arc: the time shape', () => {
  it('starts full, fades without ever growing back, and is gone at the end', () => {
    for (const step of [1, 2, 3]) {
      expect(slashShape(step, 0).opacity).toBe(1);
      let last = 1;
      for (let k = 0; k <= 1.0001; k += 0.05) {
        const o = slashShape(step, k).opacity;
        expect(o).toBeLessThanOrEqual(last + 1e-9);
        last = o;
      }
      expect(slashShape(step, 1).opacity).toBe(0);
      expect(slashShape(step, 2).opacity).toBe(0);
    }
  });

  it('step 2 swings back (the mirror of step 1); the finisher is wider, higher, bigger and lasts longer', () => {
    for (const k of [0, 0.3, 0.8]) {
      const a = slashShape(1, k);
      const b = slashShape(2, k);
      expect(b.yaw).toBeCloseTo(-a.yaw, 9);
      expect(b.side).toBe(-1);
      expect(a.side).toBe(1);
      const f = slashShape(3, k);
      expect(f.finisher).toBe(true);
      expect(f.y).toBeGreaterThan(a.y);
      expect(f.scale).toBeGreaterThan(a.scale);
    }
    expect(slashShape(1, 0).yaw).toBeLessThan(slashShape(1, 1).yaw); // left to right
    expect(slashMs(3)).toBeGreaterThan(slashMs(1));
    expect(slashMs(1)).toBe(SLASH_MS);
    expect(SLASH_ARC_DEG.finisher).toBe(ACTION_CONE_DEG); // the arc shows the rule's cone
    expect(SLASH_ARC_DEG.plain).toBeLessThan(SLASH_ARC_DEG.finisher);
  });

  it('one mesh, shown only while an arc plays, and it follows the avatar', () => {
    const scene = new THREE.Group();
    const fx = createSlashFx3d(scene, 1.25, 1.5);
    expect(scene.children).toHaveLength(1);
    const mesh = scene.children[0] as THREE.Mesh;
    expect(mesh.visible).toBe(false);
    fx.play(3, 2, 3, 1, 0, 10);
    fx.update(10.05, 2.5, 3);
    expect(mesh.visible).toBe(true);
    expect(mesh.position.x).toBe(2.5);
    expect((mesh.material as THREE.MeshBasicMaterial).blending).toBe(THREE.NormalBlending); // C2: solid colour, no haze
    fx.update(10 + slashMs(3) / 1000 + 0.01, 2.5, 3);
    expect(mesh.visible).toBe(false);
    expect(scene.children).toHaveLength(1);
    fx.dispose();
    expect(scene.children).toHaveLength(0);
  });

  it('CRYPT TIERS: the ghost slash has an echo that comes a moment later and goes with it', () => {
    const scene = new THREE.Group();
    const fx = createSlashFx3d(scene, 1.25, 1.5, SLASH_LOOKS.ghost.bands, SLASH_LOOKS.ghost.echo);
    const shown = (): number => scene.children.filter((c) => c.visible).length;
    fx.play(1, 0, 0, 0, 1, 1);
    fx.update(1.01, 0, 0);
    expect(shown()).toBe(1);
    fx.update(1 + (SLASH_ECHO_MS + 20) / 1000, 0, 0);
    expect(shown()).toBe(2);
    fx.update(1 + (SLASH_ECHO_MS + SLASH_MS + 5) / 1000, 0, 0);
    expect(shown()).toBe(0);
    fx.dispose();
    expect(scene.children).toHaveLength(0);
  });
});
