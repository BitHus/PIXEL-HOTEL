// LW7 SKY CLOCK + WEATHER (= DC1 outdoors part; docs/PLAN-LIVELY-WORLDS-4DEC.md LW7; owner YES 4 Dec: the land sky follows the REAL local
// hour, the night toggle overrides). Pure: the local hour, the local day number, the land seed, the season and the override are passed in;
// no clock, no Math.random. OUTSIDE ONLY: the indoor tavern light rig never reads this. Weather NEVER hurts: it only changes looks,
// sound and which critters are out. Numbers: config/realmLife.ts (SKY_*, WEATHER_*); kill switch SKY_CLOCK_ENABLED (?life=1).
import {
  SKY_KEYS,
  SKY_SUN_MAX_DEG,
  SKY_SUNRISE_H,
  SKY_SUNSET_H,
  WEATHER_BLOCK_H,
  WEATHER_FADE_H,
  WEATHER_RAIN_OF_WET,
  WEATHER_SNOW_SHARE,
  WEATHER_WET_SHARE,
} from '../config/realmLife.ts';
import type { SeasonId } from '../seasons.ts';
import { ihash } from './gen2/imath.ts';

export type SkyKey = 'night' | 'dawn' | 'day' | 'golden' | 'dusk';
export type Weather = 'clear' | 'drizzle' | 'rain' | 'snow';

export interface SkyOptions {
  /** The outdoor season of the day (seasons.ts seasonAt(...)?.id): Midwinter swaps rain for snow. */
  season?: SeasonId | null;
  /** The night toggle (and a debug day): forces the sky key and sun; the weather stays the clock's. */
  override?: 'night' | 'day' | null;
}

export interface SkyState {
  /** The sky key nearest in the blend (from while t < 0.5, else to). */
  phase: SkyKey;
  /** The ambient colour blend: the renderer lerps its colour table from `from` to `to` by `t` (0..1). Continuous over the hour. */
  ambient: { from: SkyKey; to: SkyKey; t: number };
  /** Daylight amount 0..1 (night 0, noon 1), continuous. */
  light: number;
  /** Sun elevation in degrees (> 0 above the horizon, negative at night) and azimuth in degrees (90 east at sunrise, 180 south at noon,
   * 270 west at sunset, through north at night). Both continuous. */
  sunElevationDeg: number;
  sunAzimuthDeg: number;
  weather: Weather;
  /** 0..1: how strong the weather is now (fades at block edges where the neighbour block differs; 0 for clear). */
  weatherAmount: number;
}

const DAY_H = 24;
const BLOCKS_PER_DAY = DAY_H / WEATHER_BLOCK_H;
/** Weather salt (any fixed number; changing it reshuffles every land's weather). */
const WEATHER_SALT = 0x5c7a11;

/** The local hour 0..24 of a moment: `tzOffsetMin` = minutes EAST of UTC (= -Date.getTimezoneOffset()), passed in by the client. */
export function localHourOf(nowMs: number, tzOffsetMin: number): number {
  const ms = nowMs + tzOffsetMin * 60_000;
  return (((ms % 86_400_000) + 86_400_000) % 86_400_000) / 3_600_000;
}

/** The local day number (days since 1970-01-01 in local time) of a moment; the weather's day key. */
export function localDayKey(nowMs: number, tzOffsetMin: number): number {
  return Math.floor((nowMs + tzOffsetMin * 60_000) / 86_400_000);
}

const wrapHour = (h: number): number => (Number.isFinite(h) ? ((h % DAY_H) + DAY_H) % DAY_H : 0);

