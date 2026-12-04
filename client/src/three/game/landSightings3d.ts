// LW13 BOOK OF THE LAND: notes what the player SEES on the land (critters drawn in view, the weather over the land) in the device's
// sightings list (client/src/api/landSightings.ts). Behind the realm life flag; a slow check, no frame work, no GameAPI call, no save.
import { LAND_SIGHTINGS_CHECK_MS, critterSightingKey, weatherSightingKey } from '@pixel-hotel/shared';
import { lifeFlags } from '../../api/lifeFlags.ts';
import { noteSightings } from '../../api/landSightings.ts';
import { takeCrittersShown } from '../realm/critterSeenNow.ts';
import { realmSkyNow } from '../realm/realmSkyNow.ts';

/** What is in sight now, as sighting keys (pure but for the two hooks it reads). */
export function sightingsNow(): (string | null)[] {
  const sky = realmSkyNow();
  return [...takeCrittersShown().map(critterSightingKey), sky ? weatherSightingKey(sky.weather, sky.weatherAmount) : null];
}

/** Starts the slow check (once, from the 3D game's wiring). `now` = the API clock. Returns a stop function. */
export function startLandSightings(now: () => number): () => void {
  if (!lifeFlags().life) return () => {};
  const id = setInterval(() => noteSightings(sightingsNow(), now()), LAND_SIGHTINGS_CHECK_MS);
  return () => clearInterval(id);
}
