// LIVELY WORLDS flags (docs/PLAN-LIVELY-WORLDS-4DEC.md 3): the five kill switches of config/realmLife.ts plus the owner's one URL switch.
// `?life=1` turns all five on for that page, `?life=0` turns all five off, anything else keeps the config values. Pure: the query value
// and the config values are passed in (the client reads location once: client/src/api/lifeFlags.ts).
import { AREA_SOUND_ENABLED, DAILY_FINDS_ENABLED, LAND_JOBS_ENABLED, REALM_FOLK_ENABLED, REALM_LIFE_ENABLED, SKY_CLOCK_ENABLED } from '../config/realmLife.ts';

export interface LifeFlags {
  /** LW1 meadow life (draw only). */
  life: boolean;
  /** LW3 daily wild finds. */
  finds: boolean;
  /** LW2 land jobs (daily quests with area 'land'). */
  jobs: boolean;
  /** LW4 area sound. */
  sound: boolean;
  /** LW7 sky clock + weather (looks only; realm/sky.ts skyAt). */
  sky: boolean;
  /** A6 land calm: the land's people (road folk + walking guests); only drawn while `life` is on too. */
  folk: boolean;
}

/** The config values (the live defaults). */
export const LIFE_FLAGS_DEFAULT: Readonly<LifeFlags> = {
  life: REALM_LIFE_ENABLED,
  finds: DAILY_FINDS_ENABLED,
  jobs: LAND_JOBS_ENABLED,
  sound: AREA_SOUND_ENABLED,
  sky: SKY_CLOCK_ENABLED,
  folk: REALM_FOLK_ENABLED,
};

/** The flags for one page: `query` = the value of `life` in the address (null when absent). */
export function lifeFlagsOf(query: string | null, defaults: Readonly<LifeFlags> = LIFE_FLAGS_DEFAULT): LifeFlags {
  if (query === '1') return { life: true, finds: true, jobs: true, sound: true, sky: true, folk: true };
  if (query === '0') return { life: false, finds: false, jobs: false, sound: false, sky: false, folk: false };
  return { ...defaults };
}
