import { describe, expect, it } from 'vitest';
import { SURPRISE_TIERS } from '@pixel-hotel/shared';
import { CHEST_SHADOW, chestColor, chestLostText, chestRank, chestReelText } from './fishChestLook.ts';

describe('the chest on the line: look and words', () => {
  it('the tier reads before it opens: Bronze neutral, every higher tier its own rank colour and a bigger shadow', () => {
    expect(chestColor('bronze')).toBeNull();
    const colors = SURPRISE_TIERS.slice(1).map(chestColor);
    for (const c of colors) expect(c).toMatch(/^#/);
    expect(new Set(colors).size).toBe(3);
    expect(SURPRISE_TIERS.map(chestRank)).toEqual(['common', 'rare', 'ultra_rare', 'legendary']);
    for (let i = 1; i < SURPRISE_TIERS.length; i++) expect(CHEST_SHADOW[SURPRISE_TIERS[i]!]).toBeGreaterThan(CHEST_SHADOW[SURPRISE_TIERS[i - 1]!]);
    expect(chestReelText('gold')).toBe('Gold chest! Keep the box on it.');
  });

  it('a chest that got away says nothing is lost and how long it waits', () => {
    expect(chestLostText('silver', 'missed', 3)).toBe('Too slow: the Silver chest sank back. It waits here for 3 more casts.');
    expect(chestLostText('gold', 'escaped', 1)).toBe('The Gold chest slipped off the hook. It waits here for 1 more cast.');
    expect(chestLostText('diamond', 'snapped', 0)).toBe('The line snapped: the Diamond chest sank back. It is out of reach now.');
    expect(chestLostText('gold', 'escaped', 1, true)).toBe('The Gold chest slipped off the hook. It waits here for 1 more cast. Your bait stayed on the hook.');
  });
});
