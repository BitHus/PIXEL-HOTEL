// SQ6 GROUND + LIGHT GRADE (docs/PLAN-SQUARE-POLISH.md SQ6): the castle square's LIGHT by the hour and its SEASON TINTS. Pure: the hour,
// the date and any override are passed in; no clock, no Math.random. OUTSIDE ONLY (the square): the approved indoor tavern light rig never
// reads this. Colours are Endesga 32 mixes (palette names), returned as sRGB 0..1 for the renderer.
// HOUR GRADE: four looks, dawn peach, day honey, dusk amber, night slate-violet, blended linearly between key hours (continuous at every
// join, wrapping round midnight). It sets the sky, the sky / ground light, the sun and how strong the night glow pools are.
// POOLS: the town's glow pools are additive: TOWN_POOL_SOFT (-30%) and a cap per channel (TOWN_POOL_CAP) keep them off white on pale stone.
// SEASONS: spring / summer / autumn / winter by the UTC month (northern year); each remaps leaf colours, picks bed blooms and lamp banner
// cloth and may scatter leaves. Midwinter's snow stays the festival's own (seasons.json); this is the plain town's year.
import { paletteColor, type PaletteName } from './palette.ts';

export type TownGradeKey = 'dawn' | 'day' | 'dusk' | 'night';
export type TownRgb = readonly [number, number, number];
/** A palette mix: a, b, share of b (0 = all a). */
type Mix = readonly [PaletteName, PaletteName, number];

interface GradeRow {
  sky: Mix;
  hemi: Mix;
  ground: Mix;
  hemiI: number;
  sun: Mix;
  sunI: number;
  /** 0..1: how strong the night glow pools burn (0 by day). */
  pools: number;
}

/** The four looks. TRUE COLOURS (owner 25 Dec: models never look yellow): the hour shows in the sky, the shadows and the lamps; the light on things stays near white
 * (tools/true-colour.mjs measures it in the game, trueColour.test.ts guards it). */
export const TOWN_GRADE: Readonly<Record<TownGradeKey, GradeRow>> = {
  dawn: { sky: ['rose', 'cream', 0.55], hemi: ['skin', 'white', 0.7], ground: ['tan', 'steel', 0.6], hemiI: 1.5, sun: ['skin', 'white', 0.6], sunI: 1.85, pools: 0.3 },
  // 24 DEC (owner: 'the light is a bit strange'): the sky fill had grown stronger than the sun, so nothing threw a clear shadow. The sun leads again.
  day: { sky: ['sky', 'cream', 0.5], hemi: ['silver', 'white', 0.8], ground: ['tan', 'steel', 0.6], hemiI: 1.9, sun: ['cream', 'white', 0.6], sunI: 2.5, pools: 0 },
  dusk: { sky: ['sand', 'plum', 0.45], hemi: ['cream', 'silver', 0.75], ground: ['tan', 'slate', 0.5], hemiI: 1.7, sun: ['sand', 'white', 0.64], sunI: 2.0, pools: 0.5 },
  // NIGHT IS ITS OWN COLOUR SET (23 Dec): blue sky light and a pale blue moon, so orange earth and red roofs go dull and the amber pools stand out.
  // 25 Dec (models keep their own colour): the same night a good step nearer to grey; wood stays brown under it, the blue is in the sky and the shadows.
  night: { sky: ['ink', 'night', 0.6], hemi: ['steel', 'silver', 0.3], ground: ['slate', 'dusk', 0.6], hemiI: 2.35, sun: ['steel', 'silver', 0.65], sunI: 1.15, pools: 1 },
};

/** MW1 SNOWY TOWN LIGHT (Midwinter): the warm rows above turn snow into orange sand at dusk. Under snow the LIGHT parts are cooler (a
 * blue-violet shade from the sky, the low sun stays golden-rose, so dusk is still golden on the lit sides only); sky colours and the glow
 * pools stay the rows' own; the night light is lower (23 Dec: moonlit snow stayed as pale as by day). */
