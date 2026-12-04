import { describe, expect, it } from 'vitest';
import { createRoom } from '../room.ts';
import { liveSitWalk, liveWalk } from './liveSpace.ts';
import type { RoomView } from './protocol.ts';
import { LIVE_ROOM_MAX, liveRoomId, liveRoomKey, liveRoomKeyOf, roomArrival, roomFromView, roomViewSpace, VISIT_ROOM_ID } from './visitRoom.ts';

function viewOf(over: Partial<RoomView['room']> = {}, items: RoomView['items'] = []): RoomView {
  const r = createRoom(7, 'hotel', 1, 3);
  return {
    v: 1,
    owner: { name: 'Bee', look: { skin: 0, hair: 0, hairStyle: '', top: '', shirt: 0, bottoms: '', legs: 0, shoes: 0 } },
    room: { kind: r.kind, level: r.level, shape: r.shape, w: r.w, h: r.h, floorStyle: r.floorStyle, floorCells: {}, wallStyle: r.wallStyle, blocks: {}, plants: {}, ...over },
    items,
    stars: 1,
    savedAt: 1,
  };
}

const chair = { uid: 5, typeId: 'chair', x: 3 * 32 + 16, y: 4 * 32 + 32, facing: 'down' as const, onItemUid: null };

describe('S2 visited room keys', () => {
  it('keys a public name like the server (trim, one space, lower case)', () => {
    expect(liveRoomKey('  Ann   Bee ')).toBe('ann bee');
    expect(liveRoomId('Ann Bee')).toBe('room:ann bee');
    expect(liveRoomKeyOf('room:ann bee')).toBe('ann bee');
    expect(liveRoomKeyOf('square')).toBeNull();
  });
  it('a name that cannot be a room key gives no space id', () => {
    expect(liveRoomId('')).toBeNull();
    expect(liveRoomId('a'.repeat(30))).toBeNull();
  });
  it('a room holds 12 people', () => expect(LIVE_ROOM_MAX).toBe(12));
});

describe('S2 roomFromView', () => {
  it('makes a data room with the visit id and the known pieces', () => {
    const v = viewOf(
      { blocks: { '1,4': ['dirt', 'no_such_block'] }, plants: { '2,4': { seed: 'nope', plantedAt: 0, readyAt: 1 } } },
      [chair, { ...chair, uid: 6, typeId: 'no_such_type' }, { ...chair, uid: 8, typeId: 'lamp', onItemUid: 99 }, { ...chair }],
    );
    const made = roomFromView(v);
    expect(made).not.toBeNull();
    expect(made!.room.id).toBe(VISIT_ROOM_ID);
    expect(made!.room.ownerId).toBe(0);
    expect(made!.items.map((i) => i.uid)).toEqual([5]); // unknown type, orphan surface piece and a double uid are left out
    expect(made!.items[0]!.roomId).toBe(VISIT_ROOM_ID);
    expect(made!.room.plants).toEqual({});
    const stack = made!.room.blocks['1,4'] ?? [];
    expect(stack.every((b) => b.id !== ('no_such_block' as never))).toBe(true);
  });
  it('never makes a tavern or an unknown shape', () => {
    expect(roomFromView(viewOf({ kind: 'shop' }))).toBeNull();
    expect(roomFromView(viewOf({ shape: 'no_such_shape' }))).toBeNull();
  });
  it('clamps the level', () => expect(roomFromView(viewOf({ level: 9 }))!.room.level).toBe(3));
});

describe('S2 roomViewSpace', () => {
  it('arrives in the door zone and walks and sits on the host room', () => {
    const def = roomViewSpace('room:bee', viewOf({}, [chair]));
    expect(def).not.toBeNull();
    expect(def!.id).toBe('room:bee');
    expect(def!.arrival).toEqual(roomArrival(def!.room));
    const to = { x: 2 * 32 + 16, y: 3 * 32 + 16 };
    const path = liveWalk(def!, def!.arrival, to);
    expect(path).not.toBeNull();
    expect(path![path!.length - 1]).toEqual(to);
    expect(liveSitWalk(def!, def!.arrival, 5, 0)).not.toBeNull();
  });
  it('is null for a view this build cannot show', () => expect(roomViewSpace('room:bee', viewOf({ kind: 'shop' }))).toBeNull());
});
