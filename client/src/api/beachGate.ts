import type { GameAPI } from '@pixel-hotel/shared';

/** The beach scene owns the current avatar position. Recheck it synchronously when the walk ends. */
const gates = new WeakMap<GameAPI, (action: string) => boolean>();

export function registerBeachGate(api: GameAPI, allowed: (action: string) => boolean): () => void {
  gates.set(api, allowed);
  return () => {
    if (gates.get(api) === allowed) gates.delete(api);
  };
}

export function beachAllowed(api: GameAPI, action: string): boolean {
  return gates.get(api)?.(action) === true;
}
