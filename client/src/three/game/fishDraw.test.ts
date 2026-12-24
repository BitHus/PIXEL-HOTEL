import { describe, expect, it } from 'vitest';
import { fishPlace, REEL, TUBE, WINDOW } from './fishDraw.ts';

describe('the fishing box', () => {
  it('lies whole on a phone, over the thumb, with a crank and a window of at least 44 px', () => {
    for (const [w, h] of [[360, 780], [320, 568], [414, 896], [600, 900]] as const) {
      const p = fishPlace(w, h);
      expect(p.full).toBe(true);
      const x = (u: number): number => (u - p.ux) * p.k;
      const y = (u: number): number => (u - p.uy) * p.k;
      expect(x(34)).toBeGreaterThanOrEqual(0);
      expect(x(992)).toBeLessThanOrEqual(w);
      expect(y(1420)).toBeLessThanOrEqual(h - 44);
      expect(y(842)).toBeGreaterThan(h * 0.45); // the pond has the upper half
      expect(REEL.r * 2 * p.k).toBeGreaterThanOrEqual(44);
      expect(WINDOW[3] * p.k).toBeGreaterThanOrEqual(44);
    }
  });
  it('is a framed picture on a wide screen, beside the angler in the world', () => {
    for (const [w, h] of [[1280, 800], [1920, 1080], [780, 360]] as const) {
      const p = fishPlace(w, h);
      expect(p.full).toBe(false);
      expect(p.x).toBeGreaterThan(w * 0.4);
      expect(p.x + p.w).toBeLessThanOrEqual(w - 80);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y + p.h).toBeLessThanOrEqual(h);
      expect((1420 - p.uy) * p.k).toBeLessThanOrEqual(p.h);
    }
  });
  it('the parts of the meter do not overlap each other', () => {
    expect(WINDOW[1] + WINDOW[3]).toBeLessThan(TUBE[1]);
    expect(WINDOW[0] + WINDOW[2]).toBeLessThan(REEL.x - REEL.r);
  });
});
