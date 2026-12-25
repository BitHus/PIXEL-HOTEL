// LW7 SKY CLOCK + WEATHER, the 3D LOOK (docs/PLAN-LIVELY-WORLDS-4DEC.md LW7; rules: shared/src/realm/sky.ts skyAt). PURE: the colour table
// per sky key (Endesga 32 mixes only), the blend by ambient.t, the weather mood (greyer sky, weaker sun, a slightly darker wet ground),
// the sun / moon direction for the shadow (continuous through sunrise and sunset), the window / lantern glow and the particle count.
// OUTSIDE ONLY: realm3d.ts reads this behind lifeFlags().sky; the indoor light rig never does. Tested in skyLook.test.ts.
import { paletteColor, type PaletteName, type SkyKey, type SkyState, type Weather } from '@pixel-hotel/shared';

export type Rgb = readonly [number, number, number];
/** A palette mix: a, b, share of b (0 = a). */
type Mix = readonly [PaletteName, PaletteName, number];

interface SkyRow {
  sky: Mix;
  hemi: Mix;
  ground: Mix;
  hemiI: number;
  sun: Mix;
  sunI: number;
}

/** The look per sky key. R22-PLACE (22 Dec, "washed out"): less flat
 * light from above and a stronger sun, so tops, sides and shadows part and the colours keep their own hue. */
export const SKY_TABLE: Readonly<Record<SkyKey, SkyRow>> = {
  night: { sky: ['night', 'navy', 0.15], hemi: ['steel', 'sky', 0.2], ground: ['outline', 'night', 0.25], hemiI: 1.9, sun: ['silver', 'sky', 0.3], sunI: 1.6 },
  dawn: { sky: ['rose', 'steel', 0.45], hemi: ['skin', 'white', 0.75], ground: ['tan', 'slate', 0.7], hemiI: 1.6, sun: ['skin', 'white', 0.65], sunI: 1.8 },
  day: { sky: ['sky', 'white', 0.35], hemi: ['sky', 'white', 0.72], ground: ['tan', 'silver', 0.5], hemiI: 1.75, sun: ['white', 'sand', 0.18], sunI: 2.8 },
  golden: { sky: ['skin', 'rose', 0.35], hemi: ['silver', 'white', 0.5], ground: ['tan', 'steel', 0.5], hemiI: 1.6, sun: ['sand', 'white', 0.5], sunI: 2.5 },
  dusk: { sky: ['plum', 'dusk', 0.5], hemi: ['silver', 'orchid', 0.12], ground: ['slate', 'plum', 0.3], hemiI: 1.45, sun: ['skin', 'white', 0.45], sunI: 1.8 },
};

/** MW6 SNOW LIGHT (Midwinter on the land): snow is the palest ground, so the warm rows above turn it into orange sand at golden hour and
 * dusk and into one white sheet at noon. Under snow the LIGHT parts of each row are cooler and a little softer (blue shade from the sky,
 * a peach-rose low sun, never gold); the sky colours stay the rows' own.
 * TESTER 19 DEC M4 (the snowy land at evening and night read as open water): the plain night row lights everything steel-sky blue, so
 * white snow came out the same mid blue as the ponds. Under snow the night light is a pale lilac-silver with a cream moon: snow reads
 * grey-lilac and a touch brighter, water keeps its own deep blue (its colour is blue, the light no longer is).
 * WARM LAND 23 DEC (playtest: a grey-mauve blur in the evening): dawn, golden hour and dusk are a cool blue sky against a warm orange sun
 * now (lilac against rose was one mauve); the warmth near the player comes from the way lantern and uWarm (realmChunks.ts).
 * TRUE COLOURS 25 DEC (owner: never yellow; the golden hour painted grass olive and the path orange): here and in SKY_TABLE the light on
 * things is near white at every hour, the hour itself shows in the sky, the length of the shadows and the lamps. */
