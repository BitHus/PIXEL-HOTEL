// WA4 FISH BY PLACE, WEATHER AND HOUR: the condition rule, the cast hint and the data rows.
import { describe, expect, it } from 'vitest';
import { BASE_CATCH_TYPES, CATCH_TYPES, FISH_TYPES } from './fish.ts';
import { castHintOf, catchAllowed, catchFavoured, hoursName, inHours, whenHolds, whenLabel, WATER_BIOMES, type FishConditions } from './fishWhen.ts';
import { isPaletteName } from './palette.ts';

// Hour 10 = no hour fish (MI-12 put the sunspot bream at 11-15, so midday is hour news now).
const at = (o: Partial<FishConditions> = {}): FishConditions => ({ biome: 'meadow', weather: 'clear', hour: 10, ...o });

describe('inHours / whenHolds', () => {
  it('hour ranges are [from, to) and wrap past midnight', () => {
    expect(inHours(21, [21, 5])).toBe(true);
    expect(inHours(4.9, [21, 5])).toBe(true);
    expect(inHours(5, [21, 5])).toBe(false);
    expect(inHours(12, [21, 5])).toBe(false);
    expect(inHours(17, [17, 21])).toBe(true);
    expect(inHours(21, [17, 21])).toBe(false);
    expect(inHours(-1, [21, 5])).toBe(true); // 23:00
  });
  it('every given field must hold; within a field any value does', () => {
    const w = { biomes: ['desert', 'rock'] as const, weather: ['rain'] as const };
    expect(whenHolds({ ...w, biomes: [...w.biomes], weather: [...w.weather] }, at({ biome: 'rock', weather: 'rain' }))).toBe(true);
    expect(whenHolds({ biomes: ['desert'], weather: ['rain'] }, at({ biome: 'desert' }))).toBe(false);
    expect(whenHolds({}, at())).toBe(true);
  });
});

describe('catchAllowed / catchFavoured', () => {
  const only = { when: { weather: ['rain' as const] }, only: true };
  const likes = { when: { weather: ['rain' as const] } };
  it('an `only` row bites only while its conditions hold, never without conditions', () => {
    expect(catchAllowed(only, at({ weather: 'rain' }))).toBe(true);
    expect(catchAllowed(only, at())).toBe(false);
    expect(catchAllowed(only, null)).toBe(false);
  });
  it('a row without `only` always bites; its `when` only puts it to the front', () => {
    expect(catchAllowed(likes, null)).toBe(true);
    expect(catchFavoured(likes, at({ weather: 'rain' }))).toBe(true);
    expect(catchFavoured(likes, at())).toBe(false);
    expect(catchFavoured({}, at())).toBe(false);
  });
});

