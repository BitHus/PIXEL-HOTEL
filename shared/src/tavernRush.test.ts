import { describe, expect, it } from 'vitest';
import { newTavernRush, RUSH_MS, RUSH_TARGET, rushServe } from './tavernRush.ts';

describe('tavern night rush', () => {
  it('counts orders from opening through exactly 90 seconds and freezes at three', () => {
    expect(RUSH_MS).toBe(90_000);
    expect(RUSH_TARGET).toBe(3);
    const start = newTavernRush();
    const first = rushServe(start, 0);
    const second = rushServe(first, 30_000);
    const done = rushServe(second, 90_000);
    expect(start).toEqual({ served: 0, finishedMs: null });
    expect(first).toEqual({ served: 1, finishedMs: null });
    expect(second).toEqual({ served: 2, finishedMs: null });
    expect(done).toEqual({ served: 3, finishedMs: 90_000 });
    expect(rushServe(done, 90_000)).toBe(done);
  });

  it('keeps the original finish time even when all three orders land at opening', () => {
    const done = [0, 0, 0].reduce(rushServe, newTavernRush());
    expect(done).toEqual({ served: 3, finishedMs: 0 });
    expect(rushServe(done, 1)).toBe(done);
  });

  it.each([-1, 90_001, NaN, Infinity])('ignores a serve at %s ms', (elapsedMs) => {
    const two = rushServe(rushServe(newTavernRush(), 100), 200);
    expect(rushServe(two, elapsedMs)).toBe(two);
  });
});
