import { describe, expect, it } from 'vitest';
import { NEW_SAVE_LETTER_QUIET_MS } from './config.ts';
import { UPDATE_LETTERS, WELCOME_LETTER, checkLetters, letterDay, letterPick, letterToShow, lettersDue, pastLetters, type UpdateLetter } from './updateLetter.ts';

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
    expect(checkLetters([{ ...mk('x'), lines: ['a', 'b', 'Tools now clear a whole row at once.'] }]).length).toBeGreaterThan(0);
  });
});

describe('LF1 welcome letter for a new save', () => {
  const l = [mk('2026-12-04'), mk('2026-12-03')];
  const HOUR = 3_600_000;
  it('a save younger than the quiet time gets the welcome letter once, never an update letter', () => {
    expect(letterPick(l, null, false, 5 * 60_000)).toEqual({ kind: 'welcome', letter: WELCOME_LETTER });
    expect(letterPick(l, null, true, 5 * 60_000)).toBeNull();
    expect(letterPick(l, null, true, NEW_SAVE_LETTER_QUIET_MS - 1)).toBeNull();
  });
  it('an older save (or an unknown age) gets the newest unread update letter', () => {
    expect(letterPick(l, null, false, NEW_SAVE_LETTER_QUIET_MS)).toMatchObject({ kind: 'update', letter: { id: '2026-12-04' } });
    expect(letterPick(l, null, false, null)).toMatchObject({ kind: 'update', letter: { id: '2026-12-04' } });
    // After the welcome the caller marked the newest letter read: nothing until a newer one comes.
    expect(letterPick(l, '2026-12-04', true, 30 * HOUR)).toBeNull();
    expect(letterPick([mk('2026-12-09'), ...l], '2026-12-04', true, 30 * HOUR)?.letter.id).toBe('2026-12-09');
  });
  it('the welcome letter is clean data and from Mabel (3 short lines, no internal words)', () => {
    expect(WELCOME_LETTER.id).toBe('welcome');
    expect(checkLetters([WELCOME_LETTER])).toEqual([]);
  });
});

describe('AU-9 the 10 Dec letter (9 Dec release)', () => {
  it('is in the real data and never arrives before 10 Dec', () => {
    expect(UPDATE_LETTERS.some((x) => x.id === '2026-12-10')).toBe(true);
    expect(letterToShow(UPDATE_LETTERS, '2026-12-04', '2026-12-09')).toBeNull();
    expect(letterToShow(UPDATE_LETTERS, '2026-12-04', '2026-12-10')?.id).toBe('2026-12-10');
    expect(letterToShow(UPDATE_LETTERS, '2026-12-10', '2026-12-13')).toBeNull();
    expect(checkLetters(UPDATE_LETTERS)).toEqual([]);
  });
});
