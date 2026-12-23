import { getDailyTwist } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { CRYPT_ENTRY_LINES, ELDER_TIER_TITLE, dailyRowLine, defaultRun, elderEntryLine, elderTierLine, enterLabel } from './entryLines.ts';

describe('entry lines', () => {
  it('names the elder floor and the xp', () => {
    expect(elderEntryLine()).toMatch(/^Floor 3 holds an old Elder.*2 times the xp\.$/);
  });
  it('the Elder crypt line says what it is and who it is for', () => {
    expect(ELDER_TIER_TITLE).toBe('The Elder crypt');
    expect(elderTierLine()).toMatch(/Every old one is an Elder.*2 times the xp.*Bone King\.$/);
  });
  it('the card stays short: three lines, the price on the button', () => {
    expect(CRYPT_ENTRY_LINES.map((l) => l.text)).toEqual(['3 floors, a boss at the end.', 'Win gems and loot from chests.', 'Fall: lose the bag and half its gems.']);
    expect(enterLabel(false)).toBe('Enter for 10 gems');
    expect(enterLabel(true)).toBe('Enter free');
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
  it('no twist is named like a floor', () => {
    expect(getDailyTwist('dark_floor')!.name).toBe('Low torches');
    expect(dailyRowLine({ claimed: false, reward: 1, twist: getDailyTwist('dark_floor')! })).toBe('Low torches · win 1 shard');
  });
});
