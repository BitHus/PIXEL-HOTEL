// PURE (ambienceMix.test.ts): I3 AMBIENT SOUND maths. What each looping bed layer should do in a place, the Ambience slider -> gain,
// and the seamless noise loop. Nothing here touches WebAudio; ambienceBed.ts plays it.

export type BedScene = 'tavern' | 'outdoor';
/** LW4 AREA SOUND: where on the island you stand (client/src/three/audio/soundZone3d.ts soundZoneAt); outdoors only, null = the plain outdoor bed. */
export type SoundZone = 'lake' | 'coast' | 'pine' | 'stones' | 'mill';
/** LW4 RAIN BED: the weather of the realm sky as the bed modifier needs it (kind 'clear' = no modifier). */
export type BedWeather = { kind: 'clear' | 'drizzle' | 'rain' | 'snow'; amount: number };
export type BedLayer = 'rumble' | 'murmur' | 'hearth' | 'wind' | 'air';
export const BED_LAYERS: readonly BedLayer[] = ['rumble', 'murmur', 'hearth', 'wind', 'air'];

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** Slider 0..1 -> gain factor. Squared so it feels even; 0.6 (the default) = 1; 0 = 0 (the bed is off); 2.8 at 1. */
export function ambienceGain(v: number): number {
  const r = clamp01(v) / 0.6;
  return r * r;
}

/** LW4: the bed of each zone from the same five layers (quiet: the plain outdoor wind is 0.028). Lake = slow lapping (murmur LFO), coast = surf rumble + foam hiss, pine = stronger wind, stones = low hum, mill = soft wind + a low room tone. */
export const ZONE_BEDS: Record<SoundZone, Partial<Record<BedLayer, number>>> = {
  lake: { murmur: 0.014, rumble: 0.006, wind: 0.008 },
  coast: { rumble: 0.03, wind: 0.024, air: 0.008 },
  pine: { wind: 0.05, air: 0.002 },
  stones: { rumble: 0.03, wind: 0.008 },
  mill: { wind: 0.022, rumble: 0.008 },
};

/** LW4 RAIN BED: all layers together stay quiet (like the zone beds, under 0.07). */
export const BED_SUM_MAX = 0.07;

/**
 * LW4 RAIN BED: weather as a MODIFIER on the five layers of the zone bed (no new nodes). Rain = soft patter in the air hiss (highpass) + a little wind;
 * drizzle = quieter and higher (air only, a hair of wind); snow = hush: all layers ducked to 60% at full amount; clear / amount 0 = nothing.
 * Volume follows `amount` 0..1 linearly; the bed's own setTargetAtTime ramp smooths it (no pops). The result sums to at most BED_SUM_MAX.
 */
export function applyWeatherBed(t: Record<BedLayer, number>, w: BedWeather | null): Record<BedLayer, number> {
  if (!w || w.kind === 'clear') return t;
  const a = clamp01(w.amount);
  if (a <= 0) return t;
  const o = { ...t };
  if (w.kind === 'rain') {
    o.air += 0.026 * a;
    o.wind += 0.008 * a;
  } else if (w.kind === 'drizzle') {
    o.air += 0.012 * a;
    o.wind += 0.003 * a;
  } else {
    const duck = 1 - 0.4 * a;
    o.wind *= duck;
    o.air *= duck;
    o.rumble *= duck;
  }
  const sum = BED_LAYERS.reduce((s, l) => s + o[l], 0);
  if (sum > BED_SUM_MAX) for (const l of BED_LAYERS) o[l] *= BED_SUM_MAX / sum;
  return o;
}

/**
 * Target gain of every layer (before the slider) for a place: the tavern has a low room rumble, a warm hearth hum and a murmur that grows
 * with the crowd (0..1); outdoors has a soft wind (a touch stronger at night) and a faint air hiss by day. The rest are 0 (fade out).
 */
export function bedTargets(scene: BedScene | null, crowd: number, night: boolean, zone: SoundZone | null = null, weather: BedWeather | null = null): Record<BedLayer, number> {
  const c = clamp01(crowd);
  const t: Record<BedLayer, number> = { rumble: 0, murmur: 0, hearth: 0, wind: 0, air: 0 };
  if (scene === 'tavern') {
    t.rumble = 0.026;
    t.hearth = 0.012;
    t.murmur = 0.012 + 0.05 * c;
  } else if (scene === 'outdoor' && zone) {
    const z = ZONE_BEDS[zone];
    const k = night ? 1.15 : 1;
    for (const l of BED_LAYERS) t[l] = (z[l] ?? 0) * k;
  } else if (scene === 'outdoor') {
    t.wind = night ? 0.034 : 0.028;
    t.air = night ? 0 : 0.004;
  }
  return scene === 'outdoor' ? applyWeatherBed(t, weather) : t;
}

/** Scales the gains of a one-shot cue's parts by the slider (ambienceGain) so wind, birds and the hearth follow it too. */
export function scaleParts<T extends { g: number }>(parts: readonly T[], factor: number): T[] {
  return parts.map((p) => ({ ...p, g: p.g * factor }));
}

/**
 * A loopable noise buffer of `n` samples. The tail (`fade` samples that would run past the end) is crossfaded EQUAL POWER into the head,
 * so the loop point has no click and no dip in level. `rng` gives 0..1.
 */
export function seamlessNoise(n: number, fade: number, rng: () => number): Float32Array {
  const f = Math.max(1, Math.min(fade, n >> 1));
  const raw = new Float32Array(n + f);
  for (let i = 0; i < raw.length; i++) raw[i] = rng() * 2 - 1;
  const out = raw.slice(0, n);
  for (let i = 0; i < f; i++) {
    const a = (i / f) * (Math.PI / 2);
    out[i] = raw[i]! * Math.sin(a) + raw[n + i]! * Math.cos(a);
  }
  return out;
}
