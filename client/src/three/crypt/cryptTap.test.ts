import { BoxGeometry, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { expect, it } from 'vitest';
import type { DecorProp, DungeonRun } from '@pixel-hotel/shared';
import { directCryptHit, solidUnder } from './cryptTap.ts';

const ray = new Raycaster(new Vector3(0, 0, 5), new Vector3(0, 0, -1));
function model(x: number, z: number) {
  const mesh = new Mesh(new BoxGeometry(10, 10, 1), new MeshBasicMaterial());
  mesh.position.set(x, 0, z);
  mesh.updateMatrixWorld();
  return mesh;
}

it('takes a direct chest or breakable hit ahead of a foe 40 pixels away', () => {
  const foe = { kind: 'enemy' as const, id: 1, root: model(40, 0) };
  for (const kind of ['chest', 'smash'] as const) {
    expect(directCryptHit(ray, [foe, { kind, id: 0, root: model(4, 0) }])).toEqual({ kind, id: 0 });
  }
});

it('takes the front model, ignores hidden and translucent parts and leaves misses to tap assistance', () => {
  const chest = { kind: 'chest' as const, id: 1, root: model(0, 0) };
  const foe = { kind: 'enemy' as const, id: 2, root: model(0, 2) };
  expect(directCryptHit(ray, [chest, foe])).toEqual({ kind: 'enemy', id: 2 });
  foe.root.visible = false;
  expect(directCryptHit(ray, [foe, chest])).toEqual({ kind: 'chest', id: 1 });
  chest.root.material.opacity = 0.3;
  expect(directCryptHit(ray, [foe, chest])).toBeNull();
});

it('a tap on a solid thing beside you names it; far off, passable or the landmark it stays a walk', () => {
  const prop = (id: number, c: number, r: number, solid = true): DecorProp => ({ id, kind: 'barrel', c, r, solid });
  const beside = prop(1, 3, 2);
  const far = prop(2, 6, 2);
  const flat = prop(3, 2, 3, false);
  const run = { player: { x: 80, y: 80 }, map: { decor: [beside, far, flat] } } as unknown as DungeonRun;
  const screenOf = (d: DecorProp) => ({ x: d.c * 50, y: d.r * 50 });
  expect(solidUnder(run, null, screenOf, { x: 155, y: 108 })).toBe(beside);
  expect(solidUnder(run, null, screenOf, { x: 180, y: 100 })).toBeNull();
  expect(solidUnder(run, null, screenOf, { x: 300, y: 100 })).toBeNull();
  expect(solidUnder(run, null, screenOf, { x: 100, y: 150 })).toBeNull();
  expect(solidUnder(run, beside, screenOf, { x: 155, y: 108 })).toBeNull();
});
