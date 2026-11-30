// K1 slice 2: SEAT COMFORT (docs/PLAN-TAVERN-DEEP.md; owner 30 Nov, OWNER-DECISIONS Q1). A table seat is Plain, Cosy or Lovely by the appeal of
// the decor within COMFORT_RADIUS_CELLS of it (copies of one type count half of the one before, appeal.ts halvedAppeal). Not counted: the seat,
// its table and WORKING pieces (bar, register, taps, stove, barrels, keg racks, kitchen pieces, hatch), so the start tavern gives nothing free.
// A guest on a Cosy or Lovely seat pays COMFORT_GEMS more per sale (houseBonus.ts caps it). Bar guests get no seat bonus. Pure.

import { BUILD_CELL, COMFORT_COSY, COMFORT_GEMS, COMFORT_LOVELY, COMFORT_RADIUS_CELLS } from './config.ts';
import { halvedAppeal } from './appeal.ts';
import { appealTypeCapOf } from './skillRules.ts';
import type { Bonuses } from './stats.ts';
import { footprintRect, getFurnitureType, wallItemRect } from './furniture.ts';
import type { FurnitureItem, FurnitureType, Point, Rect } from './types.ts';

export type ComfortTier = 0 | 1 | 2;
/** The player words of the tiers. */
export const COMFORT_NAMES = ['Plain', 'Cosy', 'Lovely'] as const;

/** True for a piece that does a job (it never adds comfort): bar pieces, till, taps, brewing, keg racks, stove, kitchen pieces, the hatch. */
export function isWorkingPiece(t: FurnitureType): boolean {
  return t.servedFromBehind === true || t.barExtension === true || t.autotile === 'bar' || t.till === true || t.taps === true || t.brews === true || t.casks === true || t.cooks === true || t.stash === true || t.preps === true || t.kitchen === true;
}

function itemRect(i: FurnitureItem, t: FurnitureType): Rect {
  return t.wall ? wallItemRect(i, t) : footprintRect(i, t);
}

/** True when the rect is within `cells` cells of the point (a square: the larger of the x and y gap, edge to point). */
function near(p: Point, r: Rect, cells: number): boolean {
  const dx = Math.max(r.x - p.x, 0, p.x - (r.x + r.w));
  const dy = Math.max(r.y - p.y, 0, p.y - (r.y + r.h));
  return Math.max(dx, dy) <= cells * BUILD_CELL;
}

/** The seat as seatComfort needs it: the seat piece, its table and the sitting point (tavern.ts TavernSeat fits). */
export interface ComfortSeat {
  uid: number;
  tableUid: number;
  x: number;
  y: number;
}

/** The comfort score of a seat: the halved appeal of the decor near it, rounded down. */
export function seatComfort(items: readonly FurnitureItem[], roomId: number, seat: ComfortSeat, b?: Bonuses): number {
  const counted = items.filter((i) => {
    if (i.roomId !== roomId || i.uid === seat.uid || i.uid === seat.tableUid) return false;
    const t = getFurnitureType(i.typeId);
    return t.appeal > 0 && !isWorkingPiece(t) && near(seat, itemRect(i, t), COMFORT_RADIUS_CELLS);
  });
  return Math.floor(halvedAppeal(counted, appealTypeCapOf(b)));
}

/** Plain (0), Cosy (1) or Lovely (2) by the score. */
export function comfortTier(score: number): ComfortTier {
  return score >= COMFORT_LOVELY ? 2 : score >= COMFORT_COSY ? 1 : 0;
}

/** The gems per sale a seat adds (before the house-bonus cap). */
export function seatGems(items: readonly FurnitureItem[], roomId: number, seat: ComfortSeat, b?: Bonuses): number {
  return COMFORT_GEMS[comfortTier(seatComfort(items, roomId, seat, b))];
}

/** What a seat tap in build mode says, e.g. "Cosy: 9. Lovely at 16". */
export function comfortLine(score: number): string {
  const tier = comfortTier(score);
  const next = tier === 0 ? ` Cosy at ${COMFORT_COSY}` : tier === 1 ? ` Lovely at ${COMFORT_LOVELY}` : '';
  return `${COMFORT_NAMES[tier]}: ${score}.${next}`;
}
