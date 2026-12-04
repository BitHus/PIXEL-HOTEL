// FV7 WATERING trial switches for this page (docs/PLAN-FARM-REVIVAL-4DEC.md FV7): ?water=1 turns watering on (the can, rain) while the
// config kill switch WATERING_ENABLED stays false; ?water=0 forces it off. ?weather=rain|drizzle|snow|clear (the LW7 debug sky) is also
// the API's weather for rain watering. Read ONCE from the address; no Settings row, no save field. LocalGameAPI.watering /
// weatherForce override both (tests).
import type { Weather } from '@pixel-hotel/shared';

const WEATHERS: readonly Weather[] = ['clear', 'drizzle', 'rain', 'snow'];

/** The ?water= switch of an address: true, false or null (no switch: the config flag decides). Pure. */
export function waterFlagFrom(search: string): boolean | null {
  const q = new URLSearchParams(search).get('water');
  return q === '1' || q === 'on' ? true : q === '0' || q === 'off' ? false : null;
}

/** The ?weather= debug weather of an address, or null. Pure. */
export function weatherFlagFrom(search: string): Weather | null {
  const q = new URLSearchParams(search).get('weather');
  return q && (WEATHERS as readonly string[]).includes(q) ? (q as Weather) : null;
}

const search = (): string => {
  try {
    return typeof location === 'undefined' ? '' : location.search;
  } catch {
    return '';
  }
};

/** This page's ?water= switch (null = none). */
export const pageWaterFlag = (): boolean | null => waterFlagFrom(search());
/** This page's ?weather= debug weather (null = none). */
export const pageWeatherFlag = (): Weather | null => weatherFlagFrom(search());
