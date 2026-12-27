import { describe, expect, it } from 'vitest';
import type { FurnitureItem, NightCard } from '@pixel-hotel/shared';
import { bellLine, bellRefusedText, bestSeatName, clockText, nightCardRows, nightEndText, nightWhyRows, whyFixLabel, whyRefillText } from './nightText.ts';

const card: NightCard = { served: 12, gems: 140, tips: 9, extra: 14, perfect: 5, bestSeat: { uid: 3, index: 0, gems: 40 }, playedMs: 360_000, ended: 'done', renown: 150, tokens: 1, regulars: [] };

describe('tavern night texts', () => {
  it('clock', () => {
    expect(clockText(360_000)).toBe('6:00');
    expect(clockText(59_001)).toBe('1:00');
    expect(clockText(-5)).toBe('0:00');
  });
  it('refusals and the bell line', () => {
    expect(bellRefusedText('rest', 61_000)).toContain('2 min');
    expect(bellRefusedText('nothing', 0)).toContain('tap');
    expect(bellLine({ leftMs: 30_000, lastRound: true }, 0)).toBe('Last round! 0:30 left. Collect payments!');
    expect(bellLine(null, 90_000)).toContain('1:30');
    expect(bellLine(null, 0)).toContain('Serve 3 in the first 90 seconds!');
    expect(bellLine({ leftMs: 180_000, lastRound: false }, 90_000)).toContain('Tavern night: 3:00 left.');
    for (const night of [null, { leftMs: 180_000, lastRound: false }]) {
      expect(bellLine(night, 0, true)).toMatch(/5 payments collected.*2 perfect pours paid for.*3 different items served/);
      // CALM NIGHT: goals switched off = no "aim for" line at all.
      expect(bellLine(night, 0)).not.toMatch(/aim for|payments collected/i);
    }
  });
  it('RUN 3D-5 #17: the best seat keeps its piece name when the card opens in another room', () => {
    const chair = { uid: 3, typeId: 'chair' } as FurnitureItem;
    const farmBench = { uid: 9, typeId: 'chair' } as FurnitureItem;
    expect(bestSeatName(3, [chair], null)).toBe('Wooden chair');
    expect(bestSeatName(3, [farmBench], [chair])).toBe('Wooden chair');
    expect(bestSeatName(3, [], null)).toBeNull();
  });
  it('card rows and the end line', () => {
    // Slice A quiet shift: served, gems, claw tries when earned, the regulars; no tips, bonus, pours, renown or best seat.
    expect(nightCardRows({ ...card, tokens: 0 })).toEqual([['Guests served', '12'], ['Gems', '140']]);
    expect(nightCardRows(card)).toContainEqual(['Claw tries', '+1']);
    expect(nightCardRows(card).map(([k]) => k)).not.toContain('Best seat');
    expect(nightCardRows(card).map(([k]) => k)).not.toContain('Renown');
    expect(nightCardRows({ ...card, regulars: ['hob_wicket', 'nobody'] })).toContainEqual(['Regulars', 'Hob Wicket']);
    expect(nightEndText(card)).toContain('6:00');
    expect(nightEndText({ ...card, served: 0 })).toBe('The night is over after 6:00.');
    expect(nightEndText({ ...card, ended: 'left', playedMs: 90_000 })).toContain('left the tavern');
  });
  it('2.7 why lines: no regulars or best seller duplicate, fix labels, refill toasts', () => {
    expect(nightWhyRows(card)).toEqual([]);
    const rows = nightWhyRows({ ...card, regulars: ['hob_wicket'], sold: { root_ale: 4 }, ranOut: [{ item: 'root_ale', where: 'tap' }], leftUnhappy: { seat: 2 } });
    expect(rows.map((r) => r.kind)).toEqual(['ran_out', 'unhappy']);
    expect(rows.map((r) => r.fix)).toEqual(['refill_taps', 'add_seats']);
    expect(whyFixLabel('refill_stash')).toBe('Refill counter');
    expect(whyRefillText('refill_taps', 3)).toBe('Refilled the taps: 3 mugs.');
    expect(whyRefillText('refill_stash', 1)).toBe('Refilled the food counter: 1 plate.');
    expect(whyRefillText('refill_taps', 0)).toContain('brew');
  });
});
