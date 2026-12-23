// MIDWINTER FEAST CANDLES (R21-EVENT-5, 23 Dec), the pure part: every table has a pine centrepiece with three candles. The middle one burns
// while the tavern is open; an order brought to that table lights the next. With all three lit the table is ready: tap the candles, you walk
// over and raise your mug with everyone there, and the side candles start again. A moment, not a task: no pay, no ticket, no counter, no save.
import { BUILD_CELL, footprintRect, type FurnitureItem, type Point } from '@pixel-hotel/shared';

export const FEAST_CANDLES = 3;
/** A served guest sits this near the edge of the table (px): anything farther is another table's or the bar's guest. */
export const FEAST_TABLE_PX = BUILD_CELL * 1.1;

/** The candle table a served guest sits at (`at` = the guest's or the plate's spot, px), or null (bar guests, tables without candles). */
export function feastTableAt(at: Point, tables: readonly FurnitureItem[]): number | null {
  let best: { uid: number; d: number } | null = null;
  for (const t of tables) {
    const r = footprintRect(t);
    const d = Math.hypot(Math.max(r.x - at.x, 0, at.x - r.x - r.w), Math.max(r.y - at.y, 0, at.y - r.y - r.h));
    if (d <= FEAST_TABLE_PX && (!best || d < best.d)) best = { uid: t.uid, d };
  }
  return best?.uid ?? null;
}

/** How many candles burn per table (a table not in the map: only the middle one). */
export class FeastCount {
  private readonly lit = new Map<number, number>();

  of(uid: number): number {
    return this.lit.get(uid) ?? 1;
  }
  ready(uid: number): boolean {
    return this.of(uid) >= FEAST_CANDLES;
  }
  /** An order arrived at this table. True = this was the last candle (the table is ready now). */
  serve(uid: number): boolean {
    if (this.ready(uid)) return false;
    this.lit.set(uid, this.of(uid) + 1);
    return this.ready(uid);
  }
  /** The toast is drunk: the side candles start again. */
  toasted(uid: number): void {
    this.lit.delete(uid);
  }
  clear(): void {
    this.lit.clear();
  }
}
