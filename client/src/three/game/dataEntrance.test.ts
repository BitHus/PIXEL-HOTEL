import { expect, it } from 'vitest';
import { createRoom, roomArrival, suiteArrival, onMainDoor, VISIT_ROOM_ID } from '@pixel-hotel/shared';
import { dataEntranceFor } from './dataEntrance.ts';

it('738 resets the entrance on a second visit sharing the public room id', () => {
  const first = createRoom(VISIT_ROOM_ID, 'hotel', 3, 1);
  const second = createRoom(VISIT_ROOM_ID, 'hotel', 1, 1);
  expect(dataEntranceFor(roomArrival(first), first.id, second.id, roomArrival(second))).toEqual(roomArrival(second));
  expect(dataEntranceFor(roomArrival(first), -50, -50, roomArrival(second))).toEqual(roomArrival(first));
});

it('738 uses the clear door zone when both cells in front are blocked', () => {
  const room = createRoom(1, 'hotel', 1, 1);
  expect(onMainDoor(room, suiteArrival(room))).toBe(false);
  for (const c of [8, 9]) room.blocks[c + ',9'] = [{ id: 'stone', hits: 0, hitAt: 0 }];
  expect(onMainDoor(room, suiteArrival(room))).toBe(true);
});
