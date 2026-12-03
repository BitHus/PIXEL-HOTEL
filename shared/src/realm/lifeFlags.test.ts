// LIVELY WORLDS flags: all four default OFF; ?life=1 turns all on, ?life=0 all off, anything else keeps the config values.
import { describe, expect, it } from 'vitest';
import { AREA_SOUND_ENABLED, DAILY_FINDS_ENABLED, LAND_JOBS_ENABLED, REALM_LIFE_ENABLED } from '../config/realmLife.ts';
import { LIFE_FLAGS_DEFAULT, lifeFlagsOf } from './lifeFlags.ts';

describe('lifeFlagsOf', () => {
  it('the live flags are all off until the owner has looked (plan 3)', () => {
    expect([REALM_LIFE_ENABLED, DAILY_FINDS_ENABLED, LAND_JOBS_ENABLED, AREA_SOUND_ENABLED]).toEqual([false, false, false, false]);
    expect(lifeFlagsOf(null)).toEqual({ life: false, finds: false, jobs: false, sound: false });
  });
  it('?life=1 turns all four on, ?life=0 all four off, other values keep the defaults', () => {
    const on = { life: true, finds: true, jobs: true, sound: true };
    const mixed = { life: true, finds: false, jobs: true, sound: false };
    expect(lifeFlagsOf('1')).toEqual(on);
    expect(lifeFlagsOf('1', mixed)).toEqual(on);
    expect(lifeFlagsOf('0', on)).toEqual({ life: false, finds: false, jobs: false, sound: false });
    for (const q of [null, '', 'yes', '2']) expect(lifeFlagsOf(q, mixed)).toEqual(mixed);
  });
  it('never hands out the shared default object', () => {
    const f = lifeFlagsOf(null);
    f.life = true;
    expect(LIFE_FLAGS_DEFAULT.life).toBe(REALM_LIFE_ENABLED);
  });
});
