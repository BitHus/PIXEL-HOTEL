import { describe, expect, it } from 'vitest';
import { BUILD_CELL, squareArrival, squareRoom, squareScene } from '@pixel-hotel/shared';
import { U } from '../kit.ts';
import { arrivalKeepsZoom, arrivalPoints } from './arrivalView.ts';

describe('square arrival view (FIXLIST tester 3 Dec evening #7)', () => {
  const room = squareRoom();
  const at = squareArrival();

  it('frames the fountain, two stalls and the avatar, and keeps that zoom', () => {
    const pts = arrivalPoints(room, at)!;
    expect(pts).not.toBeNull();
    const well = squareScene().items.find((i) => i.typeId === 'square_fountain')!;
    const xs = pts.map((p) => p.x);
    const zs = pts.map((p) => p.z);
    // The fountain is inside the box.
    expect(Math.min(...zs)).toBeLessThanOrEqual(well.y / U - (4 * BUILD_CELL) / U);
    // Wider than a close avatar box: at least two stall widths across.
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan((6 * BUILD_CELL) / U);
    // The avatar is inside the box.
    expect(Math.min(...zs)).toBeLessThan(at.y / U);
    expect(Math.max(...zs)).toBeGreaterThan(at.y / U);
    expect(arrivalKeepsZoom(room)).toBe(true);
  });

  it('other rooms keep the phone zoom-in', () => {
    expect(arrivalKeepsZoom({ ...room, id: 1 })).toBe(false);
  });
});
