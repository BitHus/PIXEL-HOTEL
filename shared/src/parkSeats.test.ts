import { describe, expect, it } from 'vitest';
import { BUILD_CELL } from './config.ts';
import { cellAt, findPath, isCellFree } from './nav.ts';
import { buildWalkGrid } from './navHeights.ts';
import { benchSeats, parkBenches, parkSeatPx, parkSeats, yawFacing } from './parkSeats.ts';
import { createRoom } from './room.ts';
import { parkArrival } from './townPark.ts';

const room = createRoom(7, 'lakeside', 1, 1);
const W = room.w / BUILD_CELL;
const H = room.h / BUILD_CELL;

describe('park seats (L2e S2, shared for the live park)', () => {
  it('five benches, two seats each, in bench order', () => {
    const seats = parkSeats(W, H);
    expect(parkBenches(W, H)).toHaveLength(5);
    expect(seats).toHaveLength(10);
    seats.forEach((s, i) => expect(s.bench).toBe(Math.floor(i / 2)));
    expect(seats.slice(0, 2)).toEqual(benchSeats(parkBenches(W, H)[0]!, 0));
  });

  it('every seat lies OFF the walk grid and its stand cell is free and reachable from the park arrival', () => {
    const grid = buildWalkGrid(room, []);
    const from = parkArrival(room);
    for (const s of parkSeats(W, H).map(parkSeatPx)) {
      const seatCell = cellAt(grid, s);
      const inside = s.x >= 0 && s.y >= 0 && s.x < room.w && s.y < room.h;
      expect(inside && isCellFree(grid, seatCell.c, seatCell.r)).toBe(false);
      const c = cellAt(grid, s.stand);
      expect(isCellFree(grid, c.c, c.r)).toBe(true);
      const p = findPath(grid, from, s.stand);
      expect(p).not.toBeNull();
      const end = p![p!.length - 1]!;
      expect(Math.hypot(end.x - s.stand.x, end.y - s.stand.y)).toBeLessThan(1);
    }
  });

  it('a bench yaw maps to the game facing (0 down, PI up, PI/2 right)', () => {
    expect(yawFacing(0)).toBe('down');
    expect(yawFacing(Math.PI)).toBe('up');
    expect(yawFacing(Math.PI / 2)).toBe('right');
    expect(yawFacing(-Math.PI / 2)).toBe('left');
  });
});
