import { describe, expect, it } from 'vitest';
import { hitDueIn, predictHit, queueHit } from './hitFeel.ts';
import { HIT_QUEUE_MAX } from './config/blocks.ts';

describe('W-B5 instant feel', () => {
  it('predicts a crack with the share, then the break on the last hit', () => {
    expect(predictHit(0, 4)).toEqual({ kind: 'cracked', hits: 1, share: 0.25 });
    expect(predictHit(2, 4)).toEqual({ kind: 'cracked', hits: 3, share: 0.75 });
    expect(predictHit(3, 4)).toEqual({ kind: 'broken', hits: 4, share: 1 });
    expect(predictHit(0, 1)?.kind).toBe('broken');
  });
  it('cannot predict a block that never breaks', () => {
    expect(predictHit(0, null)).toBeNull();
    expect(predictHit(0, 0)).toBeNull();
  });
  it('queues at most HIT_QUEUE_MAX (2) and then drops', () => {
    let p = 0;
    const got: boolean[] = [];
    for (let i = 0; i < 4; i++) {
      const q = queueHit(p);
      p = q.pending;
      got.push(q.queued);
    }
    expect(HIT_QUEUE_MAX).toBe(2);
    expect(got).toEqual([true, true, false, false]);
    expect(p).toBe(2);
  });
  it('the next hit is due when the cooldown is over', () => {
    expect(hitDueIn(null, 100, 250)).toBe(0);
    expect(hitDueIn(1000, 1100, 250)).toBe(150);
    expect(hitDueIn(1000, 1300, 250)).toBe(0);
  });
});
