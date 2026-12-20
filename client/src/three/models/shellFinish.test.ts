import { getFurnitureType } from '@pixel-hotel/shared';
import { Mesh, MeshStandardMaterial } from 'three';
import { expect, it } from 'vitest';
import { furnitureModel } from '../models.ts';

it.each([
  ['shell_chime', ['sway']],
  ['tide_clock', ['spin']],
  ['pearl_table', ['bob', 'glint', 'glint']],
  ['split_geode', ['glint']],
] as const)('%s keeps its moving details on a matte base', (id, motion) => {
  const t = getFurnitureType(id);
  const model = furnitureModel(id, t.w, t.d);
  const live: string[] = [];
  model.traverse(o => {
    if (o.userData.live) {
      for (const key of ['sway', 'spin', 'bob', 'glint']) if (o.userData[key]) live.push(key);
      if (id === 'split_geode') expect(o.userData.offStill).toBe(true);
    }
    if (!(o instanceof Mesh)) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!(m instanceof MeshStandardMaterial) || m.transparent || m.emissive.getHex() !== 0) continue;
      expect(m.roughness).toBeGreaterThanOrEqual(m.metalness >= 0.3 ? 0.5 : 0.8);
    }
  });
  expect(live.sort()).toEqual(motion);
});
