// LIVELY WORLDS flags: all five default OFF; ?life=1 turns all on, ?life=0 all off, anything else keeps the config values.
import { describe, expect, it } from 'vitest';
import { AREA_SOUND_ENABLED, DAILY_FINDS_ENABLED, LAND_JOBS_ENABLED, REALM_LIFE_ENABLED, SKY_CLOCK_ENABLED } from '../config/realmLife.ts';
import { LIFE_FLAGS_DEFAULT, lifeFlagsOf } from './lifeFlags.ts';

const OFF = { life: false, finds: false, jobs: false, sound: false, sky: false };
const ON = { life: true, finds: true, jobs: true, sound: true, sky: true };

describe('lifeFlagsOf', () => {
  it('the live flags are all off until the owner has looked (plan 3)', () => {
    expect([REALM_LIFE_ENABLED, DAILY_FINDS_ENABLED, LAND_JOBS_ENABLED, AREA_SOUND_ENABLED, SKY_CLOCK_ENABLED]).toEqual([false, false, false, false, false]);
    expect(lifeFlagsOf(null)).toEqual(OFF);
  });
  it('?life=1 turns all five on (LW7 sky included), ?life=0 all five off, other values keep the defaults', () => {
    const mixed = { life: true, finds: false, jobs: true, sound: false, sky: true };
    expect(lifeFlagsOf('1')).toEqual(ON);
    expect(lifeFlagsOf('1', mixed)).toEqual(ON);
    expect(lifeFlagsOf('0', ON)).toEqual(OFF);
    for (const q of [null, '', 'yes', '2']) expect(lifeFlagsOf(q, mixed)).toEqual(mixed);
  });
  it('never hands out the shared default object', () => {
    const f = lifeFlagsOf(null);
    f.life = true;
    expect(LIFE_FLAGS_DEFAULT.life).toBe(REALM_LIFE_ENABLED);
  });
});
