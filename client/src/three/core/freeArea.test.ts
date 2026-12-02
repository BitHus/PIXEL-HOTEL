import { describe, expect, it } from 'vitest';
import { edgeArea, freeArea, ROTATE_W } from './freeArea.ts';

describe('edgeArea (OWNER PHONE 2 DEC #4)', () => {
  it('keeps off-screen chips clear of the rotate control on a phone', () => {
    const sizes: [number, number][] = [
      [360, 780],
      [412, 915],
      [780, 360],
    ];
    for (const [w, h] of sizes) {
      const a = edgeArea(w, h);
      expect(a.x + a.w).toBeLessThanOrEqual(w - ROTATE_W);
      expect(a.y).toBe(freeArea(w, h).y);
      expect(a.h).toBe(freeArea(w, h).h);
    }
  });
  it('is the free area where that already keeps the right edge clear (PC)', () => {
    expect(edgeArea(1280, 800)).toEqual(freeArea(1280, 800));
  });
});
