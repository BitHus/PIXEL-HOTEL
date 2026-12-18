import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { RoadTavern } from '../realm/roadFolkPlan.ts';
import { guestWalkNow, pathMs, peekGapMs, peekWho, TW_LATE_MAX_MS, TW_PEEK_FIRST_MS, TW_PEEK_GAP_MS, TW_PEEK_LINES, TW_WALK_MAX_MS, TW_WALK_PX_S, TW_WALKERS_MAX, wayIndex } from './tavernWalk.ts';

const open = (inMs: number, nextId = -5, room = 3): RoadTavern => ({ open: true, arrival: { inMs, nextId }, room });

describe('TW-NPC guests on the square (a picture of the tavern timer)', () => {
  it('nobody walks while closed, full, unknown or with no timer', () => {
    expect(guestWalkNow(1, null, 10_000, null)).toBeNull();
    expect(guestWalkNow(1, { ...open(5_000), open: false }, 10_000, null)).toBeNull();
    expect(guestWalkNow(1, open(5_000, -5, 0), 10_000, null)).toBeNull();
    expect(guestWalkNow(1, { open: true, arrival: null, room: 3 }, 10_000, null)).toBeNull();
  });

  it('starts when the timer is down to the walk, never early, never long after, never twice', () => {
    expect(guestWalkNow(1, open(20_000), 10_000, null)).toBeNull();
    const go = guestWalkNow(1, open(10_000), 10_000, null);
    expect(go).not.toBeNull();
    expect(go!.ids[0]).toBe(-5);
    expect(guestWalkNow(1, open(10_000), 10_000, -5)).toBeNull();
    expect(guestWalkNow(1, open(10_000 - TW_LATE_MAX_MS - 1), 10_000, null)).toBeNull();
  });

  it('a too long way shows nobody', () => {
    expect(guestWalkNow(1, open(TW_WALK_MAX_MS + 1), TW_WALK_MAX_MS + 1, null)).toBeNull();
  });

  it('never more walkers than the cap or the free places; ids are the guests ids, counting down', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1e6 }), fc.integer({ min: -9999, max: -1 }), fc.integer({ min: 1, max: 5 }), (seed, id, room) => {
        const go = guestWalkNow(seed, open(8_000, id, room), 8_000, null);
        if (!go) return;
        expect(go.ids.length).toBeGreaterThanOrEqual(1);
        expect(go.ids.length).toBeLessThanOrEqual(Math.min(TW_WALKERS_MAX, room));
        go.ids.forEach((x, k) => expect(x).toBe(id - k));
        expect(go.delays[0]).toBe(0);
      }),
    );
  });
});

describe('TW-NPC a passer-by at the closed door', () => {
  it('gaps fall in their ranges and are the same for the same input', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1e6 }), fc.integer({ min: 0, max: 50 }), (seed, k) => {
        const g = peekGapMs(seed, k);
        const r = k === 0 ? TW_PEEK_FIRST_MS : TW_PEEK_GAP_MS;
        expect(g).toBeGreaterThanOrEqual(r[0]);
        expect(g).toBeLessThanOrEqual(r[1]);
        expect(peekGapMs(seed, k)).toBe(g);
        const w = peekWho(seed, k);
        expect(w.look).toBeGreaterThan(0); // never a guest id (those are negative)
        expect(TW_PEEK_LINES).toContain(w.line);
      }),
    );
  });

  it('a way index is in range; a path takes length / speed', () => {
    for (let id = -50; id < 50; id++) {
      const w = wayIndex(id, 3);
      expect(w).toBeGreaterThanOrEqual(0);
      expect(w).toBeLessThan(3);
    }
    expect(wayIndex(7, 1)).toBe(0);
    expect(pathMs([{ x: 0, y: 0 }, { x: TW_WALK_PX_S, y: 0 }, { x: TW_WALK_PX_S, y: TW_WALK_PX_S }])).toBeCloseTo(2000);
  });
});
