import { describe, expect, it } from 'vitest';
import type { NightCard } from '@pixel-hotel/shared';
import { bellLine, bellRefusedText, clockText, nightCardRows, nightEndText } from './nightText.ts';

const card: NightCard = { served: 12, gems: 140, tips: 9, extra: 14, perfect: 5, bestSeat: { uid: 3, index: 0, gems: 40 }, playedMs: 360_000, ended: 'done', renown: 150, tokens: 1 };

describe('tavern night texts', () => {
  it('clock', () => {
    expect(clockText(360_000)).toBe('6:00');
    expect(clockText(59_001)).toBe('1:00');
    expect(clockText(-5)).toBe('0:00');
  });
  it('refusals and the bell line', () => {
    expect(bellRefusedText('rest', 61_000)).toContain('2 min');
    expect(bellRefusedText('nothing', 0)).toContain('tap');
    expect(bellLine({ leftMs: 30_000, lastRound: true }, 0)).toBe('Last round! 0:30 left.');
    expect(bellLine(null, 90_000)).toContain('1:30');
  });
  it('card rows and the end line', () => {
    expect(nightCardRows(card, 'Bar stool')).toContainEqual(['Best seat', 'Bar stool (40 coins)']);
    expect(nightCardRows({ ...card, bestSeat: null, tokens: 0 }, null)).toHaveLength(6);
    expect(nightCardRows(card, null)).toContainEqual(['Claw tries', '+1']);
    expect(nightCardRows(card, null)).toContainEqual(['Renown', '+150']);
    expect(nightEndText(card)).toContain('6:00');
    expect(nightEndText({ ...card, ended: 'left', playedMs: 90_000 })).toContain('left the tavern');
  });
});
