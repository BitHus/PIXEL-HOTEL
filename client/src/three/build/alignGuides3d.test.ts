import { describe, expect, it } from 'vitest';
import { createRoom, wallBands, type FurnitureItem } from '@pixel-hotel/shared';
import { alignGuides, wallCentreAt } from './alignGuides3d.ts';
import { groupPieces, nextPiece } from './piecesGroup.ts';

const room = createRoom(1, 'hotel', 1, 1);
const item = (uid: number, typeId: string, x: number, y: number, over: Partial<FurnitureItem> = {}): FurnitureItem => ({
  uid, typeId, ownerId: 1, roomId: 1, x, y, facing: 'down', onItemUid: null, ...over,
});

describe('alignGuides', () => {
  it('shows a column guide when the ghost lines up with a neighbour', () => {
    const items = [item(1, 'crate', 112, 160)];
    const g = alignGuides(room, items, { typeId: 'crate', uid: null, plan: { x: 112, y: 256, facing: 'down', onItemUid: null } });
    expect(g.some((l) => l.axis === 'x' && l.at === 112 && l.kind === 'item')).toBe(true);
  });
  it('shows a row guide on the same front edge', () => {
    const items = [item(1, 'crate', 112, 160)];
    const g = alignGuides(room, items, { typeId: 'crate', uid: null, plan: { x: 240, y: 160, facing: 'down', onItemUid: null } });
    expect(g.some((l) => l.axis === 'y')).toBe(true);
  });
  it('shows nothing when nothing lines up, and ignores itself and the bag', () => {
    const items = [item(1, 'crate', 112, 160), item(2, 'crate', 16, 16, { roomId: null })];
    expect(alignGuides(room, items, { typeId: 'crate', uid: null, plan: { x: 176, y: 224, facing: 'down', onItemUid: null } }).filter((l) => l.kind === 'item')).toEqual([]);
    expect(alignGuides(room, items, { typeId: 'crate', uid: 1, plan: { x: 112, y: 160, facing: 'down', onItemUid: null } }).filter((l) => l.kind === 'item')).toEqual([]);
  });
  it('marks the room centre line', () => {
    const cx = room.w / 2;
    const g = alignGuides(room, [], { typeId: 'crate', uid: null, plan: { x: cx, y: 160, facing: 'down', onItemUid: null } });
    expect(g.some((l) => l.kind === 'centre' && l.axis === 'x' && l.at === cx)).toBe(true);
  });
  it('gives no guides for a piece on a surface', () => {
    expect(alignGuides(room, [item(1, 'crate', 112, 160)], { typeId: 'crate', uid: null, plan: { x: 112, y: 256, facing: 'down', onItemUid: 1 } })).toEqual([]);
  });
});

describe('wallCentreAt', () => {
  const band = wallBands(room)[0]!;
  it('moves an off-centre wall item to the middle of its band, same height', () => {
    const it = item(5, 'wall_torch', band.x + 40, band.y + band.h - 8);
    const c = wallCentreAt(room, it);
    expect(c).not.toBeNull();
    expect(c!.x).toBe(band.x + band.w / 2);
  });
  it('is null when already centred or not a wall item', () => {
    expect(wallCentreAt(room, item(5, 'wall_torch', band.x + band.w / 2, band.y + band.h - 8))).toBeNull();
    expect(wallCentreAt(room, item(6, 'crate', 112, 160))).toBeNull();
  });
});

describe('groupPieces', () => {
  const items = [item(3, 'crate', 1, 1), item(1, 'chair', 2, 2), item(2, 'crate', 3, 3), item(9, 'crate', 4, 4, { roomId: null }), item(8, 'crate', 4, 4, { roomId: 2 })];
  it('groups the placed items of the room by type, sorted by name', () => {
    const g = groupPieces(items, 1);
    expect(g.map((x) => [x.typeId, x.uids]).sort()).toEqual([['chair', [1]], ['crate', [2, 3]]]);
    expect(g.map((x) => x.name)).toEqual(g.map((x) => x.name).sort((a, b) => a.localeCompare(b)));
  });
  it('cycles through a group', () => {
    const g = groupPieces(items, 1).find((x) => x.typeId === 'crate')!;
    expect(nextPiece(g, null)).toBe(2);
    expect(nextPiece(g, 2)).toBe(3);
    expect(nextPiece(g, 3)).toBe(2);
  });
  it('finds a covered hook first and still cycles through visible copies', () => {
    const walls = [...items, item(10, 'wall_torch', 0, 0), item(11, 'wall_torch', 0, 0)];
    const groups = groupPieces(walls, 1, new Set([11, 8, 9]));
    expect(groups[0]).toMatchObject({ typeId: 'wall_torch', hidden: 1, uids: [11, 10] });
    expect(groups.reduce((sum, group) => sum + group.hidden, 0)).toBe(1);
    expect(nextPiece(groups[0]!, null)).toBe(11);
    expect(nextPiece(groups[0]!, 11)).toBe(10);
    expect(groupPieces(walls, 1).find(g => g.typeId === 'wall_torch')).toMatchObject({ hidden: 0, uids: [10, 11] });
  });
});
