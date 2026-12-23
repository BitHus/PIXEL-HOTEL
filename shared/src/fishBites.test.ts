import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { atJetty, BITES_MAX, bitesNow } from './fishBites.ts';
import { FISH_SPOT_SLOT_MS, LAKE_PIER } from './config.ts';
import { BASE_CATCH_TYPES } from './fish.ts';
import { castPool, fishSpotsAt } from './fishSpots.ts';
import type { SeenMap } from './types.ts';

const T0 = Date.UTC(2026, 11, 23, 12);
const FISH = BASE_CATCH_TYPES.filter((c) => c.kind === 'fish').map((c) => c.id);
const seenOf = (ids: readonly string[]): SeenMap => Object.fromEntries(ids.map((id) => [id, { count: 1, firstSeenAt: 1 }]));

describe('what bites now', () => {
  it('2 or 3 different fish that can really bite, one of them new while there is one left', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 5000 }), fc.integer({ min: 0, max: 23 }), fc.subarray(FISH), (slot, hour, got) => {
        const now = T0 + slot * FISH_SPOT_SLOT_MS;
        const seen = seenOf(got);
        const list = bitesNow(now, hour, seen);
        expect(new Set(list.map((b) => b.id)).size).toBe(list.length);
        expect(list.length).toBeLessThanOrEqual(BITES_MAX);
        if (got.length < FISH.length) expect(list.length).toBeGreaterThanOrEqual(2);
        for (const s of fishSpotsAt(now).spots) {
          expect(list.some((b) => b.id === s.featured)).toBe(true);
          expect(castPool({ depth: s.depth, spot: s }).some((c) => c.id === s.featured && c.weight > 0)).toBe(true);
        }
        for (const b of list) {
          expect(FISH.some((id) => id === b.id)).toBe(true);
          expect(b.fresh).toBe(!got.some((id) => id === b.id));
        }
        expect(list.some((b) => b.fresh)).toBe(got.length < FISH.length);
      }),
    );
  });
  it('the new one follows the hour: the eel at night, the carp at dusk', () => {
    const seen = seenOf(FISH.filter((id) => !['moonscale_eel', 'lantern_carp', 'mudfin'].includes(id)));
    // A slot whose hot spots feature none of the three.
    let now = T0;
    while (fishSpotsAt(now).spots.some((s) => !seen[s.featured])) now += FISH_SPOT_SLOT_MS;
    const fresh = (hour: number): string | undefined => bitesNow(now, hour, seen).find((b) => b.fresh)?.id;
    expect(fresh(23)).toBe('moonscale_eel');
    expect(fresh(18)).toBe('lantern_carp');
    expect(fresh(12)).toBe('mudfin');
  });
  it('stays the same until the hot spots move', () => {
    const start = Math.floor(T0 / FISH_SPOT_SLOT_MS) * FISH_SPOT_SLOT_MS;
    expect(bitesNow(start, 12, {})).toEqual(bitesNow(start + FISH_SPOT_SLOT_MS - 1, 12, {}));
  });
  it('the jetty: on the planks and one step beside them, not across the pond', () => {
    expect(atJetty({ x: LAKE_PIER.x + 40, y: LAKE_PIER.y + 16 })).toBe(true);
    expect(atJetty({ x: LAKE_PIER.x - 20, y: LAKE_PIER.y + 16 })).toBe(true);
    expect(atJetty({ x: LAKE_PIER.x + LAKE_PIER.w + 120, y: LAKE_PIER.y })).toBe(false);
  });
});
