// BIG-TAV-1. The shared tests cover footprints. A model can still stick out
// past its footprint into the next seat, counter or kitchen station.
import { expect, it } from 'vitest';
import * as THREE from 'three';
import { createNewPlayer, OPENING_BEFORE_22DEC, DEFAULT_NEW_PLAYER, furnishInn, getFurnitureType, shapesFor, type GameState } from '@pixel-hotel/shared';
import { openAnnexStart } from '../../../../shared/src/tavernTest.ts';
import { YAW } from '../core/facing.ts';
import { furnitureModel } from '../models.ts';
import { freeYaw, itemPose3d } from './itemPose.ts';

function floorClashes(state: GameState): string[] {
  const room = state.rooms.find(r => r.id === state.tavern.roomId)!;
  const pieces = state.items.flatMap(item => {
    if (item.roomId !== room.id || item.onItemUid !== null) return [];
    const type = getFurnitureType(item.typeId);
    if (type.wall || !type.blocks) return [];
    const model = furnitureModel(item.typeId, type.w, type.d);
    const p = itemPose3d(room, item, type, null);
    model.position.set(p.x, p.y, p.z);
    model.rotation.y = freeYaw(YAW[item.facing], item.rot);
    return [{ id: item.typeId, uid: item.uid, bounds: new THREE.Box3().setFromObject(model, true) }];
  });
  const clashes: string[] = [];
  for (const [k, a] of pieces.entries()) {
    for (const b of pieces.slice(k + 1)) {
      // The modular counter shares trim along the joins.
      if (a.id === 'bar' && b.id === 'bar') continue;
      const overlap = a.bounds.clone().intersect(b.bounds).getSize(new THREE.Vector3());
      if (Math.min(overlap.x, overlap.y, overlap.z) > 0.001) clashes.push(`${a.id}#${a.uid} and ${b.id}#${b.uid}`);
    }
  }
  return clashes;
}

for (const shape of shapesFor('shop')) {
  it(`keeps the starter 3D floor models separate in ${shape.id}`, () => {
    expect(floorClashes(createNewPlayer({ ...DEFAULT_NEW_PLAYER, shopShape: shape.id }, 0))).toEqual([]);
  });
}

it('keeps the old open annex and furnished inn clear and detects a chair inside a table', () => {
  expect(floorClashes(openAnnexStart())).toEqual([]);
  const inn = furnishInn(createNewPlayer(OPENING_BEFORE_22DEC, 0), 1);
  expect(floorClashes(inn)).toEqual([]);
  const table = inn.items.find(i => i.roomId === inn.tavern.roomId && i.typeId === 'round_table')!;
  const chair = inn.items.find(i => i.roomId === inn.tavern.roomId && i.typeId === 'chair')!;
  const items = inn.items.map(i => i === chair ? { ...i, x: table.x, y: table.y } : i);
  expect(floorClashes({ ...inn, items }).join()).toContain(`chair#${chair.uid}`);
});
