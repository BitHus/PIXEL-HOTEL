// D11 D2-ART: breakables lean, rattle now and then, and burst in their own style (look only; the rules are shared cryptLife.ts).
import { describe, expect, it } from 'vitest';
import { leanOf, rattleAt, SMASH_BURST, smashOnRelease } from './cryptLife3d.ts';

describe('T15-1 a held press on a breakable', () => {
  it('a tap breaks; a hold still on the same breakable breaks; a hold dragged off or onto another does not', () => {
    expect(smashOnRelease(true, 3, null)).toBe(true);
    expect(smashOnRelease(false, 3, 3)).toBe(true);
    expect(smashOnRelease(false, 3, null)).toBe(false);
    expect(smashOnRelease(false, 3, 4)).toBe(false);
  });
});

describe('D11 breakable look', () => {
  it('every breakable leans a little, never stands square, never tips far', () => {
    for (let id = 1; id <= 40; id++) {
      const l = leanOf(id);
      const tilt = Math.hypot(l.x, l.z);
      expect(tilt).toBeGreaterThan(0.1);
      expect(tilt).toBeLessThanOrEqual(0.14);
    }
  });

  it('the rattle is still most of the time and a short small shake otherwise', () => {
    let still = 0;
    for (let i = 0; i < 360; i++) {
      const a = rattleAt(3, i * 0.01);
      expect(Math.abs(a)).toBeLessThanOrEqual(0.09);
      if (a === 0) still++;
    }
    expect(still).toBeGreaterThan(360 * 0.8);
  });

  it('a crate splinters; every kind puffs dust', () => {
    expect(SMASH_BURST.crate.splinters).toBe(true);
    expect(SMASH_BURST.urn.splinters).toBe(false);
    for (const k of ['crate', 'urn', 'skulls'] as const) expect(SMASH_BURST[k].dust).toMatch(/^#/);
  });
});