export const TOWN_SNOW_GRADE: Readonly<Partial<Record<TownGradeKey, Omit<GradeRow, 'sky' | 'pools'>>>> = {
  dawn: { hemi: ['silver', 'white', 0.4], ground: ['slate', 'steel', 0.45], hemiI: 1.5, sun: ['skin', 'white', 0.4], sunI: 1.7 },
  day: { hemi: ['silver', 'white', 0.12], ground: ['slate', 'steel', 0.7], hemiI: 3.05, sun: ['gold', 'white', 0.88], sunI: 2.2 },
  dusk: { hemi: ['steel', 'silver', 0.45], ground: ['slate', 'dusk', 0.35], hemiI: 1.9, sun: ['sand', 'white', 0.35], sunI: 1.5 },
  night: { hemi: ['steel', 'silver', 0.4], ground: ['slate', 'steel', 0.25], hemiI: 1.87, sun: ['steel', 'silver', 0.65], sunI: 1.15 },
};

/** The key hours (local, 0..24): night holds until 5, dawn peaks 6.5, honey day 8.5 to 17, dusk peaks 19.5, night from 21 (23 Dec, was 21.5: 21:00 must read as night). */
export const TOWN_GRADE_KEYS: readonly { h: number; key: TownGradeKey }[] = [
  { h: 5, key: 'night' },
  { h: 6.5, key: 'dawn' },
  { h: 8.5, key: 'day' },
  { h: 17, key: 'day' },
  { h: 19.5, key: 'dusk' },
  { h: 21, key: 'night' },
];

/** The hour the plain day look stands for (no clock: the stage's day toggle). */
export const TOWN_DAY_HOUR = 12.5;
/** The hour the plain night look stands for. */
export const TOWN_NIGHT_HOUR = 0;

export interface TownGrade {
  /** The key nearest in the blend. */
  key: TownGradeKey;
  from: TownGradeKey;
  to: TownGradeKey;
  /** 0..1 from `from` to `to`. */
  t: number;
  sky: TownRgb;
  hemi: TownRgb;
  ground: TownRgb;
  hemiI: number;
  sun: TownRgb;
  sunI: number;
  pools: number;
}

