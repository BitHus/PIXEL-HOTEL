import { getFurnitureType } from '@pixel-hotel/shared';
import { Group, Mesh, MeshStandardMaterial } from 'three';
import { expect, it } from 'vitest';
import { mat } from '../kit.ts';
import { HAND_MADE } from '../models.ts';

// Keep the glinting finds themselves. The rank fittings should not create a second light source.
it.each([
  'winch', 'canary_cage', 'deep_lamp', 'ore_cart', 'royal_bone_harp', 'prospector_pan',
  'ore_sampler', 'ringbearer_hand', 'split_geode',
])('%s keeps rank trim separate from the find', id => {
  const t = getFurnitureType(id);
  const colors = new Set<number>();
  const lit = new Set<number>();
  // The palette trim is specific to the procedural builds. Blender versions
  // use painted vertex colours and are checked in playgroundFurniture.test.ts.
  const raw = new Group();
  HAND_MADE[id]!(raw, t.w / 32, t.d / 32);
  raw.traverse(o => {
    if (!(o instanceof Mesh)) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!(m instanceof MeshStandardMaterial)) continue;
      colors.add(m.color.getHex());
      if (m.emissiveIntensity > 0) lit.add(m.emissive.getHex());
    }
  });
  expect(colors.has(mat('sky').color.getHex())).toBe(false);
  if (id === 'split_geode') {
    for (const c of ['orchid', 'cyan'] as const) expect(lit.has(mat(c).color.getHex())).toBe(true);
    return;
  }
  expect(colors.has(mat('orchid').color.getHex())).toBe(false);
  expect(colors.has(mat('gold').color.getHex())).toBe(true);
  if (id === 'ore_sampler') expect(lit.has(mat('cyan').color.getHex())).toBe(true);
  if (id === 'ringbearer_hand') expect(lit.has(mat('green').color.getHex())).toBe(true);
});
