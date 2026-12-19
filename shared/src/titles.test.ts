import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { FISH_TYPES } from './fish.ts';
import type { GameState } from './gameState.ts';
import { createNewPlayer } from './newPlayer.ts';
import { RANKS } from './ranks.ts';
import { bestTitle, earnedTitles, TITLES, titleById } from './titles.ts';
import type { SeenMap } from './types.ts';

const fresh = createNewPlayer(undefined, 0);
const withSeen = (extra: SeenMap, more: Partial<GameState['player']> = {}, renown = 0): GameState => ({
  ...fresh,
  player: { ...fresh.player, seen: { ...fresh.player.seen, ...extra }, ...more },
  tavern: { ...fresh.tavern, renown },
});
const n = (count: number) => ({ count, firstSeenAt: 1 });

describe('D24 player titles (derived, read only)', () => {
  it('data: unique ids, a known rank, a positive threshold, a short name', () => {
    expect(new Set(TITLES.map((t) => t.id)).size).toBe(TITLES.length);
    for (const t of TITLES) {
      expect(RANKS).toContain(t.rank);
      expect(t.rule.min).toBeGreaterThan(0);
      expect(t.name.length).toBeLessThanOrEqual(20);
      expect(t.name).not.toMatch(/\binn\b/i);
      expect(titleById(t.id)).toBe(t);
    }
    // rare things look rare: every rank has at least one title
    for (const r of RANKS) expect(TITLES.some((t) => t.rank === r)).toBe(true);
  });

  it('a new player has no title', () => {
    expect(earnedTitles(fresh)).toEqual([]);
    expect(bestTitle(fresh)).toBeNull();
  });

  it('served counts add up over every served:<item> key', () => {
    expect(bestTitle(withSeen({ 'served:root_ale': n(20), 'served:roasted_turnip': n(4) }))).toBeNull();
    expect(bestTitle(withSeen({ 'served:root_ale': n(20), 'served:roasted_turnip': n(5) }))?.id).toBe('tapster');
    expect(bestTitle(withSeen({ 'served:root_ale': n(300) }))?.id).toBe('barkeep');
  });

  it('an elder only MET (count 0) is no hunt; one felled is', () => {
    expect(bestTitle(withSeen({ 'elder:slime': n(0) }))).toBeNull();
    expect(bestTitle(withSeen({ 'elder:slime': n(1) }))?.id).toBe('elder_hunter');
    expect(bestTitle(withSeen({ 'elder:slime': n(6), 'elder:bat': n(4) }))?.id).toBe('elder_slayer');
  });

  it('weigh-in weeks count weeks with a mark, fish count catches, mine and renown read their fields', () => {
    expect(bestTitle(withSeen({ 'weighin:2900': n(1), 'weighin:2901': n(0), 'weighin:2902': n(2) }))).toBeNull();
    expect(bestTitle(withSeen({ 'weighin:2900': n(1), 'weighin:2901': n(3), 'weighin:2902': n(2) }))?.id).toBe('weigh_in_regular');
    expect(bestTitle(withSeen({ [FISH_TYPES[0]!.id]: n(20), [FISH_TYPES[1]!.id]: n(5) }))?.id).toBe('angler');
    expect(bestTitle(withSeen({}, { mineDeepest: 3 }))?.id).toBe('delver');
    expect(bestTitle(withSeen({}, { mineDeepest: 7 }))?.id).toBe('deep_delver');
    expect(bestTitle(withSeen({}, {}, 12_000))?.id).toBe('landmark_keeper');
  });

  it('the best title is the highest rank, then the first in the data', () => {
    const s = withSeen({ 'enemy:bone_king': n(1), 'felled:tree': n(40), hearthstar: n(1) }, { mineDeepest: 7 });
    expect(earnedTitles(s).map((t) => t.id)).toEqual(['legend_of_the_road', 'kingsbane', 'deep_delver', 'woodcutter', 'delver']);
    expect(bestTitle(s)?.id).toBe('legend_of_the_road');
    expect(bestTitle(withSeen({ 'enemy:bone_king': n(1) }, { mineDeepest: 7 }))?.id).toBe('kingsbane');
  });

  it('property: more of everything never loses the title rank (monotone)', () => {
    const keys = ['served:root_ale', 'elder:slime', 'enemy:bone_king', 'felled:tree', FISH_TYPES[0]!.id];
    fc.assert(
      fc.property(fc.array(fc.nat(3000), { minLength: keys.length, maxLength: keys.length }), fc.nat(10), fc.nat(20), (counts, depth, extra) => {
        const seen = Object.fromEntries(keys.map((k, i) => [k, n(counts[i]!)]));
        const more = Object.fromEntries(keys.map((k, i) => [k, n(counts[i]! + extra)]));
        const a = bestTitle(withSeen(seen, { mineDeepest: depth }));
        const b = bestTitle(withSeen(more, { mineDeepest: depth + 1 }));
        expect(RANKS.indexOf(b?.rank ?? 'common') >= RANKS.indexOf(a?.rank ?? 'common')).toBe(true);
        if (a) expect(b).not.toBeNull();
      }),
      { numRuns: 80 },
    );
  });
});
