import { describe, expect, it } from 'vitest';
import type { MineGearId } from '@pixel-hotel/shared';
import { gearAtWork, gearLine, gearMoment } from './mineGearWords.ts';

describe('mine gear moments (M-E)', () => {
  it('names the coat only when it took hurt off, the boots only when they held the crack', () => {
    expect(gearAtWork({ t: 'cave_in', cell: 1, damage: 3, saved: 1 })).toBe('padded_mine_coat');
    expect(gearAtWork({ t: 'gas_burst', cell: 1, damage: 2, saved: 1 })).toBe('padded_mine_coat');
    expect(gearAtWork({ t: 'cave_in', cell: 1, damage: 4 })).toBeNull();
    expect(gearAtWork({ t: 'gas_burst', cell: 1, damage: 0 })).toBeNull();
    expect(gearAtWork({ t: 'cave_crack', cell: 1, held: 300 })).toBe('surefoot_boots');
    expect(gearAtWork({ t: 'cave_crack', cell: 1 })).toBeNull();
    expect(gearAtWork({ t: 'ladder_found', cell: 1 })).toBeNull();
  });

  it('says each piece once per visit, with the clothing name', () => {
    const said = new Set<MineGearId>();
    const first = gearMoment({ t: 'cave_in', cell: 1, damage: 3, saved: 1 }, said);
    expect(first?.line).toBe('Your Padded mine coat took the knock: 1 less hurt.');
    said.add(first!.id);
    expect(gearMoment({ t: 'gas_burst', cell: 2, damage: 2, saved: 1 }, said)).toBeNull();
    expect(gearMoment({ t: 'cave_crack', cell: 3, held: 300 }, said)?.line).toMatch(/Surefoot boots hold it a moment longer\. Step away\.$/);
    expect(gearLine('glowcap_helm')).toBe('Your Glowcap helm catches a glint farther off.');
  });
});
