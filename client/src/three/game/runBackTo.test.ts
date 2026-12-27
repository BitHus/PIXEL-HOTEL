import { describe, expect, it } from 'vitest';
import { runBackTo } from './runBackTo.ts';

describe('runBackTo (TESTER 19 DEC)', () => {
  it('names the park the way the rest of the game does', () => {
    expect(runBackTo('lakeside', 'Park')).toBe('park');
    expect(runBackTo('lakeside', 'Lake and woods')).toBe('lake and woods');
  });
  it('names a place that is no saved room (S27b-3)', () => {
    expect(runBackTo('square', 'Park')).toBe('square');
    expect(runBackTo('beach', 'Park')).toBe('beach');
    expect(runBackTo('grand', 'Park')).toBe('Grand Hotel');
    expect(runBackTo('visit', 'Park')).toBe('room');
  });
  it('keeps the other rooms', () => {
    expect(runBackTo('shop', 'Park')).toBe('tavern');
    expect(runBackTo('hotel', 'Park')).toBe('room');
    expect(runBackTo('farm', 'Park')).toBe('farm');
  });
});
