import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { arrivalShift, arrivalZoom, floorCoverage, insideConvex, interestShare, screenBox } from './arrivalFrame.ts';

// A 412 x 915 phone: the free area below the top bar (104) and above the hotbar + corner stack (84 + 168).
const FREE = { x: 12, y: 104, w: 388, h: 559 };
const box = (x0: number, y0: number, x1: number, y1: number) => ({ x0, y0, x1, y1 });
/** The own hotel room as measured at 412 x 915, zoom 1.05, the usual yaw (a diamond; the door on the front-left side). */
const HOTEL_FLOOR = [{ x: 315, y: -48 }, { x: 1189, y: 388 }, { x: 606, y: 679 }, { x: -267, y: 243 }];
const HOTEL_AVATAR = box(176, 373, 236, 463);

describe('arrival frame (LF4 / LF14 / LF17)', () => {
  it('screenBox: the bounds of the points, null for none', () => {
    expect(screenBox([])).toBeNull();
    expect(screenBox([{ x: 3, y: 9 }, { x: -1, y: 4 }])).toEqual(box(-1, 4, 3, 9));
  });

  it('insideConvex: either winding, edges count, outside is out', () => {
    const sq = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }];
    expect(insideConvex(sq, { x: 5, y: 5 })).toBe(true);
    expect(insideConvex([...sq].reverse(), { x: 5, y: 5 })).toBe(true);
    expect(insideConvex(sq, { x: 10, y: 5 })).toBe(true);
    expect(insideConvex(sq, { x: 11, y: 5 })).toBe(false);
  });

  it('coverage and interest share', () => {
    const big = [{ x: -1e4, y: -1e4 }, { x: 1e4, y: -1e4 }, { x: 1e4, y: 1e4 }, { x: -1e4, y: 1e4 }];
    expect(floorCoverage(big, FREE, 0, 0)).toBe(1);
    expect(floorCoverage(big, FREE, 2e4, 0)).toBe(0);
    expect(interestShare([{ x: 20, y: 200 }, { x: 900, y: 200 }], FREE, 0, 0)).toBe(0.5);
    expect(interestShare([], FREE, 0, 0)).toBe(1);
  });

  it('the hotel on a phone: the doormat arrival fills much more of the free area with floor, the avatar stays in', () => {
    const before = floorCoverage(HOTEL_FLOOR, FREE, 0, 0);
    const s = arrivalShift(FREE, HOTEL_FLOOR, [], HOTEL_AVATAR);
    const after = floorCoverage(HOTEL_FLOOR, FREE, s.dx, s.dy);
    expect(before).toBeLessThan(0.75);
    expect(after).toBeGreaterThan(before + 0.15);
    expect(HOTEL_AVATAR.x0 + s.dx).toBeGreaterThanOrEqual(FREE.x - 1e-9);
    expect(HOTEL_AVATAR.x1 + s.dx).toBeLessThanOrEqual(FREE.x + FREE.w + 1e-9);
    expect(HOTEL_AVATAR.y0 + s.dy).toBeGreaterThanOrEqual(FREE.y - 1e-9);
    expect(HOTEL_AVATAR.y1 + s.dy).toBeLessThanOrEqual(FREE.y + FREE.h + 1e-9);
  });

  it('a fill rect down to the hotbar covers the band beside the corner stack too, the avatar still in the free area', () => {
    const fill = { ...FREE, h: 915 - 104 - 84 };
    const s = arrivalShift(FREE, HOTEL_FLOOR, [], HOTEL_AVATAR, fill);
    const plain = arrivalShift(FREE, HOTEL_FLOOR, [], HOTEL_AVATAR);
    expect(floorCoverage(HOTEL_FLOOR, fill, s.dx, s.dy)).toBeGreaterThanOrEqual(floorCoverage(HOTEL_FLOOR, fill, plain.dx, plain.dy));
    expect(HOTEL_AVATAR.y1 + s.dy).toBeLessThanOrEqual(FREE.y + FREE.h + 1e-9);
  });

  it('a floor that covers everything keeps the plain interest-centred framing', () => {
    const big = [{ x: -1e4, y: -1e4 }, { x: 1e4, y: -1e4 }, { x: 1e4, y: 1e4 }, { x: -1e4, y: 1e4 }];
    const interest = [{ x: 150, y: 250 }, { x: 250, y: 350 }];
    expect(arrivalShift(FREE, big, interest, box(190, 300, 210, 340))).toEqual({ dx: 206 - 200, dy: 383.5 - 300 });
  });

  it('property: the avatar always ends inside the free area when it fits', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -800, max: 800 }), fc.integer({ min: -800, max: 800 }), fc.integer({ min: 50, max: 1500 }),
        fc.integer({ min: -600, max: 1000 }), fc.integer({ min: -600, max: 1200 }),
        (fx, fy, r, ax, ay) => {
          const floor = [{ x: fx, y: fy - r / 2 }, { x: fx + r, y: fy }, { x: fx, y: fy + r / 2 }, { x: fx - r, y: fy }];
          const a = box(ax, ay, ax + 60, ay + 90);
          const s = arrivalShift(FREE, floor, [{ x: fx, y: fy }], a);
          const eps = 1e-6;
          return a.x0 + s.dx >= FREE.x - eps && a.x1 + s.dx <= FREE.x + FREE.w + eps && a.y0 + s.dy >= FREE.y - eps && a.y1 + s.dy <= FREE.y + FREE.h + eps;
        },
      ),
      { numRuns: 60 },
    );
  });

  it('zoom: a phone never sits below its floor; the cap holds otherwise', () => {
    expect(arrivalZoom(true, 0.6, 1.05, 1.05)).toBe(1.05);
    expect(arrivalZoom(true, 2, 1.3, 1.05)).toBe(1.3);
    expect(arrivalZoom(false, 0.6, 1, 1.05)).toBe(0.6);
    expect(arrivalZoom(false, 2, 1, 1.05)).toBe(1);
  });
});
