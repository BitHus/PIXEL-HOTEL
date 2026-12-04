// LW13 BOOK OF THE LAND: the SIGHTINGS of this device (critters seen, weather seen on the land). Look-only facts the client alone can
// see, so they are NOT in the save: one small localStorage entry, never a reward, never counted for the Land tab's percent. The rules
// (which keys exist, parse, add) are shared/src/bookLand.ts; this file only reads and writes the entry.
import { addSightings, parseSightings, type LandSightings } from '@pixel-hotel/shared';

export const LAND_SIGHTINGS_KEY = 'pb_land_sightings';

interface TextStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const store = (): TextStore | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

/** The device's sightings ({} when storage is off or the entry is broken). */
export function loadSightings(s: TextStore | null = store()): LandSightings {
  try {
    return parseSightings(s?.getItem(LAND_SIGHTINGS_KEY) ?? null);
  } catch {
    return {};
  }
}

/** Notes what is seen now; writes only when something is new. Returns true when the list grew. */
export function noteSightings(keys: readonly (string | null)[], at: number, s: TextStore | null = store()): boolean {
  if (!s || keys.length === 0) return false;
  const old = loadSightings(s);
  const next = addSightings(old, keys, at);
  if (next === old) return false;
  try {
    s.setItem(LAND_SIGHTINGS_KEY, JSON.stringify(next));
  } catch {
    return false;
  }
  return true;
}
