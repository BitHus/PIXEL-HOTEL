// SQ2: the guide's edge arrow shows for a world target off the screen AND for one hidden under the top bar or the bottom HUD band.
import { describe, expect, it } from 'vitest';
import { edgeOff, ringSize } from './guidePointer.ts';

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
