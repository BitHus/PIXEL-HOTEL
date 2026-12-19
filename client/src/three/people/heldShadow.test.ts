// LAND 19 DEC C: the bucket and the watering can cast ONE shadow (their body); every part still draws, other held items keep theirs.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { mat } from '../kit.ts';
import { BODY_SHADOW_ONLY, heldModel } from './held3d.ts';

const meshes = (g: THREE.Object3D): THREE.Mesh[] => {
  const out: THREE.Mesh[] = [];
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) out.push(o as THREE.Mesh);
  });
  return out;
};

describe('held item shadows', () => {
  it('the bucket (full and empty) and the can: one shadow caster, every part still drawn', () => {
    for (const id of BODY_SHADOW_ONLY) {
      const all = meshes(heldModel(id));
      expect(all.length).toBeGreaterThan(1);
      expect(all.filter((m) => m.castShadow)).toHaveLength(1);
      expect(all.every((m) => m.visible)).toBe(true);
    }
  });

  it('the caster is the body: the oak pail of the bucket', () => {
    for (const id of ['bucket', 'bucket_full'] as const) expect(meshes(heldModel(id)).find((m) => m.castShadow)!.material).toBe(mat('oak'));
  });

  it('other held items still cast a shadow from every part', () => {
    for (const id of ['sword', 'pickaxe', 'mug'] as const) for (const m of meshes(heldModel(id))) expect(m.castShadow).toBe(true);
  });
});
