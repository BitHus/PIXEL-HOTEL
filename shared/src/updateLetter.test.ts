import { describe, expect, it } from 'vitest';
import { NEW_SAVE_LETTER_QUIET_MS } from './config.ts';
import { MIDWINTER_TICKET } from './events/midwinterTickets.ts';
import { applyChange } from './ledger.ts';
import { createNewPlayer } from './newPlayer.ts';
import { UPDATE_LETTERS, WELCOME_LETTER, checkLetters, letterDay, letterNote, letterPick, letterToShow, lettersDue, pastLetters, type UpdateLetter } from './updateLetter.ts';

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
  it('delivers later editions once on the same local day and preserves the first read ID', () => {
    const day = '2026-12-16';
    const letters = [mk('2026-12-17'), mk(day + '-02'), mk(day), mk('2026-12-15')];
    expect(checkLetters(letters)).toEqual([]);
    expect(letterToShow(letters, day, day)?.id).toBe(day + '-02');
    expect(letterToShow(letters, day + '-02', day)).toBeNull();
    expect(letterToShow(letters.slice(2), day + '-02', day)).toBeNull();
    expect(letterToShow(letters, day + '-02', '2026-12-17')?.id).toBe('2026-12-17');
    expect(lettersDue(letters, '2026-12-15')).toEqual([letters[3]]);
    expect(pastLetters(lettersDue(letters, day))).toEqual(letters.slice(2));
    expect(letterPick(letters, day, true, 0, day)).toBeNull();
  });
  it('keeps edition order lexical and rejects invalid dates or ambiguous editions', () => {
    expect(checkLetters(['2028-02-29-99', '2028-02-29-10', '2028-02-29-09', '2028-02-29'].map(mk))).toEqual([]);
    expect(checkLetters(['2026-12-16', '2026-12-16-02'].map(mk))).toContain('2026-12-16-02: not newest first');
    for (const id of ['2026-02-29', '2026-12-16-00', '2026-12-16-01', '2026-12-16-2', '2026-12-16-100']) {
      expect(checkLetters([mk(id)])).toContain(id + ': invalid date or edition');
    }
  });
  it('past letters skip the newest', () => {
    expect(pastLetters([mk('b'), mk('a')]).map((x) => x.id)).toEqual(['a']);
  });
  it('the shipped data is clean', () => {
    expect(checkLetters(UPDATE_LETTERS)).toEqual([]);
    expect(UPDATE_LETTERS.length).toBeGreaterThan(0);
  });
  it('keeps current guidance separate from the original letter and combines shared and specific notes', () => {
    const note = (id: string) => letterNote(UPDATE_LETTERS.find(l => l.id === id)!);
    expect(letterNote(WELCOME_LETTER)).toBe('');
    expect(note('2026-12-01')).toContain('20 minutes after the start');
    expect(note('2026-12-01')).toContain('twice as often');
    expect(note('2026-12-16-03')).toContain('Back');
  });
  it('updates the Midwinter guidance when a letter is read or reopened', () => {
    const winter = UPDATE_LETTERS.find(l => l.id === '2027-01-07')!;
    const december = UPDATE_LETTERS.find(l => l.id === '2026-12-28')!;
    const fresh = createNewPlayer(undefined, 0);
    const withTickets = (n: number) => applyChange(fresh, { reason: 'debug', materials: { [MIDWINTER_TICKET]: n } }, 0)!;
    const state = withTickets(20);
    const at = Date.UTC(2027, 0, 7);
    expect(letterNote(december, { state: fresh, at: Date.UTC(2026, 11, 28) })).toBe('Midwinter runs through 5 January 2027 (UTC).');
    expect(letterNote(winter, { state, at })).toBe('Spend your Midwinter tickets at Wren’s stall through 12 January 2027 (UTC).');
    expect(letterNote(winter, { state: fresh, at })).toBe('');
    expect(letterNote(winter, { state: withTickets(1), at })).toBe('');
    expect(letterNote(winter, { state, at: Date.UTC(2027, 0, 13) - 1 })).toContain('12 January 2027 (UTC)');
    expect(letterNote(winter, { state, at: Date.UTC(2027, 0, 13) })).toBe('');
    expect(letterNote(winter, { state, at: Date.UTC(2028, 0, 7) })).toContain('12 January 2028 (UTC)');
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

describe('the January letter', () => {
  it('comes on 7 January, not before, and names no date, reward or hurry', () => {
    const l = UPDATE_LETTERS.find((x) => x.id === '2027-01-07')!;
    expect(letterToShow(UPDATE_LETTERS, '2026-12-28', '2027-01-06')?.id).not.toBe(l.id);
    expect(letterToShow(UPDATE_LETTERS, '2026-12-28', '2027-01-07')?.id).toBe(l.id);
    expect([...l.lines, l.ps].join(' ')).not.toMatch(/until|last|ends|January|gems|reward|\d/i);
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
