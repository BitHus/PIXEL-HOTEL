// Owner, 2 Jan: a grip wrap sank into its shaft. Every grip stands proud of the shaft it is wound on, all round and over its whole length.
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { HAND_WEAPONS } from '@pixel-hotel/shared';
import { axeParts, pickParts, shovelParts, type ToolPart } from './toolTiers3d.ts';
import { weaponParts } from './weaponParts.ts';

const things: readonly (readonly [string, readonly ToolPart[]])[] = [
  ...HAND_WEAPONS.filter((w) => w.kind !== 'sword').map((w) => [w.id, weaponParts(w.id)] as const),
  ['pickaxe', pickParts('iron')], ['axe', axeParts('iron')], ['shovel', shovelParts('iron')],
];
const both = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });

it.each(things)('%s: the grip is proud of the shaft', (_id, parts) => {
  const [grip, shaft] = (['grip', 'shaft'] as const).map((on) => {
    const found = parts.filter((q) => q.on === on);
    expect(found).toHaveLength(1);
    return new THREE.Mesh(found[0]!.geo, both);
  });
  const box = new THREE.Box3().setFromObject(grip!);
  const ray = new THREE.Raycaster();
  /** How far the surface stands from the middle at height y, looking in from the direction a. */
  const out = (m: THREE.Mesh, y: number, a: number): number => {
    ray.set(new THREE.Vector3(Math.cos(a) * 3, y, Math.sin(a) * 3), new THREE.Vector3(-Math.cos(a), 0, -Math.sin(a)));
    const hit = ray.intersectObject(m)[0];
    return hit ? 3 - hit.distance : 0;
  };
  // Inside the slanted ends.
  const from = box.min.y + 0.07, to = box.max.y - 0.07;
  for (let i = 0; i <= 24; i++) for (let k = 0; k < 24; k++) {
    const y = from + ((to - from) * i) / 24, a = (k / 24) * Math.PI * 2 + 0.01;
    expect(out(grip!, y, a), `y ${y.toFixed(2)} a ${a.toFixed(2)}`).toBeGreaterThan(out(shaft!, y, a) + 0.004);
  }
});
