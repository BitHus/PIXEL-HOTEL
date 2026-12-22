import { describe, expect, it } from 'vitest';
import { beatsStand, POUR_PASS_FLOOR_PX, pourPasses } from './pourPass.ts';

describe('pourPasses (cold reader round 2)', () => {
  it('a station or another piece is a clear target, the tap stand is the pour', () => {
    expect(pourPasses({ kind: 'item', typeId: 'brewing_barrel' }, 1, 30)).toBe(true);
    expect(pourPasses({ kind: 'item', typeId: 'register' }, 1, 30)).toBe(true);
    expect(pourPasses({ kind: 'item', typeId: 'tap_stand' }, 1, 5)).toBe(false);
  });
  it('another guest is a clear target, the guest the pour is for is not', () => {
    expect(pourPasses({ kind: 'guest', id: 2 }, 1, 30)).toBe(true);
    expect(pourPasses({ kind: 'guest', id: 1 }, 1, 300)).toBe(false);
    expect(pourPasses({ kind: 'guest', id: 1 }, null, 30)).toBe(true);
  });
  it('TAVERN VIEW 22 DEC: inside the stand box the barrel beside it wins, the counter and the register do not', () => {
    expect(beatsStand('brewing_barrel')).toBe(true);
    for (const id of ['bar', 'register', 'tap_stand']) expect(beatsStand(id)).toBe(false);
  });
  it('floor: far from the tap stand walks, near it stays the pour', () => {
    expect(pourPasses(null, 1, POUR_PASS_FLOOR_PX + 1)).toBe(true);
    expect(pourPasses(null, 1, POUR_PASS_FLOOR_PX)).toBe(false);
    expect(pourPasses(null, 1, 20)).toBe(false);
    expect(pourPasses(null, 1, null)).toBe(true);
  });
});
