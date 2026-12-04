// WA3 RARE CRITTER OF THE WEATHER (docs/RESEARCH-WORLD-ACTIVITIES-4DEC.md A3; ref Pokemon GO weather spawns, ACNH rare bugs): ONE rare,
// look-only critter per sky mood (snow fox in snow, glow frog in rain or at night, mist heron at dawn, silver hare at golden hour; none by
// plain day and dusk), out in RARE_CRITTER_BLOCK_CHANCE of the 3 h weather blocks of a land (seeded). It sits near the avatar (client
// critterPlan.ts rareCritterSpot), at most one, and lets you look RARE_CRITTER_STAY_MS before it leaves. Seeing it adds a Book of the Land
// sighting (device only, bookLand.json rare rows). No item, no money, no catching. Pure: sky, season, seed and block are passed in.
import { RARE_CRITTER_BLOCK_CHANCE, WEATHER_BLOCK_H } from '../config/realmLife.ts';
import type { SeasonId } from '../seasons.ts';
import { ihash } from './gen2/imath.ts';
import type { SkyKey, Weather } from './sky.ts';

export type RareCritterKind = 'mist_heron' | 'glow_frog' | 'silver_hare' | 'snow_fox';
export const RARE_CRITTER_KINDS: readonly RareCritterKind[] = ['mist_heron', 'glow_frog', 'silver_hare', 'snow_fox'];

/** The rare critter the sky allows (null = none): snow / Midwinter night = snow fox; rain, drizzle or a clear night = glow frog; dawn = heron; golden hour = hare. */
export function rareCritterOf(sky: { phase: SkyKey; weather: Weather }, season: SeasonId | null = null): RareCritterKind | null {
  if (sky.weather === 'snow' || (season === 'midwinter' && sky.phase === 'night')) return 'snow_fox';
  if (sky.weather === 'rain' || sky.weather === 'drizzle') return 'glow_frog';
  if (sky.phase === 'night') return 'glow_frog';
  if (sky.phase === 'dawn') return 'mist_heron';
  if (sky.phase === 'golden') return 'silver_hare';
  return null;
}

/** Salt of the block draw (any fixed number). */
const RARE_SALT = 0x7a3e11;

/** True when the rare critter is out in this 3 h block of the land (seeded; RARE_CRITTER_BLOCK_CHANCE of the blocks). */
export function rareBlockOpen(seed: number, dayKey: number, localHour: number): boolean {
  const inDay = Math.max(0, Math.min(24 / WEATHER_BLOCK_H - 1, Math.floor((((localHour % 24) + 24) % 24) / WEATHER_BLOCK_H)));
  return ihash(Math.floor(dayKey), inDay, (seed | 0) ^ RARE_SALT) / 4_294_967_296 < RARE_CRITTER_BLOCK_CHANCE;
}

/** The rare critter out NOW (null = none): the sky's kind, only in an open block. */
export function rareCritterNow(seed: number, dayKey: number, localHour: number, sky: { phase: SkyKey; weather: Weather }, season: SeasonId | null = null): RareCritterKind | null {
  const kind = rareCritterOf(sky, season);
  return kind && rareBlockOpen(seed, dayKey, localHour) ? kind : null;
}
