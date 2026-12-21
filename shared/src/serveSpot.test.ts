import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { findPath, type NavGrid } from './nav.ts';
import { openness, serveStandPoint } from './serveSpot.ts';

/** A grid from rows of text: '#' blocked, '.' free (32 px cells). */
function gridOf(rows: string[]): NavGrid {
  return { cols: rows[0]!.length, rows: rows.length, cell: 32, blocked: rows.flatMap((r) => [...r].map((ch) => ch === '#')) };
}
const at = (c: number, r: number) => ({ x: (c + 0.5) * 32, y: (r + 0.5) * 32 });

// A table (T) with a chair above and below its left end; the pocket P lies between the two chairs, left of the table.
//   col: 0 1 2 3 4 5 6
const ROWS = [
  '.......', // 0
  '.......', // 1
  '..#....', // 2  chair (2,2)
  '..P##..', // 3  pocket (2,3), table (3,3) (4,3)
  '..#....', // 4  chair (2,4)
  '.......', // 5
  '.......', // 6
].map((r) => r.replace('P', '.'));

describe('CR3: the carry never ends wedged between the chairs', () => {
  const g = gridOf(ROWS);
  it('the pocket between two chairs and the table is less open than the floor beside the seat', () => {
    expect(openness(g, 2, 3)).toBeLessThan(openness(g, 1, 2));
  });

  it('serving the guest on the chair (2,2) from the bar side stands on an open cell, not in the pocket', () => {
    const p = serveStandPoint(g, at(2, 2), at(6, 0));
    expect(p).not.toBeNull();
    expect(p).not.toEqual(at(2, 3));
    // Still within reach of the seat.
    expect(Math.hypot(p!.x - at(2, 2).x, p!.y - at(2, 2).y)).toBeLessThanOrEqual(48);
  });

  it('on open floor the avatar stands beside the guest on screen, never on the view line behind or before them (tester 21 Dec)', () => {
    const open = gridOf(Array.from({ length: 7 }, (_, r) => (r === 3 ? '...#...' : '.......')));
    for (const from of [at(0, 0), at(6, 6), at(6, 0), at(0, 6)]) {
      const p = serveStandPoint(open, at(3, 3), from)!;
      expect((p.x - at(3, 3).x) * (p.y - at(3, 3).y)).toBeLessThan(0);
    }
  });

  it('from the stand point a walk to anywhere free is possible (never stuck)', () => {
    const p = serveStandPoint(g, at(2, 4), at(6, 6))!;
    for (const goal of [at(6, 0), at(0, 6), at(5, 3)]) expect(findPath(g, p, goal)).not.toBeNull();
  });

  it('nothing free in reach = null (the caller keeps the seat point)', () => {
    const shut = gridOf(['###', '###', '###']);
    expect(serveStandPoint(shut, at(1, 1), at(1, 1))).toBeNull();
  });

  it('property: the chosen cell is free, reachable from the avatar and within reach of the seat', () => {
    fc.assert(
      fc.property(fc.array(fc.boolean(), { minLength: 49, maxLength: 49 }), fc.integer({ min: 0, max: 48 }), fc.integer({ min: 0, max: 48 }), (cells, s, f) => {
        const grid: NavGrid = { cols: 7, rows: 7, cell: 32, blocked: cells };
        const seat = at(s % 7, Math.floor(s / 7));
        const from = at(f % 7, Math.floor(f / 7));
        const p = serveStandPoint(grid, seat, from);
        if (!p) return;
        const c = Math.floor(p.x / 32);
        const r = Math.floor(p.y / 32);
        expect(grid.blocked[r * 7 + c]).toBe(false);
        expect(Math.hypot(p.x - seat.x, p.y - seat.y)).toBeLessThanOrEqual(48);
        if (!grid.blocked[Math.floor(from.y / 32) * 7 + Math.floor(from.x / 32)]) expect(findPath(grid, from, p)).not.toBeNull();
      }),
    );
  });
});
