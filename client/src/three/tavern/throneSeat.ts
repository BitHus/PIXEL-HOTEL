// THRONES (28 Dec, pure): what makes a legendary seat feel like one when you sit down. Looks only: no counter, no pay, nothing saved.
import { FURNITURE_TYPES, type Guest, type Point } from '@pixel-hotel/shared';
import { squishScale } from '../room/interactiveFx.ts';

const THRONES: ReadonlySet<string> = new Set(FURNITURE_TYPES.filter((t) => t.rank === 'legendary' && t.seats.some((s) => s.pose === 'sit')).map((t) => t.id));

/** A legendary seat. */
export const isThrone = (typeId: string): boolean => THRONES.has(typeId);

/** How far the sitter sinks into the cushion at `ageS` (world units, below 0 = the spring lifts a little), null once it is still. */
export function throneDip(ageS: number, still: boolean): number | null {
  const s = squishScale(ageS, still);
  return s && (1 - s.y) * 0.18;
}

/** This near (world px) a seated guest looks up. */
export const THRONE_LOOK_PX = 160;
/** The seated guests who look up, nearest first, at most three; a guest who eats, drinks or had to call out goes on with that. */
export function throneWatchers(guests: readonly Guest[], at: Point): number[] {
  const d = (g: Guest): number => Math.hypot(g.x - at.x, g.y - at.y);
  return guests
    .filter((g) => g.seated && !g.warned && (g.phase === 'settle' || g.phase === 'order') && d(g) <= THRONE_LOOK_PX)
    .sort((a, b) => d(a) - d(b) || a.id - b.id)
    .slice(0, 3)
    .map((g) => g.id);
}
