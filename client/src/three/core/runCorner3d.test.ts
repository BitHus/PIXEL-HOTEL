import { describe, expect, it } from 'vitest';
import { LOOT_CLEAR_PAD, underRect } from './runCorner3d.ts';

describe('run corner: a chest under a corner disc (TESTER 4 DEC DAY 3 #6)', () => {
  const disc = { left: 350, top: 660, right: 402, bottom: 712 };
  it('counts a chest inside the disc or within the pad round it', () => {
    expect(underRect({ x: 376, y: 686 }, disc)).toBe(true);
    expect(underRect({ x: 350 - LOOT_CLEAR_PAD, y: 700 }, disc)).toBe(true);
    expect(underRect({ x: 340 - LOOT_CLEAR_PAD, y: 700 }, disc)).toBe(false);
    expect(underRect({ x: 376, y: 600 }, disc)).toBe(false);
  });
});
