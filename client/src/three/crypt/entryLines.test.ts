import { cryptTierKey, enemyKey, getCryptTier, getDailyTwist } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { dailyRowLine, defaultRun, keyPrice, tierPrizeLine } from './entryLines.ts';

describe('entry lines', () => {
  it('a run button carries the key price', () => {
    expect(keyPrice(false)).toBe('10 gems');
    expect(keyPrice(true)).toBe('Free');
  });
  it("starts on the plain crypt; today's crypt only for a player who fought before, unclaimed and not dim", () => {
    const bats = { enabled: true, claimed: false, twist: getDailyTwist('bat_roost')! };
    const fought = { 'enemy:slime': { count: 1, firstSeenAt: 1 } };
    expect(defaultRun(bats, {})).toBe('random');
    expect(defaultRun(bats, fought)).toBe('daily');
    expect(defaultRun({ ...bats, claimed: true }, fought)).toBe('random');
    expect(defaultRun({ ...bats, enabled: false }, fought)).toBe('random');
    expect(defaultRun({ ...bats, twist: getDailyTwist('dark_floor')! }, fought)).toBe('random');
  });
  it('a tier says its prize, what comes first, or that it is done', () => {
    const one = { count: 1, firstSeenAt: 1 };
    const seen = { [enemyKey('bone_king')]: one, [cryptTierKey(1)]: one };
    expect([1, 2, 3].map((n) => tierPrizeLine(getCryptTier(n)!, seen))).toEqual(['Cleared, prize earned', "Win King's banner, silver slash", 'First clear tier II']);
  });
  it('no twist is named like a floor', () => {
    expect(getDailyTwist('dark_floor')!.name).toBe('Low torches');
    expect(dailyRowLine({ claimed: false, reward: 1, twist: getDailyTwist('dark_floor')! })).toBe('Low torches · win 1 shard');
  });
});
