import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { getFurnitureType } from '@pixel-hotel/shared';
import { furnitureModel, SURFACE_Y } from '../models.ts';
import { BARE_TOP, SHOP_CRAFT_MODELS } from './shopCraft.ts';
import { SHOP_CRAFT_MODELS_2 } from './shopCraft2.ts';

const tris = (o: THREE.Object3D): number => {
  let n = 0;
  o.traverse((m) => {
    if (m instanceof THREE.Mesh) n += (m.geometry.index?.count ?? m.geometry.attributes.position!.count) / 3;
  });
  return n;
};
const ids = [...Object.keys(SHOP_CRAFT_MODELS), ...Object.keys(SHOP_CRAFT_MODELS_2)].filter((id) => !id.includes(':'));
const build = (id: string): THREE.Object3D => {
  const t = getFurnitureType(id.split(':')[0]!);
  return furnitureModel(id, t.w, t.d);
};

describe('the market and shop pieces', () => {
  it.each(ids)('%s is light enough', (id) => {
    const n = tris(build(id));
    expect(n).toBeGreaterThan(100);
    expect(n).toBeLessThanOrEqual(2400);
  });

  it('the stall clears its top for things put on it, and the top stays where they stand', () => {
    const bare = build(BARE_TOP.market_stall!);
    expect(tris(bare)).toBeLessThan(tris(build('market_stall')));
    const down = new THREE.Raycaster(new THREE.Vector3(0, 1.3, 0.1), new THREE.Vector3(0, -1, 0));
    bare.updateMatrixWorld(true);
    expect(down.intersectObject(bare, true)[0]!.point.y).toBeCloseTo(SURFACE_Y.market_stall!, 1);
  });
});