describe('the fish data (WA4 rows)', () => {
  it('the 12 old fish keep their ids and none of them is `only`', () => {
    const old = ['mudfin', 'reed_minnow', 'pebble_perch', 'silver_dace', 'pond_loach', 'lantern_carp', 'stripe_pike', 'moss_catfish', 'copper_trout', 'moonscale_eel', 'glass_sturgeon', 'old_king_barbel'];
    for (const id of old) expect(BASE_CATCH_TYPES.some((c) => c.id === id), id).toBe(true);
  });
  it('10 WA4 + 8 MI-12 + 9 funny `only` fish: unique ids, a hint each, valid conditions and icons, sizes in order', () => {
    const only = CATCH_TYPES.filter((c) => c.only);
    expect(only.length).toBe(27);
    expect(new Set(CATCH_TYPES.map((c) => c.id)).size).toBe(CATCH_TYPES.length);
    for (const c of only) {
      expect(c.kind).toBe('fish');
      // MI-12: the Northlight char; 30 Dec: + three of the funny twelve.
      expect(c.rank === 'legendary', c.id).toBe(['northlight_char', 'cask_carp', 'rainbow_wrasse', 'nightsky_betta'].includes(c.id));
      expect(c.hint && c.hint.length <= 44, c.id).toBe(true);
      expect(c.when && (c.when.biomes || c.when.weather || c.when.hours), c.id).toBeTruthy();
      for (const b of c.when?.biomes ?? []) expect(WATER_BIOMES).toContain(b);
      for (const w of c.when?.weather ?? []) expect(['clear', 'drizzle', 'rain', 'snow']).toContain(w);
      expect(c.icon.shape).toBe('fish');
      for (const col of c.icon.colors) expect(isPaletteName(col), `${c.id} ${col}`).toBe(true);
      expect(c.minCm! < c.maxCm!).toBe(true);
    }
  });
  it('the place, weather and night fish cover desert, forest, rock, snow, rain, snow fall and night', () => {
    const only = FISH_TYPES.filter((c) => c.only);
    for (const b of ['desert', 'forest', 'rock', 'snow'] as const) expect(only.some((c) => c.when?.biomes?.includes(b)), b).toBe(true);
    for (const w of ['rain', 'snow'] as const) expect(only.some((c) => c.when?.weather?.includes(w)), w).toBe(true);
    expect(only.some((c) => c.when?.hours && inHours(0, c.when.hours))).toBe(true);
  });
  it('the frostfin char says both its ways, and never talks over the legendary char of the same water', () => {
    const frostfin = CATCH_TYPES.find((c) => c.id === 'frostfin_char')!;
    expect(whenLabel(frostfin.when)).toBe('in snow, or in snowmelt water');
    expect(castHintOf(CATCH_TYPES, at({ biome: 'snow' }))).toMatch(/^Snowmelt water: a north-light/);
    expect(castHintOf(CATCH_TYPES, at({ weather: 'snow' }))).toBe(frostfin.hint);
  });
  it('every hint is short', () => {
    for (const c of CATCH_TYPES) if (c.hint) expect(c.hint.length, c.id).toBeLessThanOrEqual(44);
  });
});

describe('castHintOf / whenLabel', () => {
  it('weather news beats the hour, the hour beats the place', () => {
    // MI-12: rain now also brings the Stormwhisker (ultra rare): the higher rank wins within the same news; a water without ultra rares keeps the trout.
    expect(castHintOf(CATCH_TYPES, at({ weather: 'rain' }))).toBe('Rain: a big whiskered shadow stirs.');
    expect(castHintOf(CATCH_TYPES, at({ weather: 'rain' }), ['common', 'rare'])).toBe('Rain brings the copper trout.');
    expect(castHintOf(CATCH_TYPES, at({ hour: 12 }))).toBe('Midday sun: yellow stripes dance by.'); // 30 Dec: the bumble angelfish (ultra rare)
    expect(castHintOf(CATCH_TYPES, at({ hour: 12 }), ['common', 'rare'])).toBe('Midday sun: sunspot bream bask near the top.');
    expect(castHintOf(CATCH_TYPES, at({ biome: 'desert', hour: 0 }))).toMatch(/^Night water/);
    expect(castHintOf(CATCH_TYPES, at({ biome: 'desert' }))).toMatch(/^Sandy water/);
    expect(castHintOf(CATCH_TYPES, at({ biome: 'mixed' }))).toBeNull();
  });
  it('only the ranks the water holds give a hint', () => {
    expect(castHintOf(CATCH_TYPES, at({ weather: 'rain' }), ['common'])).toBe('Rain on the water: darters dart up.');
  });
  it('labels read as short phrases', () => {
    expect(whenLabel({ weather: ['rain'] })).toBe('in rain');
    expect(whenLabel({ biomes: ['desert'] })).toBe('sandy water');
    expect(whenLabel({ hours: [21, 5] })).toBe('at night');
    expect(whenLabel(undefined)).toBeNull();
    expect(hoursName([5, 9])).toBe('at dawn');
    expect(hoursName([17, 21])).toBe('at dusk');
  });
});
