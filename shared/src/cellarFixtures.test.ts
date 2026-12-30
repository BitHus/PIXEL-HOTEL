import { describe, expect, it } from 'vitest';
import { cellarCaskBeds, cellarFixtures as allFixtures } from './cellarFixtures.ts';
import { cellarLoamCells } from './farm.ts';
import { canPlace, getFurnitureType } from './furniture.ts';
import { innDoorSpots } from './innDoors.ts';
import { cellAt, isCellFree, reachableCells } from './nav.ts';
import { buildWalkGrid } from './navHeights.ts';
import { createRoom, rectsOverlap } from './room.ts';
import type { FurnitureItem } from './types.ts';

const room = createRoom(5, 'cellar', 1, 1);
/** The working scenery; the cask beds under the arches have their own test. */
const cellarFixtures = (r: typeof room, items: readonly FurnitureItem[]) => allFixtures(r, items).filter((f) => f.id !== 'cask_bed');
const put = (typeId: string, x: number, y: number): FurnitureItem => ({ uid: 9, typeId, x: x * 32, y: y * 32, facing: 'down', roomId: 5, onItemUid: null }) as FurnitureItem;

describe('the cellar scenery', () => {
  it('leaves the stores of a new cellar where they are, and stands beside them', () => {
    const stores = [put('keg_rack', 4, 1), put('barrel', 0.5, 1), put('barrel', 15.5, 11), put('crate', 15.5, 12), put('barrel', 14.5, 12)].map((i, uid) => ({ ...i, uid }));
    expect(cellarFixtures(room, stores)).toHaveLength(4);
  });

  it('stands in every cellar and in no other room, off the loam and the stair', () => {
    for (const level of [1, 2, 3] as const) {
      const r = createRoom(5, 'cellar', level, 1);
      const all = cellarFixtures(r, []);
      expect(all.map((f) => f.id)).toEqual(['malting_floor', 'fermenting_vat', 'wine_press', 'great_casks']);
      for (const f of all) {
        for (const { c, r: row } of cellarLoamCells(r)) expect(rectsOverlap(f.rect, { x: c * 32, y: row * 32, w: 32, h: 32 })).toBe(false);
        for (const d of innDoorSpots(r)) expect(rectsOverlap(f.rect, d.spot)).toBe(false);
      }
    }
    expect(cellarFixtures(createRoom(6, 'hotel', 1, 1), [])).toEqual([]);
  });

  it('blocks walking, and every free cell can still be reached from the stair', () => {
    const grid = buildWalkGrid(room, []);
    for (const f of cellarFixtures(room, [])) expect(isCellFree(grid, f.rect.x / 32, f.rect.y / 32)).toBe(false);
    const s = innDoorSpots(room)[0]!.spot;
    const from = cellAt(grid, { x: s.x + s.w / 2, y: s.y + s.h / 2 });
    const reach = reachableCells(grid, from.r * grid.cols + from.c);
    grid.blocked.forEach((b, i) => { if (!b) expect(reach[i], `cell ${i}`).toBe(true); });
  });

  it('gives way to what the player puts down, and never refuses it a place', () => {
    const crate = getFurnitureType('crate');
    expect(canPlace(room, [], crate, 6.5 * 32, 7 * 32, 'down')).toBe(true);
    expect(cellarFixtures(room, [put('crate', 6.5, 7)]).map((f) => f.id)).toEqual(['fermenting_vat', 'wine_press', 'great_casks']); // on it
    expect(cellarFixtures(room, [put('crate', 4.5, 7)]).map((f) => f.id)).toEqual(['fermenting_vat', 'wine_press', 'great_casks']); // beside it: the way stays free
    expect(cellarFixtures(room, [put('crate', 0.5, 2)])).toHaveLength(4);
    expect(cellarFixtures({ ...room, blocks: { '11,6': [{ id: 'stone_block' }] } } as unknown as typeof room, []).map((f) => f.id)).toEqual(['malting_floor', 'wine_press', 'great_casks']);
  });

  it('SAVE 92: a bed waits under every open arch, one goes when a cask stands on it, you walk over the rest', () => {
    for (const level of [1, 2, 3] as const) {
      const r = { ...createRoom(5, 'cellar', level, 1), planV: 4 as const };
      const beds = allFixtures(r, []);
      expect(beds.every((f) => f.id === 'cask_bed')).toBe(true); // a cellar that began run down has nothing else
      expect(beds).toHaveLength(cellarCaskBeds(r).length);
      expect(beds.length).toBeGreaterThanOrEqual([10, 9, 9][level - 1]!); // room for the casks of its level
      const grid = buildWalkGrid(r, []);
      const cask = getFurnitureType('cellar_cask');
      for (const f of beds) {
        const [c, row] = [f.rect.x / 32, f.rect.y / 32];
        expect(isCellFree(grid, c, row)).toBe(true);
        expect(canPlace(r, [], cask, f.rect.x + 16, f.rect.y + 32, 'down')).toBe(true);
        expect(allFixtures(r, [put('cellar_cask', c + 0.5, row + 1)])).toHaveLength(beds.length - 1);
      }
    }
  });
});
