// TESTER 28 DEC B: a piece that goes see-through in front of the doll takes its flame along.
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { createNewPlayer } from '@pixel-hotel/shared';
import { fadedFlameMaterial, flameMaterial } from '../fx/flame3d.ts';
import { flames, inside } from '../kit.ts';
import { buildOf, SHOWPIECE_MODELS } from '../models/showpieces.ts';
import { FADE_OPACITY, RoomView3d } from './roomView.ts';

const ctx = new Proxy({}, { get: (_t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };

it('the fire dragon and its flame fade together and come back together', () => {
  const statue = new THREE.Group();
  const fire = new THREE.Object3D();
  fire.name = 'fire';
  fire.position.y = 1;
  statue.add(new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.4, 1.4).translate(0, 1.2, 0), new THREE.MeshStandardMaterial()), fire);
  SHOWPIECE_MODELS.fire_dragon = buildOf(statue, 'fire_dragon');

  const save = createNewPlayer(undefined, 0);
  const tavern = save.rooms.find((r) => r.kind === 'shop')!;
  const chair = save.items.find((i) => i.roomId === tavern.id && i.onItemUid === null)!;
  const dragon = { ...chair, uid: 9001, typeId: 'fire_dragon' };
  const view = new RoomView3d(new THREE.Scene(), tavern, [dragon]);
  const model = view.model(9001)!;
  const flame = flames.find((f) => inside(f.mesh, model))!.mesh;
  expect(flame.material).toBe(flameMaterial());
  const box = new THREE.Box3().setFromObject(model);
  const at = { x: (box.min.x + box.max.x) / 2, z: box.min.z - 0.5 };
  view.fadeBlockers(at, { x: 0, z: 1 }, 1000);
  expect(view.fadingUids.has(9001)).toBe(true);
  expect(flame.material).toBe(fadedFlameMaterial(FADE_OPACITY));
  expect((flame.material as THREE.Material).opacity).toBe(FADE_OPACITY);
  view.fadeBlockers({ x: at.x, z: at.z + 6 }, { x: 0, z: 1 }, 3000);
  expect(flame.material).toBe(flameMaterial());
});
