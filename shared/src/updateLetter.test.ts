import { describe, expect, it } from 'vitest';
import { UPDATE_LETTERS, checkLetters, letterDay, letterToShow, lettersDue, pastLetters, type UpdateLetter } from './updateLetter.ts';

const mk = (id: string): UpdateLetter => ({ id, title: 't', seal: 'ale', doodle: 'mug', lines: ['a', 'b', 'c'] });

describe('update letters', () => {
  it('shows the newest letter when it was not read yet', () => {
    const l = [mk('2026-12-03'), mk('2026-12-01')];
    expect(letterToShow(l, null)?.id).toBe('2026-12-03');
    expect(letterToShow(l, '2026-12-01')?.id).toBe('2026-12-03');
    expect(letterToShow(l, '2026-12-03')).toBeNull();
    expect(letterToShow([], null)).toBeNull();
  });
  it('a letter never arrives before its date (TESTER 3 DEC 6)', () => {
    const l = [mk('2026-12-04'), mk('2026-12-03'), mk('2026-12-01')];
    expect(letterToShow(l, null, '2026-12-03')?.id).toBe('2026-12-03');
    expect(letterToShow(l, '2026-12-03', '2026-12-03')).toBeNull();
    expect(letterToShow(l, '2026-12-03', '2026-12-04')?.id).toBe('2026-12-04');
    expect(letterToShow(l, null)?.id).toBe('2026-12-04');
    expect(lettersDue(l, '2026-11-30')).toEqual([]);
    expect(pastLetters(lettersDue(l, '2026-12-03')).map((x) => x.id)).toEqual(['2026-12-01']);
    expect(letterDay(2026, 12, 3)).toBe('2026-12-03');
    expect(letterDay(2027, 1, 9)).toBe('2027-01-09');
  });
  it('past letters skip the newest', () => {
    expect(pastLetters([mk('b'), mk('a')]).map((x) => x.id)).toEqual(['a']);
  });
  it('the shipped data is clean', () => {
    expect(checkLetters(UPDATE_LETTERS)).toEqual([]);
    expect(UPDATE_LETTERS.length).toBeGreaterThan(0);
  });
  it('catches bad data', () => {
    expect(checkLetters([mk('2026-12-01'), mk('2026-12-03')]).length).toBeGreaterThan(0);
    expect(checkLetters([{ ...mk('x'), lines: ['a'] }]).length).toBeGreaterThan(0);
  });
});
