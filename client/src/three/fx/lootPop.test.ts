import { describe, expect, it } from 'vitest';
import { HOLD_RADIUS, holdFor, LOOT_POP_H, LOOT_POP_S, lootPop, pruneHolds, type PopHold } from './lootPop.ts';

describe('lootPop (DIG + FIGHT FEEL loot hop)', () => {
  it('starts at the source height as a pip and ends at rest', () => {
    expect(lootPop(0, 'common', 0.6, false)).toEqual({ lift: 0.6, scale: 0.35 });
    expect(lootPop(LOOT_POP_S, 'common', 0.6, false)).toEqual({ lift: 0, scale: 1 });
    expect(lootPop(5, 'legendary', 0.6, false)).toEqual({ lift: 0, scale: 1 });
  });

  it('arcs above the source and swells past full size on the way', () => {
    let top = 0;
    let big = 0;
    for (let a = 0; a <= LOOT_POP_S; a += 0.01) {
      const p = lootPop(a, 'common', 0, false);
      top = Math.max(top, p.lift);
      big = Math.max(big, p.scale);
      expect(p.lift).toBeGreaterThanOrEqual(0);
    }
    expect(top).toBeGreaterThan(LOOT_POP_H.common * 0.9);
    expect(top).toBeLessThanOrEqual(LOOT_POP_H.common + 1e-9);
    expect(big).toBeGreaterThan(1.1);
  });

  it('rarer loot hops higher', () => {
    const peak = (r: 'common' | 'rare' | 'ultra_rare' | 'legendary'): number => lootPop(LOOT_POP_S * 0.39, r, 0, false).lift;
    expect(peak('rare')).toBeGreaterThan(peak('common'));
    expect(peak('ultra_rare')).toBeGreaterThan(peak('rare'));
    expect(peak('legendary')).toBeGreaterThan(peak('ultra_rare'));
  });

  it('reduced motion: no hop, no swell', () => {
    for (const a of [0, 0.1, 0.2, 0.4]) expect(lootPop(a, 'legendary', 0.8, true)).toEqual({ lift: 0, scale: 1 });
  });
});

describe('holds (the ore waits for the pickaxe)', () => {
  const holds: PopHold[] = [
    { x: 2.5, z: 3.5, until: 1.2, fromH: 0.5 },
    { x: 2.5, z: 3.5, until: 1.5, fromH: 0.6 },
    { x: 9.5, z: 9.5, until: 2, fromH: 0.4 },
  ];
  it('a new drop near a rock waits for the latest hold in reach', () => {
    expect(holdFor(holds, 2.6, 3.4, 1)?.until).toBe(1.5);
    expect(holdFor(holds, 2.5 + HOLD_RADIUS + 0.05, 3.5, 1)).toBeNull();
    expect(holdFor(holds, 2.5, 3.5, 1.6)).toBeNull();
  });
  it('pruning drops the holds that are over', () => {
    const list = holds.slice();
    pruneHolds(list, 1.5);
    expect(list.map((h) => h.until)).toEqual([2]);
  });
});
