// LOOK 21 DEC point 9: the floor mood's tint (floorMoods.json floorTint) used to multiply the whole floor and every wall, so a Frost Vault was one
// saturated blue wall. The mood colour now sits in the accents (fog, torch light, flames, motes, banners); the stone itself keeps only a part of
// the tint: walls 40%, floor 60% of the way from neutral. Pure.
export type Tint = readonly [number, number, number];
export const MOOD_WALL_KEEP = 0.4;
export const MOOD_FLOOR_KEEP = 0.6;

/** A tint pulled toward 1,1,1: keep = 1 the mood's own tint, 0 = plain stone. */
export function calmTint(t: Tint, keep: number): [number, number, number] {
  return [1 + (t[0] - 1) * keep, 1 + (t[1] - 1) * keep, 1 + (t[2] - 1) * keep];
}
