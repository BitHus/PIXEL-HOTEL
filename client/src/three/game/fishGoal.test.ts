import { describe, expect, it } from 'vitest';
import { baitOffers } from '@pixel-hotel/shared';
import { goalCatch, goalHint, knownTargets, startGoal } from './fishGoal.ts';

describe('session fishing goal', () => {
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
});
