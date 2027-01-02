import * as THREE from 'three';
import { expect, it } from 'vitest';
import { HAND_WEAPONS } from '@pixel-hotel/shared';
import { heldModel } from '../people/held3d.ts';
import type { HeldId } from '../people/look3d.ts';
import { dropChunk } from './dropShapes.ts';

const things: readonly (readonly [string, HeldId])[] = [
  ...HAND_WEAPONS.filter((w) => w.kind !== 'sword' && w.id !== 'oak_cudgel').map((w): [string, HeldId] => [w.id, `fight_${w.id}`]),
  ['copper_pickaxe', 'pickaxe_copper'], ['iron_axe', 'axe_iron'], ['copper_shovel', 'shovel_copper'], ['steel_shovel', 'shovel_steel'],
];
const meshes = (root: THREE.Object3D): THREE.Mesh[] => {
  const out: THREE.Mesh[] = [];
  root.traverse((o) => { if (o instanceof THREE.Mesh) out.push(o); });
  return out;
};

it.each(things)('%s drops as the model in the hand, small and on the floor', (item, id) => {
  const hand = meshes(heldModel(id));
  const ground = dropChunk(item, '#000000');
  expect(meshes(ground).map((m) => m.geometry)).toEqual(hand.map((m) => m.geometry));
  const box = new THREE.Box3().setFromObject(ground, true);
  expect(box.min.y).toBeCloseTo(0.03);
  expect(Math.max(box.max.x - box.min.x, box.max.y - box.min.y)).toBeLessThan(0.47);
});

it('a copper tool is red-brown in the world, never yellow (owner, 2 Jan)', () => {
  for (const id of ['pickaxe_copper', 'axe_copper', 'shovel_copper'] as const) {
    const colours = new Set<string>();
    for (const { geometry } of meshes(heldModel(id))) {
      const c = geometry.getAttribute('color');
      for (let i = 0; i < c.count; i++) colours.add(new THREE.Color(c.getX(i), c.getY(i), c.getZ(i)).getHexString());
    }
    expect([...colours].some((h) => h === 'be4a2f' || h === 'd77643'), id).toBe(true);
    expect([...colours].some((h) => h === 'feae34' || h === 'fee761' || h === 'f77622'), id).toBe(false);
  }
});
