import { describe, expect, it } from 'vitest';
import { WEIGH_IN_ENABLED, WEIGH_IN_MARKS } from './config.ts';
import { weekStartMs } from './cravings.ts';
import { createNewPlayer } from './newPlayer.ts';
import { weighInBookLine, weighInRecord } from './bookWeighIn.ts';
import type { SeenMap } from './types.ts';
import { markCm, weighCmKey, weighInCatch, weighInTarget, weighPaidKey } from './weighIn.ts';

const W = 2900;
const mark = (w: number, cm: number, paid: number): SeenMap => ({
  [weighCmKey(w)]: { count: cm, firstSeenAt: 1 },
  ...(paid > 0 ? { [weighPaidKey(w)]: { count: paid, firstSeenAt: 1 } } : {}),
});

describe('Book weigh-in record', () => {
  it('nothing weighed in = no line (a new save stays calm)', () => {
    expect(weighInRecord({})).toEqual({ weeks: 0, best: null });
    expect(weighInBookLine(createNewPlayer(undefined, 0).player.seen)).toBeNull();
    expect(weighInBookLine({ 'weighcm:abc': { count: 3, firstSeenAt: 1 }, [weighCmKey(W)]: { count: 0, firstSeenAt: 1 } })).toBeNull();
  });

  it('the best week: highest mark first, then nearest the top of the size range, then the latest', () => {
    const f1 = weighInTarget(W);
    const f2 = weighInTarget(W + 1);
    const seen: SeenMap = { ...mark(W, f1.maxCm!, 1), ...mark(W + 1, markCm(f2, 0.7), 2), ...mark(W + 5, weighInTarget(W + 5).minCm!, 0) };
    const r = weighInRecord(seen);
    expect(r.weeks).toBe(3);
    expect(r.best).toEqual({ week: W + 1, name: f2.name, cm: markCm(f2, 0.7), mark: WEIGH_IN_MARKS[1]!.id });
    // Same mark: the catch nearer its fish's top wins.
    const tie = weighInRecord({ ...mark(W, f1.maxCm!, 1), ...mark(W + 1, f2.minCm! + 1, 1) });
    expect(tie.best?.week).toBe(W);
    // A paid count past the marks never breaks the name.
    expect(weighInRecord(mark(W, f1.maxCm!, 9)).best?.mark).toBe(WEIGH_IN_MARKS[WEIGH_IN_MARKS.length - 1]!.id);
  });

  it.runIf(WEIGH_IN_ENABLED)('reads what weighInCatch writes, and writes nothing itself', () => {
    const at = weekStartMs(W) + 3_600_000;
    const s0 = createNewPlayer(undefined, at - 1);
    const fish = weighInTarget(W);
    const s1 = weighInCatch(s0, fish.id, markCm(fish, WEIGH_IN_MARKS[0]!.share), at)!.state;
    const seen = s1.player.seen;
    const copy = JSON.stringify(seen);
    expect(weighInBookLine(seen)).toBe(`Weigh-ins: 1 week. Best: ${fish.name}, ${markCm(fish, WEIGH_IN_MARKS[0]!.share)} cm, ${WEIGH_IN_MARKS[0]!.id} mark.`);
    expect(JSON.stringify(seen)).toBe(copy);
    const two = { ...seen, ...mark(W + 1, weighInTarget(W + 1).minCm!, 0) };
    expect(weighInBookLine(two)).toMatch(/^Weigh-ins: 2 weeks\. Best: /);
  });
});
