import { describe, expect, it } from 'vitest';
import { createRoom, type FurnitureItem } from '@pixel-hotel/shared';
import { prepPreview } from './prepPreview.ts';

const room = createRoom(1, 'shop', 1, 1);
const stove: FurnitureItem = { uid: 1, typeId: 'stove', ownerId: 1, roomId: 1, x: 416, y: 96, facing: 'down', onItemUid: null };
const table = (uid: number, x: number, y: number): FurnitureItem => ({ ...stove, uid, typeId: 'prep_table', x, y });
const side = table(2, 480, 96);
const back = table(3, 416, 64);
const front = table(4, 416, 128);

describe('prep table placement hint', () => {
  it('only previews a prep table on the tavern floor', () => {
    expect(prepPreview(room, [], stove, null, {})).toBeNull();
    expect(prepPreview(room, [], { ...side, roomId: 2 }, null, {})).toBeNull();
    expect(prepPreview(createRoom(1, 'cellar', 1, 1), [], side, null, {})).toBeNull();
  });
  it('distinguishes a shared edge from a corner and excludes the table being moved', () => {
    expect(prepPreview(room, [stove], side, null, {})).toBe('+1 dish per batch');
    expect(prepPreview(room, [stove], table(2, 480, 128), null, {})).toBe('Share an edge with a stove');
    expect(prepPreview(room, [stove, side, back], { ...front, uid: side.uid }, side.uid, {})).toBe('+1 dish per batch');
  });
  it('respects the stove cap, bonus skill and another uncapped stove sharing the table', () => {
    const items = [stove, side, back];
    expect(prepPreview(room, items, front, null, {})).toBe('Stove bonus at maximum');
    expect(prepPreview(room, items, front, null, { prepBonusPlus: 1 })).toBe('+1 dish per batch');
    expect(prepPreview(room, [...items, { ...stove, uid: 5, y: 160 }], front, null, {})).toBe('+1 dish per batch');
  });
  it('requires both pieces inside the kitchen until Master kitchen', () => {
    const hall = [{ ...stove, y: 352 }];
    const ghost = table(2, 480, 352);
    expect(prepPreview(room, hall, ghost, null, {})).toBe('Move the table into the kitchen');
    expect(prepPreview(room, hall, side, null, {})).toBe('Place a stove in the kitchen');
    expect(prepPreview(room, hall, ghost, null, { prepAnywhere: 1 })).toBe('+1 dish per batch');
  });
});
