import { describe, expect, it } from 'vitest';
import { mugLevel, spill, tapPlace } from './pourDraw.ts';

const band = { bottom: 70, height: 16 };
describe('the drawn tap', () => {
  it('a level in the middle of the green is a full mug, and the foam runs over only above the green', () => {
    expect(mugLevel(0, band)).toBe(0);
    expect(mugLevel(0.39, band)).toBeCloseTo(0.5);
    expect(mugLevel(0.78, band)).toBeCloseTo(1);
    expect(spill(0.86, band)).toBe(0);
    expect(spill(0.93, band)).toBeCloseTo(0.5);
    expect(spill(1, band)).toBe(1);
  });
  it('a phone shows the whole tap between the top bar and the order card', () => {
    for (const [w, h] of [[360, 780], [320, 568], [414, 896]] as const) {
      const card = h - 132;
      const p = tapPlace(w, h, card);
      expect(p.full).toBe(true);
      const y = (u: number): number => (u - p.uy) * p.k;
      const x = (u: number): number => (u - p.ux) * p.k;
      expect(y(380)).toBeGreaterThan(70); // the lever's top
      expect(y(1300)).toBeLessThanOrEqual(card);
      expect(x(118)).toBeGreaterThanOrEqual(0); // the tray, side to side
      expect(x(866)).toBeLessThanOrEqual(w);
    }
  });
  it('a wide screen gets a framed picture that leaves the left half to the room', () => {
    for (const [w, h] of [[1280, 800], [1920, 1080], [780, 360]] as const) {
      const p = tapPlace(w, h, h - 100);
      expect(p.full).toBe(false);
      expect(p.x).toBeGreaterThan(w * 0.4);
      expect(p.x + p.w).toBeLessThanOrEqual(w - 80);
      expect(p.y).toBeGreaterThanOrEqual(0);
    }
  });
});
