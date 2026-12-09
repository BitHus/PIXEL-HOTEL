// CS1: is the castle square on for this device? The live flag CASTLE_SQUARE_ENABLED (ON since owner 4 Dec; ?square=0 turns it off for one page), or ?square=1 in the address, or the
// Settings > Debug row (stored on this device only, never in the save). Every storage access is guarded.
import { CASTLE_SQUARE_ENABLED, SHOP_PACKS_ONLY } from '@pixel-hotel/shared';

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

/** CS4 SHOP SHRINK, pure: packs-only needs the square (else nothing would sell the rest); the flag or ?packsonly=1 / =0. */
export function packsOnlyOn(squareIsOn: boolean, flag: boolean, query: string | null): boolean {
  if (!squareIsOn || query === '0') return false;
  return flag || query === '1';
}

/** True when the menu Shop shows Packs + Find it only (read once at start). */
export function shopPacksOnly(): boolean {
  const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('packsonly');
  return packsOnlyOn(squareEnabled(), SHOP_PACKS_ONLY, q);
}

/** CS4: "Go to the square" from Find it or the Build pieces list: places3d listens (only while the square is on). */
export const SQUARE_GO_EVENT = 'pb-square-go';
/** R3-7: `from` 'tavern' = out of the tavern's front door: you arrive in front of the tavern facade (shared squareTavernArrival), not at the arch. */
export function askGoSquare(from: 'arch' | 'tavern' = 'arch'): void {
  globalThis.dispatchEvent?.(new CustomEvent(SQUARE_GO_EVENT, { detail: from }));
}
/** The `from` of a SQUARE_GO_EVENT ('arch' for anything else). */
export function squareGoFrom(e: Event): 'arch' | 'tavern' {
  return (e as CustomEvent<unknown>).detail === 'tavern' ? 'tavern' : 'arch';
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
