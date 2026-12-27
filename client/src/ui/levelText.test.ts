import { describe, expect, it } from 'vitest';
import { createNewPlayer, LEVEL_GIFTS, levelGiftRows } from '@pixel-hotel/shared';
import { giftExtras, giftText, giftThings, withGiftLine } from './levelText.ts';

const gift = (level: number) => LEVEL_GIFTS.find((g) => g.level === level)!;
const row = (level: number) => levelGiftRows(createNewPlayer(undefined, 0)).find((r) => r.level === level)!;

describe('level card words', () => {
  it('names a fixed gift, a choice and a milestone that comes later', () => {
    expect(giftText(gift(2))).toBe('3 × Carrot seeds, Prep table');
    expect(giftText(gift(5))).toMatch(/^Choose 1: .+, .+ or .+$/);
    expect(giftText(gift(100))).toBe("The hearthkeeper's cloak");
    for (const g of LEVEL_GIFTS) expect(giftText(g).length, `level ${g.level}`).toBeGreaterThan(2);
  });
  it('adds up the same thing over levels', () => {
    expect(giftThings([gift(13), gift(24)]).find((t) => t.id === 'iron_bar')!.n).toBe(5);
  });
  it('names the title, what opens and the free reset', () => {
    expect(giftExtras(row(100))).toBe('Title: Legend of the Hearth. 1 free skill reset');
    expect(giftExtras(row(7))).toBe('One more guest at a time');
    expect(giftExtras(row(3))).toBe('');
  });
  it('the toast gets one short line more, only while something waits', () => {
    expect(giftText({ level: 40, opens: 'Skip pouring' })).toBe('Skip pouring');
    expect(withGiftLine('Level 33!', true)).toBe('Level 33! A gift is waiting.');
    expect(withGiftLine('Level 4! 1 skill point', true)).toBe('Level 4! 1 skill point. A gift is waiting.');
    expect(withGiftLine('Level 30!', false)).toBe('Level 30!');
  });
});
