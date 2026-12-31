import { describe, expect, it } from 'vitest';
import { SLOT_EDGE, slotLayout, slotSize, slotStep } from './sharpIcon.ts';

const FULL = { w: 32, h: 32 };
const PHONES = [[360, 780, 3], [360, 780, 2], [393, 851, 2.75], [412, 915, 2.625], [412, 915, 3.5]] as const;
const DESKTOPS = [[1280, 800, 1], [1920, 1080, 1], [1536, 864, 1.25], [1280, 800, 1.5], [1280, 800, 2]] as const;

describe('the pictures fill their slot (31 Dec, owner: use the space, all about equally big)', () => {
  it('the bag: a 30 px drawing takes at least three quarters of its cell, in whole screen pixels', () => {
    for (const [w, h, dpr] of [...PHONES, ...DESKTOPS]) {
      const { cell } = slotLayout(w, h, dpr);
      const k = slotStep({ w: 30, h: 26 }, cell - SLOT_EDGE, dpr);
      expect(Number.isInteger(k)).toBe(true);
      expect((30 * k) / dpr / cell, `${w} x ${h} at ${dpr}`).toBeGreaterThan(0.75);
      expect((32 * k) / dpr, `${w} x ${h} at ${dpr}`).toBeLessThanOrEqual(cell - SLOT_EDGE + 0.01);
    }
  });

  it('every drawing gets about the same size, and never leaves the slot', () => {
    for (const dpr of [1, 1.25, 2, 2.625, 3]) for (const room of [44, 48, 64]) {
      const full = 32 * slotStep(FULL, room, dpr);
      for (let d = 15; d <= 32; d++) {
        const size = d * slotStep({ w: d, h: d - 5 }, room, dpr);
        expect(size).toBeLessThanOrEqual(full);
        if (d >= 26) expect(size).toBeGreaterThanOrEqual(full * 0.8);
      }
    }
  });

  it('a phone keeps its columns, its 44 px touch size and a bar inside the screen', () => {
    for (const [w, h, dpr] of PHONES) {
      const { cell, bar } = slotLayout(w, h, dpr);
      expect(cell).toBeGreaterThanOrEqual(48);
      expect(cell * (w <= 400 ? 6 : 7)).toBeLessThanOrEqual(w - 26);
      expect(bar).toBeGreaterThanOrEqual(350);
      expect(bar).toBeLessThanOrEqual(w - 10);
    }
  });

  it('a phone held sideways keeps the small cells', () => {
    expect(slotLayout(780, 360, 3).cell).toBe(48);
  });

  it('a slot that no whole step fills keeps its smallest size', () => {
    expect(slotSize(48, 50, 1)).toBe(48);
    expect(slotSize(48, 72, 1)).toBe(68);
  });
});
