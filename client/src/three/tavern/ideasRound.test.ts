import { describe, expect, it } from 'vitest';
import { newRound, ROUND_MIN_GUESTS, ROUND_MS, ROUND_REST_MS, roundCanStart, roundChipText, roundClaps, roundClock, roundLeftMs, roundOver, roundPour, roundRowLine, roundServed, roundSummary } from './ideasRound.ts';

const NONE = { roundStreak: 0, roundServed: 0 };

describe('N1 last round', () => {
  it('starts only in a busy room, not twice, not during the rest', () => {
    expect(roundCanStart(ROUND_MIN_GUESTS, 0, null, false)).toEqual({ ok: true });
    expect(roundCanStart(ROUND_MIN_GUESTS - 1, 0, null, false)).toMatchObject({ ok: false, reason: 'quiet' });
    expect(roundCanStart(5, 0, null, true)).toMatchObject({ ok: false, reason: 'running' });
    expect(roundCanStart(5, 1000, 0, false)).toMatchObject({ ok: false, reason: 'rest', restMs: ROUND_REST_MS - 1000 });
    expect(roundCanStart(5, ROUND_REST_MS, 0, false)).toEqual({ ok: true });
  });
  it('lasts 90 s', () => {
    const r = newRound(1000);
    expect(roundLeftMs(r, 1000)).toBe(ROUND_MS);
    expect(roundOver(r, 1000 + ROUND_MS - 1)).toBe(false);
    expect(roundOver(r, 1000 + ROUND_MS)).toBe(true);
    expect(roundClock(ROUND_MS)).toBe('1:30');
    expect(roundClock(4200)).toBe('0:05');
    expect(roundClock(-1)).toBe('0:00');
  });
  it('a perfect pour grows the streak, another grade starts it again; the best is kept; nothing else is lost', () => {
    let r = newRound(0);
    r = roundPour(r, 'perfect');
    r = roundPour(r, 'perfect');
    r = roundServed(r);
    r = roundPour(r, 'over');
    expect(r).toMatchObject({ streak: 0, bestStreak: 2, perfects: 2, pours: 3, served: 1 });
    r = roundPour(r, 'perfect');
    expect(r.streak).toBe(1);
    expect(r.bestStreak).toBe(2);
    expect(roundChipText(r, 30_000)).toEqual({ clock: '1:00', served: 'Served 1', streak: '' });
    expect(roundChipText(roundPour(r, 'perfect'), 30_000).streak).toBe('Streak 2');
  });
  it('the house claps at 3, 5, 8, 13, 18', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 13, 14, 18].filter(roundClaps)).toEqual([3, 5, 8, 13, 18]);
  });
  it('the summary never fails anyone and keeps the bests', () => {
    const quiet = roundSummary(newRound(0), NONE);
    expect(quiet.line).toContain('quiet round');
    expect(quiet.newBest).toBe(false);
    expect(quiet.bests).toEqual(NONE);
    let r = newRound(0);
    for (let i = 0; i < 4; i++) r = roundServed(roundPour(r, 'perfect'));
    const s = roundSummary(r, { roundStreak: 2, roundServed: 9 });
    expect(s.newBest).toBe(true);
    expect(s.bests).toEqual({ roundStreak: 4, roundServed: 9 });
    expect(s.rows[0]).toEqual(['Served', '4']);
    expect(s.rows[2]).toEqual(['Best streak', '4']);
    expect(s.line).toContain('4 guests served');
    const again = roundSummary(r, s.bests);
    expect(again.newBest).toBe(false);
    for (const text of [quiet.line, s.line, again.line, ...s.rows.flat()]) expect(text.toLowerCase()).not.toMatch(/fail|lost|gem|coin|gold/);
  });
  it('the menu row line says what it is and that it pays nothing', () => {
    expect(roundRowLine({ ok: true }, NONE, 0)).toContain('no extra coins');
    expect(roundRowLine({ ok: true }, { roundStreak: 3, roundServed: 7 }, 0)).toContain('Best: 7 served, streak 3');
    expect(roundRowLine({ ok: false, reason: 'quiet', restMs: 0 }, NONE, 0)).toContain('2 guests');
    expect(roundRowLine({ ok: false, reason: 'rest', restMs: 61_000 }, NONE, 0)).toContain('2 min');
    expect(roundRowLine({ ok: false, reason: 'running', restMs: 0 }, NONE, 65_000)).toContain('1:05');
  });
});
