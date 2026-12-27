// WA4 FISH BY PLACE, WEATHER AND HOUR (owner 4 Dec: "the water's surroundings decide the fish"; docs/RESEARCH-WORLD-ACTIVITIES-4DEC.md A6).
// A catch row in fish.json may carry ONE condition set `when` { biomes, weather, hours }. With `only: true` the fish bites ONLY while every
// given condition holds (the new place / weather / night fish); without it the fish just comes to the FRONT then (weight x the region
// boost within its own rank, like a region fish). Pure: the conditions of a cast are passed in (the water's biome from realm/waterBiome.ts,
// the weather from realm/sky.ts skyAt, the local hour); no clock, no rng. The lakeside room and the W6 tavern pond pass no conditions, so
// they keep the base table (no `only` fish) exactly. "Taste, not rate": realm/waterFish.ts regionWaitMult stretches the bite wait by the
// value a richer table adds, so value per hour never rises (balanceWorld gate).
import type { CatchType } from './fish.ts';
import type { Rank } from './types.ts';

/** The surroundings of a water body (realm/waterBiome.ts classifies them). */
export type WaterBiome = 'desert' | 'meadow' | 'forest' | 'rock' | 'snow' | 'mixed';
export const WATER_BIOMES: readonly WaterBiome[] = ['desert', 'meadow', 'forest', 'rock', 'snow', 'mixed'];

/** The sky's weather (= realm/sky.ts Weather). */
export type FishWeather = 'clear' | 'drizzle' | 'rain' | 'snow';

/** A condition set: every GIVEN field must hold; within a field any listed value does. */
export interface FishWhen {
  biomes?: WaterBiome[];
  weather?: FishWeather[];
  /** Local hours [from, to): wraps past midnight when from > to ([21, 5] = 21:00 to 04:59). */
  hours?: [number, number];
  /** Another set that will do as well (the frostfin char: falling snow, or snowmelt water all year). */
  or?: Omit<FishWhen, 'or'>;
}

/** The conditions of one cast. */
export interface FishConditions {
  biome: WaterBiome;
  weather: FishWeather;
  /** Local hour 0..24. */
  hour: number;
}

/** True when the hour lies in [from, to) (wrapping past midnight when from > to). */
export function inHours(hour: number, [from, to]: readonly [number, number]): boolean {
  const h = ((hour % 24) + 24) % 24;
  return from <= to ? h >= from && h < to : h >= from || h < to;
}

/** True when every given field of `w` holds for `c`. */
export function whenHolds(w: FishWhen, c: FishConditions): boolean {
  if (w.or && whenHolds(w.or, c)) return true;
  if (w.biomes && !w.biomes.includes(c.biome)) return false;
  if (w.weather && !w.weather.includes(c.weather)) return false;
  if (w.hours && !inHours(c.hour, w.hours)) return false;
  return true;
}

/** True when the catch can bite under `c` (no conditions = only the base fish: every row without `only`). */
export function catchAllowed(t: Pick<CatchType, 'when' | 'only'>, c?: FishConditions | null): boolean {
  if (!t.only) return true;
  return !!c && !!t.when && whenHolds(t.when, c);
}

/** True when the catch is favoured now: a row with `when` (only or not) whose conditions hold. */
export function catchFavoured(t: Pick<CatchType, 'when'>, c?: FishConditions | null): boolean {
  return !!c && !!t.when && whenHolds(t.when, c);
}

const RANK_ORDER: readonly Rank[] = ['common', 'rare', 'ultra_rare', 'legendary'];
/** A weather or hour condition is news ("rain brings ..."); a place is always there. */
const newsOf = ({ or, ...w }: FishWhen, c: FishConditions): number => (or && !whenHolds(w, c) ? newsOf(or, c) : w.weather ? 2 : w.hours ? 1 : 0);

/**
 * The cast hint of a water now: the `hint` line of the catch the conditions favour most (weather first, then hour, then place; the
 * higher rank within that), only among `ranks` when given (the ranks the water can bite). Null = nothing special bites here now.
 */
export function castHintOf(types: readonly CatchType[], c: FishConditions, ranks?: readonly Rank[]): string | null {
  let best: CatchType | null = null;
  const score = (t: CatchType): number => newsOf(t.when!, c) * 10 + RANK_ORDER.indexOf(t.rank);
  for (const t of types) {
    if (!t.hint || !catchFavoured(t, c)) continue;
    if (ranks && !ranks.includes(t.rank)) continue;
    if (!best || score(t) > score(best)) best = t;
  }
  return best?.hint ?? null;
}

/** The Book's short "where and when" for a catch with conditions (null = none): "rain; night", "sandy water". */
export function whenLabel(w: FishWhen | undefined): string | null {
  if (!w) return null;
  const parts: string[] = [];
  if (w.biomes) parts.push(w.biomes.map((b) => BIOME_WATER_NAME[b]).join(' or '));
  if (w.weather) parts.push(`in ${w.weather.join(' or ')}`);
  if (w.hours) parts.push(hoursName(w.hours));
  const other = whenLabel(w.or);
  return parts.length > 0 ? parts.join(', ') + (other ? `, or in ${other}` : '') : null;
}

/** How a biome's water reads in a line. */
export const BIOME_WATER_NAME: Readonly<Record<WaterBiome, string>> = {
  desert: 'sandy water',
  meadow: 'meadow water',
  forest: 'forest water',
  rock: 'rock pools',
  snow: 'snowmelt water',
  mixed: 'any water',
};

/** "at night" / "at dawn" / "at dusk" / "by day" / "from 9 to 12". */
export function hoursName([from, to]: readonly [number, number]): string {
  if (inHours(23, [from, to]) && inHours(2, [from, to]) && !inHours(12, [from, to])) return 'at night';
  if (from >= 4 && to <= 9 && from < to) return 'at dawn';
  if (from >= 17 && to <= 22 && from < to) return 'at dusk';
  if (from >= 8 && to <= 18 && from < to) return 'by day';
  return `from ${from} to ${to}`;
}
