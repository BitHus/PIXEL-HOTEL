import { cellOnFloor, createRoom } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { cellRect, firstBrush, PAINT_PREVIEW_MAX, paintableStyles, previewCells } from './paintCells.ts';

describe('3D floor paint cells', () => {
  it('the rectangle is the same in any drag direction', () => {
    expect(cellRect({ c: 4, r: 1 }, { c: 2, r: 3 })).toEqual({ c0: 2, r0: 1, c1: 4, r1: 3 });
    expect(cellRect({ c: 2, r: 3 }, { c: 4, r: 1 })).toEqual({ c0: 2, r0: 1, c1: 4, r1: 3 });
  });

  it('previews every cell of the rectangle, marking the ones off the floor', () => {
    const room = createRoom(1, 'hotel', 1, 1);
    const cells = previewCells(room, { c: -1, r: 2 }, { c: 1, r: 3 });
    expect(cells).toHaveLength(6);
    for (const x of cells) expect(x.ok).toBe(cellOnFloor(room, x.c, x.r));
    expect(cells.some((x) => !x.ok)).toBe(true); // column -1 is off the floor
  });

  it('a single tap previews one cell', () => {
    const room = createRoom(1, 'hotel', 1, 1);
    expect(previewCells(room, { c: 2, r: 3 }, { c: 2, r: 3 })).toHaveLength(1);
  });

  it('caps the preview of a huge drag', () => {
    const room = createRoom(1, 'hotel', 1, 1);
    expect(previewCells(room, { c: 0, r: 0 }, { c: 99, r: 99 })).toHaveLength(PAINT_PREVIEW_MAX);
  });

  it('the farm offers soil and grass, other rooms only their unlocked floors', () => {
    const farm = createRoom(2, 'farm', 1, 1);
    const hotel = createRoom(1, 'hotel', 1, 1);
    const unlocked = ['floor:bare', 'wall:bare', 'floor:oak_planks'];
    expect(paintableStyles(farm, unlocked)).toEqual(['floor:soil', 'floor:grass']);
    expect(paintableStyles(hotel, unlocked)).toEqual(['floor:bare', 'floor:oak_planks']);
  });

  it('the first brush is soil on the farm and not the room\'s own floor elsewhere', () => {
    const farm = createRoom(2, 'farm', 1, 1);
    const hotel = createRoom(1, 'hotel', 1, 1);
    expect(firstBrush(farm, [])).toBe('soil');
    expect(firstBrush(hotel, ['floor:bare'])).toBe('bare'); // only the own floor: painting it erases paint
    expect(firstBrush(hotel, [])).toBeNull();
  });
});
