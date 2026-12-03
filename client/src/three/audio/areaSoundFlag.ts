// LW4 AREA SOUND flag (AREA_SOUND_ENABLED + the owner's page switch `?life=1` on / `?life=0` off). The page value comes from coder A's
// client/src/api/lifeFlags.ts (`.sound`, swapped 4 Dec). Pure part kept for its tests: areaSoundOf(query, configValue).
import { AREA_SOUND_ENABLED } from '@pixel-hotel/shared';
import { lifeFlags } from '../../api/lifeFlags.ts';

/** `query` = the `life` value in the address (null when absent). */
export function areaSoundOf(query: string | null, config: boolean = AREA_SOUND_ENABLED): boolean {
  if (query === '1') return true;
  if (query === '0') return false;
  return config;
}

/** Read once per page (client/src/api/lifeFlags.ts, the one LIVELY WORLDS resolver). */
export function areaSoundOn(): boolean {
  return lifeFlags().sound;
}