const hexRgb = (hex: string): TownRgb => {
  const n = Number.parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const lerpRgb = (a: TownRgb, b: TownRgb, t: number): TownRgb => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const mixOf = (m: Mix): TownRgb => lerpRgb(hexRgb(paletteColor(m[0])), hexRgb(paletteColor(m[1])), m[2]);

/** One look as colours (sRGB 0..1). */
export function townGradeRow(key: TownGradeKey, snow = false): Omit<TownGrade, 'key' | 'from' | 'to' | 't'> {
  const w = snow ? TOWN_SNOW_GRADE[key] : undefined;
  const r: GradeRow = w ? { ...TOWN_GRADE[key], ...w } : TOWN_GRADE[key];
  return { sky: mixOf(r.sky), hemi: mixOf(r.hemi), ground: mixOf(r.ground), hemiI: r.hemiI, sun: mixOf(r.sun), sunI: r.sunI, pools: r.pools };
}

const wrap = (h: number): number => (Number.isFinite(h) ? ((h % 24) + 24) % 24 : TOWN_DAY_HOUR);

/** SQ6: on a snowy town (Midwinter) daylight is this much of the grade's (snow is the palest ground: full sun clips it to one white sheet);
 * the dimming fades out toward night (none at full night). 23 Dec: 0.72 -> 0.76, 24 Dec 0.9 (it stayed grey), the snow itself is drawn less white now (squareWorld3d.ts
 * calmTown), so the light can fill the dark corners. */
export const TOWN_SNOW_LIGHT = 0.9;

/** The grade at a local hour (0..24, wraps). `override` 'night' forces the night look (the stage's night toggle); 'day' the honey day.
 * `snow` = the town lies under snow (dims the daylight, TOWN_SNOW_LIGHT). */
export function townGradeAt(hour: number, override: 'night' | 'day' | null = null, snow = false): TownGrade {
  const h = override === 'night' ? TOWN_NIGHT_HOUR : override === 'day' ? TOWN_DAY_HOUR : wrap(hour);
  const keys = TOWN_GRADE_KEYS;
  let from = keys[keys.length - 1]!.key;
  let to = keys[0]!.key;
  let t = 0;
  for (let i = 0; i < keys.length; i++) {
    const a = keys[i]!;
    const b = keys[(i + 1) % keys.length]!;
    const ah = a.h;
    const bh = i + 1 < keys.length ? b.h : b.h + 24;
    const hh = h < keys[0]!.h ? h + 24 : h;
    if (hh >= ah && hh < bh) {
      from = a.key;
      to = b.key;
      t = (hh - ah) / (bh - ah);
      break;
    }
  }
  const A = townGradeRow(from, snow);
  const B = townGradeRow(to, snow);
  const dim = snow ? 1 - (1 - TOWN_SNOW_LIGHT) * (1 - Math.min(1, lerp(A.pools, B.pools, t))) : 1;
  return {
    key: t < 0.5 ? from : to,
    from,
    to,
    t,
    sky: lerpRgb(A.sky, B.sky, t),
    hemi: lerpRgb(A.hemi, B.hemi, t),
    ground: lerpRgb(A.ground, B.ground, t),
    hemiI: lerp(A.hemiI, B.hemiI, t) * dim,
    sun: lerpRgb(A.sun, B.sun, t),
    sunI: lerp(A.sunI, B.sunI, t) * dim,
    pools: lerp(A.pools, B.pools, t),
  };
}

/** SQ6: the night glow pools are this much of their TN1 strength (-30%). */
export const TOWN_POOL_SOFT = 0.7;
/** SQ6: no channel of a pool's added light goes over this (additive on pale stone: the stone + this never reads white). A brighter pool is
 * scaled down as a whole, so its hue stays (a warm lamp stays amber, it never turns yellow-white). */
export const TOWN_POOL_CAP = 0.3;

/** The light a glow pool adds (rgb x strength), softened and capped (scaled as a whole): warm pools stay warm, nothing burns to white. */
export function townPoolTone(rgb: TownRgb, k: number): TownRgb {
  const s = Math.max(0, k) * TOWN_POOL_SOFT;
  const top = Math.max(rgb[0], rgb[1], rgb[2]) * s;
  const f = top > TOWN_POOL_CAP ? TOWN_POOL_CAP / top : 1;
  return [rgb[0] * s * f, rgb[1] * s * f, rgb[2] * s * f];
}

export type TownSeason = 'spring' | 'summer' | 'autumn' | 'winter';
export const TOWN_SEASONS: readonly TownSeason[] = ['spring', 'summer', 'autumn', 'winter'];

export interface TownSeasonTint {
  /** Leaf colours remapped (tree crowns, bushes, planters); a colour not listed stays. Pines are evergreen. */
  leaf: Readonly<Partial<Record<PaletteName, PaletteName>>>;
  /** The flower bed blooms. */
  blooms: readonly PaletteName[];
  /** The plain town's lamp banner cloths (a festival hangs its own). */
  banner: readonly PaletteName[];
  /** Fallen leaves scattered over the ground (none = empty). */
  fallen: readonly PaletteName[];
}

/** SEASON TINT table (summer = the town as it was drawn). */
export const TOWN_SEASON_TINTS: Readonly<Record<TownSeason, TownSeasonTint>> = {
  spring: { leaf: { forest: 'green', lime: 'rose' }, blooms: ['rose', 'white', 'butter', 'orchid', 'sky'], banner: ['green', 'sky', 'orchid'], fallen: [] },
  summer: { leaf: {}, blooms: ['red', 'butter', 'orchid', 'white', 'orange', 'sky'], banner: ['crimson', 'green', 'navy'], fallen: [] },
  autumn: { leaf: { green: 'orange', lime: 'gold', forest: 'clay' }, blooms: ['orange', 'gold', 'crimson', 'butter'], banner: ['rust', 'gold', 'crimson'], fallen: ['orange', 'gold', 'clay', 'rust'] },
  winter: { leaf: { lime: 'green', green: 'forest', forest: 'pine' }, blooms: ['crimson', 'white', 'red'], banner: ['crimson', 'navy', 'pine'], fallen: [] },
};

/** The season of a moment by its UTC month (Mar-May spring, Jun-Aug summer, Sep-Nov autumn, Dec-Feb winter). `force` = a debug name. */
export function townSeasonAt(dateUtcMs: number, force: string | null = null): TownSeason {
  if (force && (TOWN_SEASONS as readonly string[]).includes(force)) return force as TownSeason;
  const m = new Date(dateUtcMs).getUTCMonth();
  return m >= 2 && m <= 4 ? 'spring' : m >= 5 && m <= 7 ? 'summer' : m >= 8 && m <= 10 ? 'autumn' : 'winter';
}

/** A leaf colour in a season (pure remap). */
export function townLeaf(season: TownSeason, name: PaletteName): PaletteName {
  return TOWN_SEASON_TINTS[season].leaf[name] ?? name;
}
