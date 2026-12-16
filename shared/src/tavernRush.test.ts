import { describe, expect, it } from 'vitest';
import { canReplayRush, newTavernRush, openingRush, replayRush, RUSH_MS, RUSH_TARGET, rushServe, serveRushRound } from './tavernRush.ts';

describe('tavern night rush', () => {
  it('lets a finished rush race again and remembers the faster result and the original score', () => {
    const first = [1000, 2500, 45000].reduce(serveRushRound, openingRush());
    const retry = replayRush(first, 51000);
    expect(retry.attempt.served).toBe(0);
    expect(serveRushRound(retry, 50999)).toBe(retry);
    const faster = [60000, 70000, 80000].reduce(serveRushRound, retry);
    expect(faster.bestMs).toBe(29000);
    const slower = [100000, 110000, 140000].reduce(serveRushRound, replayRush(faster, 90000));
    expect(slower.bestMs).toBe(29000);
    expect(slower.attempt.finishedMs).toBe(50000);
    expect(slower.opening).toEqual(first.attempt);
  });

  it('allows a retry after a timeout but never consumes the inclusive deadline or last round', () => {
    const incomplete = serveRushRound(openingRush(), 10000);
    expect(replayRush(incomplete, RUSH_MS)).toBe(incomplete);
    const second = replayRush(incomplete, RUSH_MS + 1);
    expect(second.opening?.served).toBe(1);
    expect(replayRush(second, second.startMs)).toBe(second);
    expect(canReplayRush(second, 210000)).toBe(true);
    expect(canReplayRush(second, 210001)).toBe(false);
    expect(canReplayRush(second, NaN)).toBe(false);
  });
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
