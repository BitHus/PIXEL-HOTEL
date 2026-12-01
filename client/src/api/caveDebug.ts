// MINE CAVES slice 2: the device-only Debug toggle (Settings -> Debug: "Start cave mine") that makes the next mine visit a cave run
// while the live flag MINE_CAVES_ENABLED stays off. Stored on this device only (never in the save); every access is guarded.
const KEY = 'pb_debug_cave_mine';

/** True when the next mine visit should be a cave run. */
export function caveMineDebug(): boolean {
  try {
    return globalThis.localStorage?.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function setCaveMineDebug(on: boolean): void {
  try {
    if (on) globalThis.localStorage?.setItem(KEY, '1');
    else globalThis.localStorage?.removeItem(KEY);
  } catch {
    /* private window: the toggle just does not stick */
  }
}
