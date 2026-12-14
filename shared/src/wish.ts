// JOYS D5 (IDEAS-14DEC F3): a wish at the square fountain. One line a day, the same all day and for everyone. Free, no reward, nothing is
// saved. Pure: the day number is passed in. Lines: shared/data/wishes.json.
import wishes from '../data/wishes.json';

export const WISH_LINES: readonly string[] = wishes;

/** The wish of day number `day` (whole days, local to the player). */
export function wishLine(day: number): string {
  const n = WISH_LINES.length;
  return WISH_LINES[((Math.floor(day) % n) + n) % n]!;
}
