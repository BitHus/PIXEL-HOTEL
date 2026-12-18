// T18-1 + fix/first-view 18 Dec: after a turn, a compass reset or a stop in a small room the view slides to show the most floor, the
// avatar kept in the middle of the free area; no clear gain = no move.
import { describe, expect, it } from 'vitest';
import { arrivalShift, floorCoverage, LOW_THIRD_WEIGHT, lowThird, roomCover } from './arrivalFrame.ts';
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
      if (s) expect(roomCover(floor, fill, s.dx, s.dy, LOW_THIRD_WEIGHT) - roomCover(floor, fill, 0, 0, LOW_THIRD_WEIGHT)).toBeGreaterThanOrEqual(SETTLE_MIN_GAIN);
    }
  });
  it('brings an avatar left at the screen edge by a turn back into the middle', () => {
    const av = box(40, 420);
    const s = settleShift(free, fill, diamond(206, 460, 900, 700), av);
    expect(s).not.toBeNull();
    expect(av.x0 + (s?.dx ?? 0)).toBeGreaterThanOrEqual(free.x + free.w * SETTLE_SIDE_SHARE - 1e-6);
  });
  it('needs a floor polygon', () => {
    expect(settleShift(free, fill, [], box(200, 400))).toBeNull();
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
