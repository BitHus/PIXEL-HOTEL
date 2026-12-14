// SQ2: the guide's edge arrow shows for a world target off the screen AND for one hidden under the top bar or the bottom HUD band.
import { describe, expect, it } from 'vitest';
import { EDGE_CLAMP_BOTTOM, EDGE_CLAMP_TOP, EDGE_SIDE, edgeOff, edgeSpot, ringSize } from './guidePointer.ts';

describe('guide pointer edge test (SQ2)', () => {
  const W = 412;
  const H = 915;
  it('on the open screen: no edge arrow', () => {
    expect(edgeOff({ x: 200, y: 400 }, W, H)).toBe(false);
    expect(edgeOff({ x: 0, y: 100 }, W, H)).toBe(false);
  });
  it('off any side, or under the HUD bands: the edge arrow', () => {
    expect(edgeOff({ x: -1, y: 400 }, W, H)).toBe(true);
    expect(edgeOff({ x: W + 1, y: 400 }, W, H)).toBe(true);
    expect(edgeOff({ x: 200, y: -50 }, W, H)).toBe(true);
    expect(edgeOff({ x: 200, y: 20 }, W, H)).toBe(true);
    expect(edgeOff({ x: 200, y: H - 10 }, W, H)).toBe(true);
    expect(edgeOff({ x: 200, y: H + 40 }, W, H)).toBe(true);
  });
  it('a layer with no size never claims an edge', () => {
    expect(edgeOff({ x: -5, y: -5 }, 0, 0)).toBe(false);
  });
  it('rings stay touch size', () => {
    expect(ringSize(10, 10)).toEqual({ w: 44, h: 44 });
  });
});

describe('OW-1 edge arrow spot', () => {
  for (const [W, H] of [
    [360, 780],
    [412, 915],
    [1280, 800],
  ] as const) {
    it(`hugs the side it points to, clear of the HUD bands (${W}x${H})`, () => {
      const right = edgeSpot({ x: W + 200, y: H / 2 }, W, H);
      expect(right.x).toBe(W - EDGE_SIDE);
      expect(right.y).toBe(H / 2);
      expect(Math.round(right.rot)).toBe(-90); // points right
      const left = edgeSpot({ x: -300, y: H / 2 }, W, H);
      expect(left.x).toBe(EDGE_SIDE);
      expect(Math.round(left.rot)).toBe(90);
      const up = edgeSpot({ x: W / 2, y: -400 }, W, H);
      expect(up.y).toBe(EDGE_CLAMP_TOP);
      expect(Math.abs(Math.round(up.rot))).toBe(180);
      const down = edgeSpot({ x: W / 2, y: H + 400 }, W, H);
      expect(down.y).toBe(H - EDGE_CLAMP_BOTTOM);
      expect(Math.round(down.rot) + 0).toBe(0);
      for (const s of [right, left, up, down]) {
        expect(s.x).toBeGreaterThanOrEqual(14); // the 28 px disc never leaves the screen
        expect(s.x).toBeLessThanOrEqual(W - 14);
      }
    });
  }
  it('a tiny layer never inverts the clamp', () => {
    const s = edgeSpot({ x: 50, y: 500 }, 100, 200);
    expect(s.y).toBeGreaterThanOrEqual(0);
    expect(s.y).toBeLessThanOrEqual(200);
  });
});

describe('T14-4 the edge arrow keeps off the right button column', () => {
  it('a spot on Catalog (412 wide, column at x 360..404) steps left of the column and still points right', () => {
    const col = { x: 360, y: 300, w: 44, h: 150 };
    const s = edgeSpot({ x: 900, y: 360 }, 412, 915, [col]);
    expect(s.x + 14).toBeLessThanOrEqual(col.x);
    expect(s.y).toBe(360);
    expect(Math.round(s.rot)).toBe(-90);
  });
  it('a spot above or below the column stays at the edge', () => {
    const s = edgeSpot({ x: 900, y: 600 }, 412, 915, [{ x: 360, y: 300, w: 44, h: 150 }]);
    expect(s.x).toBe(412 - EDGE_SIDE);
  });
});