export const SNOW_LIGHT: Readonly<Partial<Record<SkyKey, Omit<SkyRow, 'sky'>>>> = {
  dawn: { hemi: ['silver', 'sky', 0.1], ground: ['slate', 'steel', 0.5], hemiI: 1.2, sun: ['sand', 'white', 0.6], sunI: 1.8 },
  day: { hemi: ['sky', 'white', 0.62], ground: ['slate', 'silver', 0.5], hemiI: 1.35, sun: ['cream', 'white', 0.25], sunI: 2.6 },
  golden: { hemi: ['silver', 'sky', 0.1], ground: ['steel', 'tan', 0.35], hemiI: 1.15, sun: ['sand', 'white', 0.55], sunI: 2.1 },
  dusk: { hemi: ['silver', 'sky', 0.12], ground: ['slate', 'steel', 0.4], hemiI: 1.25, sun: ['sand', 'white', 0.6], sunI: 1.5 },
  night: { hemi: ['silver', 'orchid', 0.16], ground: ['dusk', 'plum', 0.35], hemiI: 1.25, sun: ['silver', 'cream', 0.3], sunI: 1.2 },
};

/** How grey the sky turns, how much the sun weakens and how wet the ground reads at full weather (amount 1). */
export const WEATHER_MOOD: Readonly<Record<Weather, { grey: number; greyTo: PaletteName; sunCut: number; hemiCut: number; wet: number }>> = {
  clear: { grey: 0, greyTo: 'steel', sunCut: 0, hemiCut: 0, wet: 0 },
  drizzle: { grey: 0.25, greyTo: 'steel', sunCut: 0.3, hemiCut: 0.08, wet: 0.5 },
  rain: { grey: 0.45, greyTo: 'slate', sunCut: 0.5, hemiCut: 0.15, wet: 1 },
  snow: { grey: 0.3, greyTo: 'silver', sunCut: 0.35, hemiCut: 0.05, wet: 0 },
};
/** The ground multiply at full wetness (1 - this): slightly darker, no new render pass. */
export const WET_DARKEN = 0.12;
/** Window / lantern glow: GLOW_DAY by full daylight, 1 by night. */
export const GLOW_DAY = 0.35;
/** The sun's shadow never comes from lower than this (long shadows widen the shadow sweep and the triangle count). */
export const SUN_MIN_EL = 30;
/** Particles at full weather: rain streaks and the snow flakes (snowfall3d SNOW_COUNT holds 240). */
export const RAIN_MAX = 260;
export const SNOW_MAX = 240;

