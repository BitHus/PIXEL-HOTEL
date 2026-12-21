import { SURPRISE_TIERS } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { emptyQueue, enqueue, flyDelay, FLY_MS, glintAt, hopHeight, nextUp, OPEN_MAX_MS, phaseAt, SURPRISE_QUEUE_MAX, TIER_LOOK, wiggleAngle } from './surpriseOpen.ts';

describe('surprise opening clock', () => {
  it('wiggle + open never take longer than 0.9 s, and match the spec per tier', () => {
    for (const t of SURPRISE_TIERS) expect(TIER_LOOK[t].wiggleMs + TIER_LOOK[t].openMs).toBeLessThanOrEqual(OPEN_MAX_MS);
    expect(TIER_LOOK.bronze).toMatchObject({ wiggles: 1, wiggleMs: 200, sparks: 0 });
    expect(TIER_LOOK.silver).toMatchObject({ wiggles: 2, wiggleMs: 300, sparks: 6 });
    expect(TIER_LOOK.gold).toMatchObject({ wiggles: 2, wiggleMs: 450, hop: true, sparks: 12 });
    expect(TIER_LOOK.diamond).toMatchObject({ wiggles: 3, wiggleMs: 700, lightSlit: true, sparks: 18 });
  });

  it('every tier is bigger than the one below (shape and size, not only colour)', () => {
    for (let i = 1; i < SURPRISE_TIERS.length; i++) expect(TIER_LOOK[SURPRISE_TIERS[i]!].scale).toBeGreaterThan(TIER_LOOK[SURPRISE_TIERS[i - 1]!].scale);
  });

  it('phases run wiggle, open, fly, card', () => {
    const L = TIER_LOOK.gold;
    expect(phaseAt('gold', 0, false).phase).toBe('wiggle');
    expect(phaseAt('gold', L.wiggleMs + 1, false).phase).toBe('open');
    expect(phaseAt('gold', L.wiggleMs + L.openMs + 1, false).phase).toBe('fly');
    expect(phaseAt('gold', L.wiggleMs + L.openMs + FLY_MS + 1, false).phase).toBe('card');
  });

  it('reduced motion goes straight to the card, no wiggle', () => {
    for (const t of SURPRISE_TIERS) expect(phaseAt(t, 0, true).phase).toBe('card');
  });

  it('the wiggle is still outside its window; only gold hops; bronze never glints', () => {
    expect(wiggleAngle('silver', 0)).toBe(0);
    expect(wiggleAngle('silver', 400)).toBe(0);
    expect(Math.abs(wiggleAngle('silver', 40))).toBeGreaterThan(0);
    expect(hopHeight('gold', 200)).toBeGreaterThan(0);
    expect(hopHeight('silver', 150)).toBe(0);
    for (let ms = 0; ms < 7000; ms += 50) expect(glintAt('bronze', ms)).toBe(0);
    expect(glintAt('silver', 150)).toBeGreaterThan(0.9);
    expect(glintAt('silver', 1500)).toBe(0);
  });

  it('items leave the container in order, the last one last', () => {
    expect(flyDelay(0, 3)).toBe(0);
    expect(flyDelay(2, 3)).toBeGreaterThan(flyDelay(1, 3));
    expect(flyDelay(0, 1)).toBe(0);
  });
});

describe('surprise queue', () => {
  it('keeps at most 3 waiting; the rest fold into the last card', () => {
    let q = emptyQueue<number>();
    for (let i = 1; i <= 5; i++) q = enqueue(q, i);
    expect(q.waiting).toEqual([1, 2, 3]);
    expect(q.waiting.length).toBe(SURPRISE_QUEUE_MAX);
    expect(q.folded).toEqual([4, 5]);
    let r = nextUp(q, false, false);
    expect(r.item).toBe(1);
    expect(r.extra).toEqual([]);
    r = nextUp(r.q, false, false);
    r = nextUp(r.q, false, false);
    expect(r.item).toBe(3);
    expect(r.extra).toEqual([4, 5]);
    expect(r.q).toEqual(emptyQueue());
  });

  it('never starts while busy (a fight, a pour) or while one is showing', () => {
    const q = enqueue(emptyQueue<string>(), 'a');
    expect(nextUp(q, true, false).item).toBeNull();
    expect(nextUp(q, false, true).item).toBeNull();
    expect(nextUp(q, true, false).q).toBe(q);
    expect(nextUp(q, false, false).item).toBe('a');
  });
});
