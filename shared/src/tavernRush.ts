/** Personal challenge for one tavern night. The caller supplies time since opening. */
export const RUSH_MS = 90_000;
export const RUSH_TARGET = 3;

export type TavernRush = { served: number; finishedMs: number | null };

export function newTavernRush(): TavernRush {
  return { served: 0, finishedMs: null };
}

/** Call once per served order. Both opening and the deadline count. */
export function rushServe(state: TavernRush, elapsedMs: number): TavernRush {
  if (state.finishedMs !== null || !Number.isFinite(elapsedMs) || elapsedMs < 0 || elapsedMs > RUSH_MS) return state;
  const served = state.served + 1;
  return { served, finishedMs: served === RUSH_TARGET ? elapsedMs : null };
}
