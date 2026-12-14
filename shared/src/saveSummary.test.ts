import { describe, expect, it } from 'vitest';
import { createNewPlayer } from './newPlayer.ts';
import { agoText, saveSummary, summaryLines } from './saveSummary.ts';

const file = (state: unknown, savedAt = 1000): string => JSON.stringify({ version: 55, savedAt, state });

describe('saveSummary (O2)', () => {
  it('reads level, renown rank, coins and things from a real new game', () => {
    const s = createNewPlayer(undefined, 0);
    const sum = saveSummary(file(s, 5000))!;
    expect(sum.savedAt).toBe(5000);
    expect(sum.level).toBe(s.player.level);
    expect(sum.coins).toBe(s.player.wallet.gems);
    expect(sum.renownRank).toBe(0);
    const units = Object.values(s.player.materials).reduce((a, b) => a + (b ?? 0), 0);
    expect(sum.things).toBe(s.items.length + units);
  });
  it('renown rank from the total', () => {
    expect(saveSummary(file({ player: {}, tavern: { renown: 600 } }))!.renownRank).toBe(2);
  });
  it('never throws: not JSON or not an object = null; missing fields = null', () => {
    expect(saveSummary('nope')).toBeNull();
    expect(saveSummary('[1,2]')).toBeNull();
    expect(saveSummary(null)).toBeNull();
    expect(saveSummary('{}')).toEqual({ savedAt: null, level: null, renownRank: null, coins: null, things: null });
  });
  it('lines leave out what could not be read; times read as ago', () => {
    expect(summaryLines(saveSummary(file({ player: { level: 4, wallet: { gems: 120 }, materials: { wood: 3 } }, items: [1, 2], tavern: { renown: 0 } }, 0)), 2 * 3_600_000)).toEqual([
      'Level 4, no renown rank yet',
      '120 coins, 5 things',
      'Last played 2 h ago',
    ]);
    expect(summaryLines(saveSummary('{}'), 0)).toEqual(['Last played unknown']);
    expect(agoText(0, 30_000)).toBe('just now');
    expect(agoText(0, 5 * 60_000)).toBe('5 min ago');
    expect(agoText(0, 3 * 24 * 3_600_000)).toBe('3 days ago');
    expect(agoText(10, 0)).toBe('just now');
  });
});
