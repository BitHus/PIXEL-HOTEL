import { describe, expect, it } from 'vitest';
import { FIRST_GUESTS_PATIENT, FIRST_GUESTS_RENOWN } from './config.ts';
import { firstGuestsPatient, servedTotal } from './firstGuests.ts';
import type { SeenMap } from './types.ts';

const seenOf = (served: Record<string, number>): SeenMap =>
  Object.fromEntries(Object.entries(served).map(([k, n]) => [`served:${k}`, { count: n, firstSeenAt: 0 }]));

describe('CR7: the first guests wait for a learning player', () => {
  it('counts every order handed over, any item', () => {
    expect(servedTotal({} as SeenMap)).toBe(0);
    expect(servedTotal({ ...seenOf({ root_ale: 2, roasted_turnip: 1 }), slime: { count: 9, firstSeenAt: 0 } })).toBe(3);
  });
  it('a new tavern is patient until the third serve', () => {
    expect(firstGuestsPatient({} as SeenMap, 0)).toBe(true);
    expect(firstGuestsPatient(seenOf({ root_ale: FIRST_GUESTS_PATIENT - 1 }), 20)).toBe(true);
    expect(firstGuestsPatient(seenOf({ root_ale: FIRST_GUESTS_PATIENT }), 20)).toBe(false);
  });
  it('an old save with renown but no served counts is never a learner', () => {
    expect(firstGuestsPatient({} as SeenMap, FIRST_GUESTS_RENOWN)).toBe(false);
  });
});