export function hexRgb(hex: string): Rgb {
  const n = Number.parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const lerpRgb = (a: Rgb, b: Rgb, t: number): Rgb => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const mixOf = (m: Mix): Rgb => lerpRgb(hexRgb(paletteColor(m[0])), hexRgb(paletteColor(m[1])), m[2]);

export interface SkyLook {
  sky: Rgb;
  hemi: Rgb;
  ground: Rgb;
  hemiI: number;
  sun: Rgb;
  sunI: number;
  /** 0..1 ground wetness (the chunk tint darkens by WET_DARKEN * wet). */
  wet: number;
  /** 0..1 window and lantern glow (GLOW_DAY by day, 1 at night). */
  glow: number;
  /** 0..1 darkness (1 - daylight): the lantern posts light up with it. */
  dark: number;
  /** Fireflies and night critters: the land counts as night. */
  night: boolean;
}

/**
 * The look of a sky state: the table rows from -> to blended by ambient.t, then the weather mood by weatherAmount. `daySky` = a season's
 * day sky (Midwinter) in place of the day row's sky colour. `snowy` = the land lies under snow (MW6: the SNOW_LIGHT rows light it).
 */
export function skyLook(s: SkyState, daySky: Rgb | null = null, snowy = false): SkyLook {
  const rowOf = (k: SkyKey): SkyRow => {
    const r = SKY_TABLE[k];
    const w = snowy ? SNOW_LIGHT[k] : undefined;
    return w ? { ...w, sky: r.sky } : r;
  };
  const a = rowOf(s.ambient.from);
  const b = rowOf(s.ambient.to);
  const t = Math.max(0, Math.min(1, s.ambient.t));
  const skyOf = (k: SkyKey, r: SkyRow): Rgb => (k === 'day' && daySky ? daySky : mixOf(r.sky));
  const mood = WEATHER_MOOD[s.weather];
  const w = Math.max(0, Math.min(1, s.weatherAmount));
  const sky = lerpRgb(lerpRgb(skyOf(s.ambient.from, a), skyOf(s.ambient.to, b), t), hexRgb(paletteColor(mood.greyTo)), mood.grey * w);
  const light = Math.max(0, Math.min(1, s.light));
  return {
    sky,
    hemi: lerpRgb(mixOf(a.hemi), mixOf(b.hemi), t),
    ground: lerpRgb(mixOf(a.ground), mixOf(b.ground), t),
    hemiI: lerp(a.hemiI, b.hemiI, t) * (1 - mood.hemiCut * w),
    sun: lerpRgb(mixOf(a.sun), mixOf(b.sun), t),
    sunI: lerp(a.sunI, b.sunI, t) * (1 - mood.sunCut * w),
    wet: mood.wet * w,
    glow: GLOW_DAY + (1 - GLOW_DAY) * (1 - light),
    dark: 1 - light,
    night: light < 0.3,
  };
}

/**
 * Where the shadow light stands relative to the avatar (length `len`): the sun by day; by night the moon, which runs back west -> south ->
 * east so the direction never jumps at sunrise or sunset. Elevation clamped to [SUN_MIN_EL, 90). x = east, z = south (toward the camera).
 */
export function sunOffset(elDeg: number, azDeg: number, len: number): { x: number; y: number; z: number } {
  const az = elDeg >= 0 ? azDeg : (((540 - azDeg) % 360) + 360) % 360;
  const el = (Math.max(SUN_MIN_EL, Math.min(89, Math.abs(elDeg))) * Math.PI) / 180;
  const a = (az * Math.PI) / 180;
  const h = len * Math.cos(el);
  return { x: h * Math.sin(a), y: len * Math.sin(el), z: -h * Math.cos(a) };
}

export type PrecipKind = 'none' | 'rain' | 'snow';

/**
 * The falling particles now: drizzle and rain = rain streaks, snow = flakes; count by weatherAmount (drizzle a third of rain). Low quality
 * and reduced motion = none (no particle movement); Effects Light = half.
 */
export function precipOf(weather: Weather, amount: number, o: { low: boolean; reduced: boolean; light: boolean }): { kind: PrecipKind; count: number } {
  if (weather === 'clear' || o.low || o.reduced || amount <= 0) return { kind: 'none', count: 0 };
  const scale = Math.min(1, amount) * (o.light ? 0.5 : 1);
  if (weather === 'snow') return { kind: 'snow', count: Math.round(SNOW_MAX * scale) };
  const n = Math.round(RAIN_MAX * scale * (weather === 'drizzle' ? 0.35 : 1));
  return n > 0 ? { kind: 'rain', count: n } : { kind: 'none', count: 0 };
}

/** A debug hour from the page query (?hour=18.5): 0..24, else null. */
export function hourOverrideFrom(search: string): number | null {
  const m = /[?&]hour=([0-9.]+)/.exec(search);
  if (!m) return null;
  const h = Number(m[1]);
  return Number.isFinite(h) && h >= 0 && h <= 24 ? h % 24 : null;
}

/** A debug weather from the page query (?weather=rain, at full amount): drizzle / rain / snow / clear, else null. */
export function weatherOverrideFrom(search: string): { weather: Weather; amount: number } | null {
  const m = /[?&]weather=([a-z]+)/.exec(search);
  const w = m?.[1];
  return w === 'clear' || w === 'drizzle' || w === 'rain' || w === 'snow' ? { weather: w, amount: w === 'clear' ? 0 : 1 } : null;
}
