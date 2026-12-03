// O18 NEVER STUCK ON A SEAT: a seat next to a shut pocket (the old Grand Hotel lounge), every seat of every seatable piece in a hotel room,
// and a property test on random grids: from any spot, any move input walks out to a cell the door reaches.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { AVATAR_START_FROM_BOTTOM, BUILD_CELL } from './config.ts';
import { FURNITURE_TYPES, canPlace, poseAtCell, roomBlockers } from './furniture.ts';
import { buildNavGrid, cellAt, findPath, type NavGrid } from './nav.ts';
import { createRoom, doorX, doorY } from './room.ts';
import { planSit, seatSpots } from './seats.ts';
import { anchorReach, safeStandSpot, walkPathSafe } from './standUp.ts';
import type { FurnitureItem, Point } from './types.ts';

/** A grid from rows of '#' (blocked) and '.' (free). */
function gridOf(rows: string[]): NavGrid {
  return { cols: rows[0]!.length, rows: rows.length, cell: BUILD_CELL, blocked: rows.join('').split('').map((ch) => ch === '#') };
}
const at = (c: number, r: number): Point => ({ x: (c + 0.5) * BUILD_CELL, y: (r + 0.5) * BUILD_CELL });
const idx = (g: NavGrid, p: Point): number => {
  const { c, r } = cellAt(g, p);
  return r * g.cols + c;
};
const last = (p: Point[]): Point => p[p.length - 1]!;

// The Grand Hotel lounge before the fix (cols 0-2, rows 3-5): two facing sofas, the cask table between, the wall on the left. Cell (0,4) is
// free but shut in: the nearest free cell to the seat at (0,3).
const LOUNGE = gridOf([
  '......',
  '......',
  '......',
  '###...',
  '.#....',
  '###...',
  '......',
]);
const DOOR = at(5, 6);
/** The sofa seat as the lobby had it (x 28, y 114): low in its cell, so the pocket below is its nearest free cell. */
const SEAT: Point = { x: 28, y: 114 };

describe('O18 stand up from a seat next to a shut pocket', () => {
  it('reproduces the bug: findPath from the seat leaves by the pocket and every walk fails', () => {
    expect(findPath(LOUNGE, SEAT, at(5, 1))).toBeNull();
    expect(findPath(LOUNGE, SEAT, DOOR)).toBeNull();
  });

  it('walkPathSafe stands up on a cell the door reaches and walks on', () => {
    const reach = anchorReach(LOUNGE, DOOR)!;
    for (const to of [at(5, 1), DOOR, at(0, 0), at(3, 4)]) {
      const p = walkPathSafe(LOUNGE, SEAT, to, DOOR);
      expect(p, `to ${to.x},${to.y}`).not.toBeNull();
      expect(p![0]).toEqual(SEAT);
      for (const q of p!.slice(1)) expect(reach[idx(LOUNGE, q)], `${q.x},${q.y}`).toBe(true);
      expect(last(p!)).toEqual(to);
    }
  });

  it('a stick goal into the pocket (or onto the table) ends next to it, never inside', () => {
    const reach = anchorReach(LOUNGE, DOOR)!;
    for (const to of [at(0, 4), at(1, 4)]) {
      const p = walkPathSafe(LOUNGE, SEAT, to, DOOR)!;
      expect(p).not.toBeNull();
      expect(reach[idx(LOUNGE, last(p))]).toBe(true);
    }
  });

  it('standing in the pocket: a walk out leaves it; the stand-up spot is never the pocket', () => {
    expect(safeStandSpot(LOUNGE, SEAT, DOOR)).not.toEqual(at(0, 4));
    expect(safeStandSpot(LOUNGE, at(0, 4), DOOR)).not.toEqual(at(0, 4));
    const p = walkPathSafe(LOUNGE, at(0, 4), at(5, 1), DOOR);
    expect(p && last(p)).toEqual(at(5, 1));
  });

  it('a free spot walks exactly as findPath (normal walks unchanged)', () => {
    for (const [from, to] of [[at(4, 4), at(0, 0)], [DOOR, at(3, 0)], [at(3, 2), at(0, 4)]] as const) {
      expect(walkPathSafe(LOUNGE, from, to, DOOR)).toEqual(findPath(LOUNGE, from, to));
    }
  });
});

describe('O18 every seat of every seatable piece in a hotel room has a way out', () => {
  it('sits from the door, then stands up to a cell the door reaches and walks back to the door', () => {
    const room = createRoom(1, 'hotel', 1, 1);
    const door = { x: doorX(room), y: doorY(room) - AVATAR_START_FROM_BOTTOM };
    const cols = room.w / BUILD_CELL;
    const rows = room.h / BUILD_CELL;
    let checked = 0;
    // Against the back wall, in a corner, in the middle, by a side wall (a full sweep of every cell takes 30 s).
    const spots = [[0, 0], [1, 1], [Math.floor(cols / 2), Math.floor(rows / 2)], [cols - 2, 0], [0, Math.floor(rows / 2)], [cols - 3, rows - 4]] as const;
    for (const type of FURNITURE_TYPES) {
      if (type.seats.length === 0 || type.wall || type.onSurface) continue;
      for (const facing of type.facings) {
        for (const [c, r] of spots) {
          {
            const pose = poseAtCell(type, facing, c, r);
            if (!canPlace(room, [], type, pose.x, pose.y, facing)) continue;
            const item: FurnitureItem = { uid: 1, typeId: type.id, ownerId: 0, roomId: room.id, x: pose.x, y: pose.y, facing, onItemUid: null };
            const grid = buildNavGrid(room, roomBlockers(room, [item]));
            const reach = anchorReach(grid, door)!;
            for (const seat of seatSpots(item, type)) {
              if (!planSit(grid, door, item, type, seat, [])) continue;
              const out = walkPathSafe(grid, seat, door, door);
              expect(out, `${type.id} ${facing} at ${c},${r}`).not.toBeNull();
              expect(reach[idx(grid, safeStandSpot(grid, seat, door))], `${type.id} ${facing} at ${c},${r}`).toBe(true);
              checked++;
            }
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(50);
  });
});

describe('O18 property: no spot is ever stuck', () => {
  it('from any cell, blocked or free, a walk to any cell the door reaches succeeds and stays on cells the door reaches', () => {
    const W = 7;
    const H = 6;
    fc.assert(
      fc.property(fc.array(fc.boolean(), { minLength: W * H, maxLength: W * H }), fc.nat(W * H - 1), fc.nat(W * H - 1), (cells, a, b) => {
        const blocked = cells.map((x, i) => x && i !== W * H - 1); // the door cell (bottom right) stays free
        const g: NavGrid = { cols: W, rows: H, cell: BUILD_CELL, blocked };
        const door = at(W - 1, H - 1);
        const reach = anchorReach(g, door)!;
        const from = at(a % W, Math.floor(a / W));
        if (!reach[b]) return;
        const to = at(b % W, Math.floor(b / W));
        const p = walkPathSafe(g, from, to, door);
        expect(p).not.toBeNull();
        expect(last(p!)).toEqual(to);
        if (!reach[a]) for (const q of p!.slice(1)) expect(reach[idx(g, q)]).toBe(true);
      }),
      { numRuns: 300 },
    );
  });
});
