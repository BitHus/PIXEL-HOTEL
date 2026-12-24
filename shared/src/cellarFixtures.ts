// THE CELLAR'S OWN PIECES (24 Dec, owner's sheet kelder): the malting floor, the fermenting vat, the wine press and the
// two great ageing casks (taller than a doll, against the east wall) that fill the vault. SCENERY: no item, no save, no price, no work. They always give way: one that would touch or hem in what the player put down (a
// block, a plant, a piece within one cell of it) is simply not there. So a ring of free cells (up to
// the wall) lies round each one and no way is ever shut.
// Placement rules do not know them (furniture.ts canPlace): the player may build anywhere, the scenery steps aside. Pure.
import { BUILD_CELL } from './config.ts';
import { footprintRect, getFurnitureType, type FurnitureLookup } from './furniture.ts';
import { blockRects, rectInsideFloor, rectsOverlap, type Room } from './room.ts';
import type { FurnitureItem, Rect } from './types.ts';

export type CellarFixtureId = 'malting_floor' | 'fermenting_vat' | 'wine_press' | 'great_casks';
export interface CellarFixture {
  id: CellarFixtureId;
  /** Its cells, in px. */
  rect: Rect;
}

/** [id, column, row, columns, rows] in the 12 x 8 cellar. */
const SPOTS: readonly (readonly [CellarFixtureId, number, number, number, number])[] = [
  ['malting_floor', 3, 4, 3, 2],
  ['fermenting_vat', 7, 3, 2, 2],
  ['wine_press', 8, 6, 1, 1],
  ['great_casks', 10, 2, 2, 3],
];

/** The pieces that stand in this cellar now; empty for every other room. */
export function cellarFixtures(room: Room, items: readonly FurnitureItem[], types: FurnitureLookup = getFurnitureType): CellarFixture[] {
  if (room.kind !== 'cellar') return [];
  const U = BUILD_CELL;
  const near = blockRects(room);
  const under: Rect[] = [];
  for (const i of items) {
    if (i.roomId !== room.id || i.onItemUid !== null) continue;
    const t = types(i.typeId);
    if (t.wall) continue;
    (t.blocks && !t.placeFree ? near : under).push(footprintRect(i, t));
  }
  return SPOTS.map(([id, c, r, w, h]) => ({ id, rect: { x: c * U, y: r * U, w: w * U, h: h * U } })).filter(({ rect }) => {
    const ring = { x: rect.x - U, y: rect.y - U, w: rect.w + 2 * U, h: rect.h + 2 * U };
    return rectInsideFloor(room, rect) && !near.some((b) => rectsOverlap(ring, b)) && !under.some((b) => rectsOverlap(rect, b));
  });
}
