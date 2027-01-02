import * as THREE from 'three';
import { expect, it } from 'vitest';
import { heldModel } from '../people/held3d.ts';
import type { HeldId } from '../people/look3d.ts';
import { dropChunk } from './dropShapes.ts';

const swords = [
  ['starter_sword', 'fight_sword', 'e4a672'],
  ['copper_sword', 'fight_sword_copper', 'd77643'],
  ['iron_sword', 'fight_sword_iron', '3a4466'],
  ['mithril_sword', 'fight_sword_mithril', '2ce8f5'],
  ['tavern_sword', 'fight_tavern_sword', 'd77643'],
  ['harbour_cutlass', 'fight_harbour_cutlass', 'fee761'],
] as const;

function meshes(root: THREE.Group): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  root.traverse(o => { if (o instanceof THREE.Mesh) out.push(o); });
  return out;
}

it.each(swords)('%s shares its two painted meshes with the ground drop', (item, id, colour) => {
  const hand = meshes(heldModel(id));
  const ground = dropChunk(item, '#000000');
  const drop = meshes(ground);
  expect(hand).toHaveLength(2);
  expect(drop).toHaveLength(2);
  const colours = new Set<string>();
  hand.forEach(({ geometry }, i) => {
    expect(drop[i]!.geometry).toBe(geometry);
    const c = geometry.getAttribute('color');
    for (let j = 0; j < c.count; j++) colours.add(new THREE.Color(c.getX(j), c.getY(j), c.getZ(j)).getHexString());
  });
  expect(colours.has(colour)).toBe(true);
  const box = new THREE.Box3().setFromObject(ground, true);
  expect(box.min.y).toBeCloseTo(0.03);
  expect(box.getCenter(new THREE.Vector3()).x).toBeCloseTo(0);
  expect(box.max.x).toBeLessThan(0.2);
});

it('iron uses the complete steel profile, including the guard and pommel', () => {
  const profile = (id: HeldId) => meshes(heldModel(id)).map(m => m.geometry.getAttribute('position').array);
  expect(profile('fight_sword_iron')).toEqual(profile('sword'));
});
