// T18-1 + fix/first-view 18 Dec: after a turn, a compass reset or a stop in a small room the view slides to show the most floor, the
// avatar kept in the middle of the free area; no clear gain = no move.
import { describe, expect, it } from 'vitest';
import { arrivalShift, balancedCover, emptyEnds, floorCoverage, LOW_THIRD_WEIGHT, lowThird, roomCover } from './arrivalFrame.ts';
import { convexHull, SETTLE_MIN_GAIN, SETTLE_SIDE_SHARE, SETTLE_TOP_SHARE, settleApplies, settleShift } from './viewSettle.ts';

// A 412 x 915 phone: free area under the top bar, above hotbar + corner stack; fill runs down to the hotbar.
const free = { x: 12, y: 104, w: 388, h: 559 };
const fill = { ...free, h: 915 - 104 - 84 };
/** A floor diamond centred on (cx, cy), half-width hw, half-height hh. */
const diamond = (cx: number, cy: number, hw: number, hh: number) => [
  { x: cx, y: cy - hh },
  { x: cx + hw, y: cy },
  { x: cx, y: cy + hh },
  { x: cx - hw, y: cy },
];
const box = (x: number, y: number) => ({ x0: x - 20, x1: x + 20, y0: y - 60, y1: y });

describe('settleShift', () => {
  it('slides a room pushed up and left back down over the empty lower third, the avatar kept in the middle', () => {
    // The tester's picture: the floor ends at y 570, the lowest third empty; the avatar stands at the room's left.
    const floor = diamond(250, 300, 420, 270);
    const av = box(120, 390);
    const s = settleShift(free, fill, floor, av);
    expect(s).not.toBeNull();
    const dx = s?.dx ?? 0;
    const dy = s?.dy ?? 0;
    expect(dy).toBeGreaterThan(0);
    expect(floorCoverage(floor, lowThird(fill), dx, dy)).toBeGreaterThan(floorCoverage(floor, lowThird(fill), 0, 0) + 0.3);
    // The avatar's box stays inside the middle part of the free area.
    expect(av.x0 + dx).toBeGreaterThanOrEqual(free.x + free.w * SETTLE_SIDE_SHARE - 1e-6);
    expect(av.x1 + dx).toBeLessThanOrEqual(free.x + free.w * (1 - SETTLE_SIDE_SHARE) + 1e-6);
    expect(av.y0 + dy).toBeGreaterThanOrEqual(free.y + free.h * SETTLE_TOP_SHARE - 1e-6);
    expect(av.y1 + dy).toBeLessThanOrEqual(free.y + free.h * (1 - SETTLE_TOP_SHARE) + 1e-6);
  });
  it('leaves a view alone when the floor already fills the screen', () => {
    expect(settleShift(free, fill, diamond(206, 460, 900, 700), box(206, 420))).toBeNull();
  });
  it('never moves a centred avatar for a small gain', () => {
    for (const [cx, cy] of [[206, 420], [220, 470], [190, 400], [240, 500]] as const) {
      const floor = diamond(cx, cy, 600, 420);
      const s = settleShift(free, fill, floor, box(206, 420));
      if (s) expect(balancedCover(floor, fill, s.dx, s.dy) - balancedCover(floor, fill, 0, 0)).toBeGreaterThanOrEqual(SETTLE_MIN_GAIN);
    }
  });
  it('brings an avatar left at the screen edge by a turn back into the middle', () => {
    const av = box(40, 420);
    const s = settleShift(free, fill, diamond(206, 460, 900, 700), av);
    expect(s).not.toBeNull();
    expect(av.x0 + (s?.dx ?? 0)).toBeGreaterThanOrEqual(free.x + free.w * SETTLE_SIDE_SHARE - 1e-6);
  });
  it('TAVERN VIEW 22 DEC: a turned view slides to bring the bar line on screen, the avatar still in', () => {
    const av = box(206, 420);
    const bar = [{ x: -60, y: 400 }, { x: 60, y: 430 }];
    const big = diamond(206, 460, 900, 700);
    expect(settleShift(free, fill, big, av)).toBeNull();
    const s = settleShift(free, fill, big, av, bar);
    expect(s).not.toBeNull();
    for (const p of bar) expect(p.x + (s?.dx ?? 0)).toBeGreaterThanOrEqual(free.x);
    expect(av.x1 + (s?.dx ?? 0)).toBeLessThanOrEqual(free.x + free.w);
  });
  it('needs a floor polygon', () => {
    expect(settleShift(free, fill, [], box(200, 400))).toBeNull();
  });
  it('PHONE VIEW 20 DEC: a wide tavern slab pushed low under empty sky (avatar at the back) comes up to the middle of the band', () => {
    // The 412 x 915 picture after a walk to the brewing barrel: the room wider than the screen, its visible band from about y 495 down
    // past the fill's bottom, the avatar just under the back wall.
    const floor = [{ x: -214, y: 607 }, { x: 164, y: 419 }, { x: 588, y: 631 }, { x: 588, y: 689 }, { x: 211, y: 878 }, { x: -214, y: 665 }];
    const av = { x0: 136, y0: 458, x1: 203, y1: 549 };
    const before = emptyEnds(floor, fill, 0, 0);
    expect(before.top).toBeGreaterThan(0.4);
    const s = settleShift(free, fill, floor, av);
    expect(s).not.toBeNull();
    const after = emptyEnds(floor, fill, s?.dx ?? 0, s?.dy ?? 0);
    expect(s?.dy ?? 0).toBeLessThan(-80);
    expect(Math.abs(after.top - after.bottom)).toBeLessThan(Math.abs(before.top - before.bottom) - 0.2);
    // The avatar stays in the middle part of the free area.
    expect(av.y0 + (s?.dy ?? 0)).toBeGreaterThanOrEqual(free.y + free.h * SETTLE_TOP_SHARE - 1e-6);
  });
});

