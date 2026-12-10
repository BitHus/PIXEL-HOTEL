// FP1 (owner 4 Dec): which furniture types are SMALL DECOR, placed free instead of on the grid. The data carries the flag (FurnitureType.placeFree);
// this is the rule of thumb the data is checked against (placeFreeRule.test.ts), with the explicit exceptions listed here. Pure, no imports of rules.
import { BUILD_CELL, PLACE_FREE_FOOT, PLACE_FREE_ROT_STEP } from './config.ts';
import type { FurnitureType, Point, Rect } from './types.ts';

/** Floor pieces at most this tall (drawn px) count as small. */
export const SMALL_DECOR_MAX_HEIGHT = 49;

/** One-cell low pieces that still stay on the grid: heavy things and pieces with a job (the cat's basket, the bard's stool, the step). */
export const PLACE_FREE_NEVER: ReadonlySet<string> = new Set(['anvil', 'anchor', 'stone_planter', 'step_block', 'pet_basket', 'bard_stool', 'washstand']); // MI-1: the washstand is bedroom furniture (it stands on its cell)
/** Pieces placed free although the rule of thumb says no (none today; the list keeps the rule honest). */
export const PLACE_FREE_ALSO: ReadonlySet<string> = new Set<string>([]);

type RuleType = Pick<FurnitureType, 'id' | 'w' | 'd' | 'height' | 'wall' | 'sittable' | 'seats' | 'surface' | 'freeOnSurface' | 'onSurface'> & Partial<FurnitureType>;

/** True for a piece with a job in the tavern or the house: it stays on the grid whatever its size. */
export function hasStationRole(t: RuleType): boolean {
  return !!(t.brews || t.casks || t.cooks || t.taps || t.stash || t.till || t.preps || t.claw || t.servedFromBehind || t.barExtension || t.autotile || t.kitchen || t.noPickup);
}

/** The rule of thumb: every wall piece; and every one-cell piece that is no seat, no surface, no station and is small decor (it stood free on a table before, or it is low). */
export function smallDecorByRule(t: RuleType): boolean {
  if (t.sittable || t.seats.length > 0 || t.surface || t.top !== undefined || hasStationRole(t)) return false;
  if (t.wall) return true;
  if (t.w > BUILD_CELL || t.d > BUILD_CELL) return false;
  if (t.onSurface && !t.freeOnSurface) return false;
  return t.freeOnSurface === true || t.height <= SMALL_DECOR_MAX_HEIGHT;
}

/** What the data flag must be for this type. */
export function placeFreeExpected(t: RuleType): boolean {
  if (PLACE_FREE_NEVER.has(t.id)) return false;
  return PLACE_FREE_ALSO.has(t.id) || smallDecorByRule(t);
}

/** True for a type that is placed free (the data flag). */
export function isPlaceFree(t: Pick<FurnitureType, 'placeFree'>): boolean {
  return t.placeFree === true;
}

/** The small square a free piece counts as, around its middle. */
export function softFoot(c: Point): Rect {
  return { x: c.x - PLACE_FREE_FOOT / 2, y: c.y - PLACE_FREE_FOOT / 2, w: PLACE_FREE_FOOT, h: PLACE_FREE_FOOT };
}

/** A turn in whole degrees, 0 to 359. */
export function normRot(deg: number): number {
  return ((Math.round(deg) % 360) + 360) % 360;
}

/** The next turn of a free piece: one step on (15 degrees), or to the next quarter turn with `quarter` (Snap to grid). */
export function nextRot(rot: number | undefined, quarter = false): number {
  const r = normRot(rot ?? 0);
  if (quarter) return normRot((Math.floor(r / 90) + 1) * 90);
  return normRot((Math.floor(r / PLACE_FREE_ROT_STEP) + 1) * PLACE_FREE_ROT_STEP);
}
