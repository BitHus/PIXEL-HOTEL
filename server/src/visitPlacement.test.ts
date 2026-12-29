import { expect, it } from 'vitest';
import { createNewPlayer, roomFromView } from '@pixel-hotel/shared';
import { buildRoomView } from './roomView.ts';

it('738 preserves stair direction and hanging position through a public visit', () => {
  const state = createNewPlayer(undefined, 0);
  const room = state.rooms.find(r => r.id === state.player.hotelRoomId)!;
  room.blocks['2,3'] = [{ id: 'plank_stairs', facing: 1, hits: 0, hitAt: 0 }];
  state.items.push({ uid: 90001, roomId: room.id, ownerId: state.player.id, typeId: 'wall_torch', facing: 'down', x: 0, y: 96, wallSide: 'left', z: 8, onItemUid: null });
  const made = roomFromView(buildRoomView(state, room.id, 0)!)!;
  expect.soft(made.room.blocks['2,3']?.[0]?.facing).toBe(1);
  expect(made.items.find(i => i.uid === 90001)).toMatchObject({ wallSide: 'left', z: 8 });
});

it('738 rejects invalid public placement values and keeps stack indices when skipping unknown blocks', () => {
  const state = createNewPlayer(undefined, 0);
  const room = state.rooms.find(r => r.id === state.player.hotelRoomId)!;
  room.blocks['2,3'] = [{ id: 'plank_stairs', facing: 99, hits: 0, hitAt: 0 }];
  state.items.push({ uid: 90001, roomId: room.id, ownerId: state.player.id, typeId: 'wall_torch', facing: 'down', x: 0, y: 96, wallSide: 'left', z: 9999, onItemUid: null });
  const view = buildRoomView(state, room.id, 0)!;
  expect(view.items.find(i => i.uid === 90001)?.z).toBe(0);
  expect(view.room.blockFacings?.['2,3']).toBeUndefined();
  view.room.blocks['2,3'] = ['unknown', 'plank_stairs'];
  view.room.blockFacings = { '2,3': [3, 1] };
  expect(roomFromView(view)!.room.blocks['2,3']?.[0]?.facing).toBe(1);
});