/** The ambient blend and light at an hour (the key points wrap round midnight). */
function keyBlend(h: number): { from: SkyKey; to: SkyKey; t: number; light: number } {
  const n = SKY_KEYS.length;
  for (let i = 0; i < n; i++) {
    const a = SKY_KEYS[i]!;
    const b = SKY_KEYS[(i + 1) % n]!;
    const bh = i + 1 < n ? b.h : b.h + DAY_H;
    const hh = h < a.h ? h + DAY_H : h;
    if (hh >= a.h && hh < bh) {
      const t = (hh - a.h) / (bh - a.h);
      return { from: a.key, to: b.key, t, light: a.light + (b.light - a.light) * t };
    }
  }
  const k = SKY_KEYS[0]!;
  return { from: k.key, to: k.key, t: 0, light: k.light };
}

/** The sun at an hour: a sine arc between sunrise and sunset, the mirrored arc below the horizon at night. */
function sunAt(h: number): { el: number; az: number } {
  const dayLen = SKY_SUNSET_H - SKY_SUNRISE_H;
  const nightLen = DAY_H - dayLen;
  if (h >= SKY_SUNRISE_H && h < SKY_SUNSET_H) {
    const f = (h - SKY_SUNRISE_H) / dayLen;
    return { el: SKY_SUN_MAX_DEG * Math.sin(Math.PI * f), az: 90 + 180 * f };
  }
  const f = (h >= SKY_SUNSET_H ? h - SKY_SUNSET_H : h + DAY_H - SKY_SUNSET_H) / nightLen;
  return { el: -SKY_SUN_MAX_DEG * Math.sin(Math.PI * f), az: (270 + 180 * f) % 360 };
}

/** The weather of ONE hour block (global block number = dayKey * blocks a day + block of the day). Pure, seeded per land. */
export function weatherOfBlock(seed: number, block: number, season: SeasonId | null = null): Weather {
  const day = Math.floor(block / BLOCKS_PER_DAY);
  const inDay = block - day * BLOCKS_PER_DAY;
  const r = ihash(day, inDay, (seed | 0) ^ WEATHER_SALT) / 4_294_967_296;
  if (season === 'midwinter') return r < WEATHER_SNOW_SHARE ? 'snow' : 'clear';
  if (r >= WEATHER_WET_SHARE) return 'clear';
  return r < WEATHER_WET_SHARE * WEATHER_RAIN_OF_WET ? 'rain' : 'drizzle';
}

/** The weather at a local hour of a local day, with its fade at block edges. */
export function weatherAt(localHour: number, dayKey: number, seed: number, season: SeasonId | null = null): { weather: Weather; amount: number } {
  const h = wrapHour(localHour);
  const inDay = Math.min(BLOCKS_PER_DAY - 1, Math.floor(h / WEATHER_BLOCK_H));
  const block = Math.floor(dayKey) * BLOCKS_PER_DAY + inDay;
  const weather = weatherOfBlock(seed, block, season);
  if (weather === 'clear') return { weather, amount: 0 };
  const into = h - inDay * WEATHER_BLOCK_H;
  const left = WEATHER_BLOCK_H - into;
  let amount = 1;
  if (weatherOfBlock(seed, block - 1, season) !== weather) amount = Math.min(amount, into / WEATHER_FADE_H);
  if (weatherOfBlock(seed, block + 1, season) !== weather) amount = Math.min(amount, left / WEATHER_FADE_H);
  return { weather, amount: Math.max(0, Math.min(1, amount)) };
}

/** THE SKY of the land at a local hour (0..24, fractions = minutes) of local day `dayKey`, for land `seed`. */
export function skyAt(localHour: number, dayKey: number, seed: number, opts: SkyOptions = {}): SkyState {
  const h = opts.override === 'night' ? 0 : opts.override === 'day' ? 12 : wrapHour(localHour);
  const k = keyBlend(h);
  const sun = sunAt(h);
  const w = weatherAt(localHour, dayKey, seed, opts.season ?? null);
  return {
    phase: k.t < 0.5 ? k.from : k.to,
    ambient: { from: k.from, to: k.to, t: k.t },
    light: k.light,
    sunElevationDeg: sun.el,
    sunAzimuthDeg: sun.az,
    weather: w.weather,
    weatherAmount: w.amount,
  };
}
