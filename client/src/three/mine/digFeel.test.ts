import { describe, expect, it } from 'vitest';
import { chipCount, PUNCH_HOLD_MS, PUNCH_MS, punchSquash } from './digFeel.ts';

describe('punchSquash (DIG + FIGHT FEEL)', () => {
  it('holds the blow at full squash, then springs back to standing', () => {
    const held = punchSquash(1, 0, false);
    expect(held).toBeLessThan(0.95);
    expect(punchSquash(PUNCH_HOLD_MS - 1, 0, false)).toBe(held);
    expect(punchSquash(PUNCH_MS, 0, false)).toBe(1);
    expect(punchSquash(-1, 0, false)).toBe(1);
  });

  it('overshoots once past standing on the way back', () => {
    let over = 1;
    for (let ms = PUNCH_HOLD_MS; ms < PUNCH_MS; ms += 2) over = Math.max(over, punchSquash(ms, 0.5, false));
    expect(over).toBeGreaterThan(1);
    expect(over).toBeLessThan(1.06);
  });

  it('a rock dug further gives more', () => {
    expect(punchSquash(10, 1, false)).toBeLessThan(punchSquash(10, 0, false));
  });

  it('reduced motion: a small squash, no hold, no overshoot', () => {
    for (let ms = 0; ms < PUNCH_MS; ms += 5) {
      const s = punchSquash(ms, 1, true);
      expect(s).toBeGreaterThanOrEqual(0.959);
      expect(s).toBeLessThanOrEqual(1);
    }
  });
});

describe('chipCount', () => {
  it('more chips as the rock gives, a burst on a new crack stage', () => {
    expect(chipCount(0, false)).toBe(4);
    expect(chipCount(1, false)).toBe(7);
    expect(chipCount(0.5, true)).toBeGreaterThan(chipCount(0.5, false) + 3);
  });
});
