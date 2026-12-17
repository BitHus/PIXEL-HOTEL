import { describe, expect, it } from 'vitest';
import { BASE_CATCH_TYPES, baitOffers } from '@pixel-hotel/shared';
import { goalCatch, goalComparison, goalHint, goalHook, knownTargets, startGoal, weeklyFish } from './fishGoal.ts';

describe('hook for the chosen fishing goal', () => {
  const bag = Object.freeze({ roasted_turnip: 2, grilled_perch: 1 });
  const pond = baitOffers(bag).find(b => b.dish === 'roasted_turnip')!;

  it('suggests a compatible dish without spending it, including a switch from deep bait', () => {
    const deep = baitOffers(bag).find(b => b.dish === 'grilled_perch')!;
    expect(goalHook('moss_catfish', null, bag)?.offer).toEqual(pond);
    expect(goalHook('moss_catfish', deep, bag)).toBeNull();
    expect(goalHook('lantern_carp', deep, bag)?.offer).toEqual(pond);
    expect(goalHook('moss_catfish', pond, bag)).toBeNull();
    expect(bag.roasted_turnip).toBe(2);
  });

  it('offers an empty hook for a common fish and ignores unowned dishes and untargeted casts', () => {
    expect(goalHook('pebble_perch', pond, bag)).toEqual({ offer: null });
    expect(goalHook('pebble_perch', null, bag)).toBeNull();
    expect(goalHook('moss_catfish', null, { roasted_turnip: 0 })).toBeNull();
    expect(goalHook('', pond, bag)).toBeNull();
    expect(goalHook('cork_float', pond, bag)).toBeNull();
  });
});

describe('weekly fish', () => {
  it('switches at Monday midnight UTC and leaves an active goal and record intact', () => {
    const monday = Date.UTC(2026, 11, 21);
    const before = weeklyFish(monday - 1);
    const records = { [before.id]: 16 };
    const goal = startGoal(before.id, records);
    expect(before).toMatchObject({ changes: '21 Dec UTC', endsAt: monday });
    expect(weeklyFish(monday - 7 * 86_400_000)).toEqual(before);
    expect(weeklyFish(monday).id).not.toBe(before.id);
    expect(goal).toMatchObject({ species: before.id, best: 16 });
    expect(records[before.id]).toBe(16);
  });

  it('features every base fish once per cycle and excludes conditional species and objects', () => {
    const ids = BASE_CATCH_TYPES.filter(f => f.kind === 'fish').map(f => f.id);
    const at = Date.UTC(2026, 11, 16);
    const rotation = ids.map((_, i) => weeklyFish(at + i * 7 * 86_400_000).id);
    expect(new Set(rotation)).toEqual(new Set(ids));
    expect(weeklyFish(at + ids.length * 7 * 86_400_000).id).toBe(rotation[0]);
  });
});

describe('session fishing goal', () => {
  it('compares each catch to the previous best for its species', () => {
    const goal = startGoal('', {});
    expect(goalComparison(goal)).toBe('');
    const first = goalCatch(goal, 'pebble_perch', 21, 0);
    expect(goalComparison(first)).toBe('First catch');
    const shorter = goalCatch(first, 'pebble_perch', 18, 21);
    expect(goalComparison(shorter)).toBe('3 cm short');
    const tied = goalCatch(shorter, 'pebble_perch', 21, 21);
    expect(goalComparison(tied)).toBe('Tied best');
    const record = goalCatch(tied, 'pebble_perch', 24, 21);
    expect(goalComparison(record)).toBe('Best +3 cm');
    expect(goalComparison(goalCatch(record, 'mudfin', 14, 12))).toBe('Best +2 cm');
  });

  it('only offers recorded base fish, excluding things and conditional species', () => {
    expect(knownTargets({})).toEqual([]);
    const found = knownTargets({ mudfin: 0, cork_float: 8, dune_goby: 15, pebble_perch: 19 });
    expect(found.map(f => f.id)).toEqual(['pebble_perch']);
  });

  it('counts casts of the selected species and never lowers its record', () => {
    const goal = startGoal('pebble_perch', { pebble_perch: 21 });
    expect(goalCatch(goal, 'mudfin', 12, 0)).toBe(goal);
    expect(goalCatch(goal, 'pebble_perch', null, 0)).toBe(goal);
    const small = goalCatch(goal, 'pebble_perch', 13, 0);
    expect(small).toMatchObject({ catches: 1, cm: 13, best: 21 });
    expect(goalCatch(small, 'pebble_perch', 24, 21)).toMatchObject({ catches: 2, best: 24 });
  });

  it('lets a new player catch any fish and compares like species only', () => {
    const first = startGoal('', {});
    expect(goalCatch(first, 'cork_float', null, 0)).toBe(first);
    const one = goalCatch(first, 'pebble_perch', 21, 0);
    expect(goalCatch(one, 'mudfin', 12, 14)).toMatchObject({ catches: 2, last: 'mudfin', best: 14 });
  });

  it('points to supper and warns when bait excludes a common fish', () => {
    const bait = baitOffers({ roasted_turnip: 1 })[0]!;
    expect(goalHint('pebble_perch', null)).toContain('Grilled perch');
    expect(goalHint('pebble_perch', bait)).toContain('Remove bait');
    expect(goalHint('moss_catfish', bait)).toContain('Catfish chowder');
  });

  it('uses the same ready recipe as the catch card and always prioritises incompatible bait', () => {
    const bag = { pebble_perch: 1, potato: 1, roasted_turnip: 1 };
    expect(goalHint('pebble_perch', null, bag)).toBe('Cook now: Pebble perch pie');
    expect(goalHint('pebble_perch', baitOffers(bag)[0]!, bag)).toBe('Remove bait for this fish.');
    expect(goalHint('mudfin', null, bag)).toBe('Catch 1 for Mudfin fritters');
  });

  it('only promises a dish one fish away with known supplies and leaves the bag unchanged', () => {
    const bag = Object.freeze({ reed_minnow: 1 });
    expect(goalHint('reed_minnow', null, bag)).toBe('Catch 1 for Minnow skewers');
    expect(goalHint('reed_minnow', null, {})).toBe('Try cooking Minnow skewers');
    expect(goalHint('reed_minnow', null)).toBe('Try cooking Minnow skewers');
    expect(goalHint('pebble_perch', null, {})).toBe('Try cooking Grilled perch');
    expect(goalHint('dune_goby', null, { dune_goby: 2 })).toBe('');
  });
});
