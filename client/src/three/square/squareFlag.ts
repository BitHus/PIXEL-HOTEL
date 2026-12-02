// CS1: is the castle square on for this device? The live flag CASTLE_SQUARE_ENABLED (default off), or ?square=1 in the address, or the
// Settings > Debug row (stored on this device only, never in the save). Every storage access is guarded.
import { CASTLE_SQUARE_ENABLED } from '@pixel-hotel/shared';

const KEY = 'pb_debug_square';

/** Pure: the flag, the address query and the stored device choice. */
export function squareOn(flag: boolean, query: string | null, stored: string | null): boolean {
  if (query === '1') return true;
  if (query === '0') return false;
  return flag || stored === '1';
}

function stored(): string | null {
  try {
    return globalThis.localStorage?.getItem(KEY) ?? null;
  } catch {
    return null;
  }
}

/** True when the square is on for this page (read once at start; the Debug row asks for a reload). */
export function squareEnabled(): boolean {
  const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('square');
  return squareOn(CASTLE_SQUARE_ENABLED, q, stored());
}

/** The Debug row: the stored device choice. */
export function squareDebug(): boolean {
  return stored() === '1';
}

export function setSquareDebug(on: boolean): void {
  try {
    if (on) globalThis.localStorage?.setItem(KEY, '1');
    else globalThis.localStorage?.removeItem(KEY);
  } catch {
    /* private window: the toggle just does not stick */
  }
}
