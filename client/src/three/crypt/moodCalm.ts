// LOOK 21 DEC point 9: the floor mood's tint (floorMoods.json floorTint) used to multiply the whole floor and every wall, so a Frost Vault was one
// saturated blue wall. The mood colour now sits in the accents (fog, torch light, flames, motes, banners); the stone itself keeps only a part of
// the tint: walls 40%, floor 60% of the way from neutral. Pure.
// TRUE COLOURS 25 DEC (owner: models keep their own colour): the light on things follows the same rule: the sky light keeps half of the mood's
// hue, the torches a third (a gold torch painted grey stone yellow). The flame itself, the fog and the motes stay the mood's own.
export type Tint = readonly [number, number, number];
export const MOOD_WALL_KEEP = 0.4;
export const MOOD_FLOOR_KEEP = 0.6;

export const MOOD_LIGHT_KEEP = 0.5;
export const MOOD_FIRE_KEEP = 0.35;
/** What a torch gives when it has no mood: the warm white of the doll's own torch (crypt3d.ts). */
export const FIRE_WHITE = '#ffdcb4';
/** A candlestick or a candle niche (25 Dec, it laid an orange patch on the floor): a small warm white light in every mood, weaker than a torch. */
export const CANDLE_WHITE = '#fff0e0';
export const CANDLE_LIGHT = 0.6;
export const CANDLE_POOL = 0.11;

type Rgb = { r: number; g: number; b: number };
/** A light colour pulled toward grey of the same strength (linear). */
export function calmLight<T extends Rgb>(c: T, keep: number): T {
  const l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  c.r = l + (c.r - l) * keep;
  c.g = l + (c.g - l) * keep;
  c.b = l + (c.b - l) * keep;
  return c;
}

/** A tint pulled toward 1,1,1: keep = 1 the mood's own tint, 0 = plain stone. */
export function calmTint(t: Tint, keep: number): [number, number, number] {
  return [1 + (t[0] - 1) * keep, 1 + (t[1] - 1) * keep, 1 + (t[2] - 1) * keep];
}
