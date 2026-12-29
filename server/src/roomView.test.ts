import { expect, it } from 'vitest';
import { createNewPlayer, roomFromView } from '@pixel-hotel/shared';
import { buildRoomView } from './roomView.ts';

it('keeps the stair direction and hanging position on a hotel visit', () => {
  const state = createNewPlayer(undefined, 0);
  const hotel = state.rooms.find(r => r.kind === 'hotel')!;
  hotel.blocks = { '2,3': [
    { id: 'dirt', hits: 0, hitAt: 0 },
    { id: 'oak_stairs', hits: 0, hitAt: 0, facing: 3 },
  ] };
  state.items.push({ uid: 90001, typeId: 'wall_torch', ownerId: state.player.id, roomId: hotel.id,
    x: 0, y: 96, facing: 'down', onItemUid: null, wallSide: 'left', z: 8 });
  const visit = roomFromView(buildRoomView(state, hotel.id, 0)!)!;
  expect.soft(visit.room.blocks['2,3']?.[1]?.facing).toBe(3);
  expect(visit.items.find(i => i.uid === 90001)).toMatchObject({ wallSide: 'left', z: 8 });
});
