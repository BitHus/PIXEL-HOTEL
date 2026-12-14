import { describe, expect, it } from 'vitest';
import { DIG_QUEUE_MS, PICK_RHYTHM_EARLY_MS, PICK_RHYTHM_LATE_MS, PICK_RHYTHM_MULT } from '../config.ts';
import { rhythmMash, rhythmMult, rhythmTimed } from './pickRhythm.ts';

describe('D4 M1 pick rhythm (pure)', () => {
  const ready = 1000;
  it('a tap from EARLY before the pickaxe is ready to LATE after is timed; outside it is not', () => {
    expect(rhythmTimed(ready - PICK_RHYTHM_EARLY_MS, ready)).toBe(true);
    expect(rhythmTimed(ready, ready)).toBe(true);
    expect(rhythmTimed(ready + PICK_RHYTHM_LATE_MS, ready)).toBe(true);
    expect(rhythmTimed(ready - PICK_RHYTHM_EARLY_MS - 1, ready)).toBe(false);
    expect(rhythmTimed(ready + PICK_RHYTHM_LATE_MS + 1, ready)).toBe(false);
  });
  it('the first swing of a visit (ready 0) and the kill switch are never timed', () => {
    expect(rhythmTimed(0, 0)).toBe(false);
    expect(rhythmTimed(50, 0)).toBe(false);
    expect(rhythmTimed(ready, ready, false)).toBe(false);
  });
  it('the timed window lies inside the queue window (a timed early tap is always queued, never ignored)', () => {
    expect(PICK_RHYTHM_EARLY_MS).toBeLessThanOrEqual(DIG_QUEUE_MS);
    expect(rhythmMash(ready - PICK_RHYTHM_EARLY_MS, ready)).toBe(false);
  });
  it('a tap before the queue window is a mash; at or after it is not', () => {
    expect(rhythmMash(ready - DIG_QUEUE_MS - 1, ready)).toBe(true);
    expect(rhythmMash(ready - DIG_QUEUE_MS, ready)).toBe(false);
    expect(rhythmMash(ready + 500, ready)).toBe(false);
  });
  it('a timed swing counts PICK_RHYTHM_MULT times, a broken rhythm or a plain swing once', () => {
    expect(PICK_RHYTHM_MULT).toBe(2);
    expect(rhythmMult(true, false)).toBe(PICK_RHYTHM_MULT);
    expect(rhythmMult(true, true)).toBe(1);
    expect(rhythmMult(false, false)).toBe(1);
  });
});