describe('emptyEnds (PHONE VIEW 20 DEC)', () => {
  it('measures the empty rows above and below the room', () => {
    const slab = [{ x: -50, y: 400 }, { x: 500, y: 400 }, { x: 500, y: 600 }, { x: -50, y: 600 }];
    const e = emptyEnds(slab, fill, 0, 0);
    expect(e.top).toBeCloseTo((400 - fill.y) / fill.h, 1);
    expect(e.bottom).toBeCloseTo((fill.y + fill.h - 600) / fill.h, 1);
    expect(emptyEnds([], fill, 0, 0)).toEqual({ top: 0.5, bottom: 0.5 });
  });
  it('a centred slab scores higher than the same slab pushed down', () => {
    const slab = [{ x: -50, y: 0 }, { x: 500, y: 0 }, { x: 500, y: 300 }, { x: -50, y: 300 }];
    const mid = fill.y + fill.h / 2 - 150;
    expect(balancedCover(slab, fill, 0, mid)).toBeGreaterThan(balancedCover(slab, fill, 0, fill.y + fill.h - 300));
  });
});

describe('settleApplies', () => {
  it('small rooms settle, big places (square, land) never', () => {
    expect(settleApplies({ w: 18, d: 16 }, 20)).toBe(true);
    expect(settleApplies({ w: 200, d: 200 }, 20)).toBe(false);
  });
});

describe('convexHull (the room box outline: floor + walls)', () => {
  it('keeps the outer corners of a raised floor and drops the inner ones', () => {
    const floor = diamond(200, 400, 100, 50);
    const raised = floor.map((p) => ({ x: p.x, y: p.y - 40 }));
    const hull = convexHull([...floor, ...raised]);
    expect(hull).toHaveLength(6);
    // The floor's bottom corner and the raised top corner are in; the floor's top corner (behind the wall) is not.
    expect(hull).toContainEqual({ x: 200, y: 450 });
    expect(hull).toContainEqual({ x: 200, y: 310 });
    expect(hull).not.toContainEqual({ x: 200, y: 350 });
  });
});

describe('arrival bottom weight (LOW_THIRD_WEIGHT)', () => {
  it('a room that fits is slid down so its floor fills the lowest third, not left high with empty ground under it', () => {
    // The whole floor fits: plain coverage is the same for every slide that keeps it on screen.
    const floor = diamond(206, 300, 190, 140);
    expect(floorCoverage(floor, fill, 0, 0)).toBeCloseTo(floorCoverage(floor, fill, 0, 300), 1);
    expect(roomCover(floor, fill, 0, 300, LOW_THIRD_WEIGHT)).toBeGreaterThan(roomCover(floor, fill, 0, 0, LOW_THIRD_WEIGHT));
  });
  it('the arrival search slides such a room down with the weight, and keeps the old pick without it', () => {
    const floor = diamond(206, 300, 190, 140);
    const av = box(206, 330);
    const plain = arrivalShift(free, floor, [], av, fill);
    const low = arrivalShift(free, floor, [], av, fill, LOW_THIRD_WEIGHT);
    expect(low.dy).toBeGreaterThan(plain.dy + 50);
    expect(av.y1 + low.dy).toBeLessThanOrEqual(free.y + free.h + 1e-6);
  });
});
