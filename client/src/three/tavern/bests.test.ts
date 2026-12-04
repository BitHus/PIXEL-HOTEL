import { describe, expect, it } from 'vitest';
import { bestsLines, bestsText, formatBest } from './bests.ts';

const mugs = (n: number): string => `${n} mugs`;

describe('formatBest', () => {
  it('shows not played for 0, negatives, NaN and infinity', () => {
    expect(formatBest(0, mugs)).toEqual({ value: 'not played', played: false });
    expect(formatBest(-4, mugs)).toEqual({ value: 'not played', played: false });
    expect(formatBest(Number.NaN, mugs)).toEqual({ value: 'not played', played: false });
    expect(formatBest(Number.POSITIVE_INFINITY, mugs)).toEqual({ value: 'not played', played: false });
  });

  it('floors a fractional best and applies the unit', () => {
    expect(formatBest(12.9, mugs)).toEqual({ value: '12 mugs', played: true });
  });
});

describe('bestsLines', () => {
  it('lists both games with not played when nothing is stored', () => {
    expect(bestsLines({ mugTowerBest: 0, barrelBowlingBest: 0 })).toEqual([
      { game: 'Mug Tower', value: 'not played', played: false },
      { game: 'Barrel Bowling', value: 'not played', played: false },
      { game: "Bard's Beat", value: 'not played', played: false },
    ]);
  });

  it('uses the singular for a best of one', () => {
    const [tower, bowl] = bestsLines({ mugTowerBest: 1, barrelBowlingBest: 1 });
    expect(tower!.value).toBe('1 mug');
    expect(bowl!.value).toBe('1 point');
  });

  it('shows each game with its own plural', () => {
    const [tower, bowl] = bestsLines({ mugTowerBest: 7, barrelBowlingBest: 31 });
    expect(tower).toEqual({ game: 'Mug Tower', value: '7 mugs', played: true });
    expect(bowl).toEqual({ game: 'Barrel Bowling', value: '31 points', played: true });
  });

  it('mixes a played and an unplayed game', () => {
    const [tower, bowl] = bestsLines({ mugTowerBest: 0, barrelBowlingBest: 90 });
    expect(tower!.played).toBe(false);
    expect(bowl!.value).toBe('90 points');
  });
});

describe('bestsText', () => {
  it('is one line per game', () => {
    expect(bestsText({ mugTowerBest: 12, barrelBowlingBest: 0 })).toBe("Mug Tower: 12 mugs\nBarrel Bowling: not played\nBard's Beat: not played");
  });

  it("lists the Bard's Beat streak", () => {
    const lines = bestsLines({ mugTowerBest: 0, barrelBowlingBest: 0, bardBeatBest: 9 });
    expect(lines[2]).toEqual({ game: "Bard's Beat", value: 'streak of 9 notes', played: true });
    expect(bestsLines({ mugTowerBest: 0, barrelBowlingBest: 0, bardBeatBest: 1 })[2]!.value).toBe('streak of 1 note');
  });
});
