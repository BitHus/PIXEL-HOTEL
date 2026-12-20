import { getFurnitureType, poseAtCell, createNewPlayer, canPlace, type Facing } from '@pixel-hotel/shared';
import { Box3, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { YAW } from '../core/facing.ts';
import { itemPose3d } from '../room/itemPose.ts';
import { furnitureModel } from '../models.ts';

const state = createNewPlayer(undefined, 0);
const room = state.rooms.find(r => r.id === state.tavern.roomId)!;

function piece(id: string, facing: Facing, col: number, row: number) {
  const t = getFurnitureType(id);
  const pose = poseAtCell(t, facing, col, row);
  const p = itemPose3d(room, pose, t, null);
  const model = furnitureModel(id, t.w, t.d);
  model.position.set(p.x, p.y, p.z);
  model.rotation.y = YAW[facing];
  return { t, pose, bounds: new Box3().setFromObject(model, true) };
}

// Legal edge neighbours. The throne's seaweed caught the runner on either side.
// The hunter's gold hem cut into a bench arm when the short end faced the cloth.
const cases: [string, Facing, string, Facing, number][] = [
  ['table', 'right', 'sunken_throne', 'down', -1],
  ['table', 'right', 'sunken_throne', 'down', 1],
];
for (const seat of ['sofa', 'waiting_bench']) {
  cases.push(['hunters_table', 'down', seat, 'left', 1], ['hunters_table', 'down', seat, 'right', 1]);
  cases.push(['hunters_table', 'right', seat, 'up', 1], ['hunters_table', 'right', seat, 'down', 1]);
}

it.each(cases)('%s facing %s clears %s facing %s at column offset %i', (table, tf, seat, sf, dx) => {
  const a = piece(table, tf, 7, 9);
  const b = piece(seat, sf, 7 + dx, 10);
  const item = { ...a.pose, roomId: room.id, ownerId: 1, uid: 101, typeId: table, onItemUid: null };
  expect(canPlace(room, [], a.t, a.pose.x, a.pose.y, tf)).toBe(true);
  expect(canPlace(room, [item], b.t, b.pose.x, b.pose.y, sf)).toBe(true);
  const overlap = a.bounds.intersect(b.bounds).getSize(new Vector3());
  expect(Math.min(overlap.x, overlap.y, overlap.z)).toBeLessThanOrEqual(0.001);
});
