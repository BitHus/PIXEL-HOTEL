import { BoxGeometry, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { directCryptHit } from './cryptTap.ts';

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
