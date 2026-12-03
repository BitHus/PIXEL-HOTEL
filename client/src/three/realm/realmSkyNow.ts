// LW7 -> LW4 HOOK: the realm's sky and weather NOW, for readers outside the realm lane (the area-sound rain bed). realm3d.ts writes it every
// frame while the sky clock runs outdoors (lifeFlags().sky); null when the clock is off or the avatar is not in the realm. Read-only.
import type { SkyKey, Weather } from '@pixel-hotel/shared';

export interface RealmSkyNow {
  phase: SkyKey;
  /** 0..1 daylight. */
  light: number;
  weather: Weather;
  /** 0..1 how strong the weather is now (fades at the 3 h block edges). */
  weatherAmount: number;
}

let now: RealmSkyNow | null = null;

/** The realm's sky now (null = no sky clock outdoors now). The rain bed: weather 'rain' | 'drizzle' at volume ~ weatherAmount. */
export function realmSkyNow(): RealmSkyNow | null {
  return now;
}

/** realm3d.ts only. */
export function setRealmSkyNow(s: RealmSkyNow | null): void {
  now = s;
}
