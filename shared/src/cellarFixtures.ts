// THE CELLAR'S OWN PIECES (24 Dec, owner's sheet kelder): the malting floor, the fermenting vat, the wine press and the
// two great ageing casks (taller than a doll, against the east wall) that fill the vault. SCENERY: no item, no save, no price, no work. They always give way: one that would touch or hem in what the player put down (a
// block, a plant, a piece within one cell of it) is simply not there. So a ring of free cells (up to
// the wall) lies round each one and no way is ever shut.
// Placement rules do not know them (furniture.ts canPlace): the player may build anywhere, the scenery steps aside. Pure.
import { BUILD_CELL } from './config.ts';
import { footprintRect, getFurnitureType, type FurnitureLookup } from './furniture.ts';
import { blockRects, loamOf, rectInsideFloor, rectsOverlap, type Room } from './room.ts';
import type { FurnitureItem, Rect } from './types.ts';

export type CellarFixtureId = 'malting_floor' | 'fermenting_vat' | 'wine_press' | 'great_casks' | 'cask_bed';
export interface CellarFixture {
  id: CellarFixtureId;
  /** Its cells, in px. */
  rect: Rect;
}

/** [id, column, row, columns, rows] in the 16 x 12 cellar (SAVE 92). */
const SPOTS: readonly (readonly [CellarFixtureId, number, number, number, number])[] = [
  ['malting_floor', 5, 6, 3, 2],
  ['fermenting_vat', 10, 5, 2, 2],
  ['wine_press', 12, 8, 1, 1],
  ['great_casks', 14, 3, 2, 3],
];

/**
 * THE CASK NICHES (SAVE 92, owner's drawing groter-kelder): under each open arch of the vault two low beds of oak wait, one cell each, for a cask (or both for
 * a keg rack). They show the player where casks belong; each is gone as soon as something stands on it. Flat: you walk over them (navHeights.ts leaves them out).
 * [column, row] of the first of the two, and whether the pair lies along the back wall. By cellar level: a great cask on show takes a back niche.
 */
const BACK_BEDS = [[4, 7, 10], [4, 7], [4]] as const;
/** The middles of the four arches of a cellar with planV 4 (cells along the back wall). */
export const VAULT_ARCHES = [4.5, 7.5, 10.5, 13.5] as const;
const EAST_BEDS = [3, 6, 9] as const;
const WEST_BEDS = [9] as const;
export function cellarCaskBeds(room: Pick<Room, 'kind' | 'w' | 'h' | 'level' | 'planV'>): [number, number][] {
  if (room.kind !== 'cellar' || room.w < 16 * BUILD_CELL || room.h < 12 * BUILD_CELL) return [];
  // The vault of the drawing: four big arches in the back wall, a big cask in the middle of each.
  if (room.planV === 4) return VAULT_ARCHES.map((x): [number, number] => [x - 0.5, 0]);
  const east = room.w / BUILD_CELL - 1;
  return [
    ...BACK_BEDS[room.level - 1]!.flatMap((c): [number, number][] => [[c, 0], [c + 1, 0]]),
    ...EAST_BEDS.flatMap((r): [number, number][] => [[east, r], [east, r + 1]]),
    ...WEST_BEDS.flatMap((r): [number, number][] => [[0, r], [0, r + 1]]),
  ];
}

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
  // A cellar that began run down (planV 4) starts empty: its player fills it. The older ones keep the working vault.
  const stand = (room.planV === 4 ? [] : SPOTS).map(([id, c, r, w, h]): CellarFixture => ({ id, rect: { x: c * U, y: r * U, w: w * U, h: h * U } })).filter(({ rect }) => {
    const ring = { x: rect.x - U, y: rect.y - U, w: rect.w + 2 * U, h: rect.h + 2 * U };
    return rectInsideFloor(room, rect) && !near.some((b) => rectsOverlap(ring, b)) && !under.some((b) => rectsOverlap(rect, b));
  });
  const taken = [...near, ...under, ...stand.map((f) => f.rect), ...loamOf(room).map(([c, r]) => ({ x: c * U, y: r * U, w: U, h: U }))];
  const beds = cellarCaskBeds(room).map(([c, r]): CellarFixture => ({ id: 'cask_bed', rect: { x: c * U, y: r * U, w: U, h: U } }));
  return [...stand, ...beds.filter(({ rect }) => rectInsideFloor(room, rect) && !taken.some((b) => rectsOverlap(rect, b)))];
}
