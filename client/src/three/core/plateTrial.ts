// LAND PLATE TRIAL (?plate=1; docs/PLAN-LAND-PLATE.md S1 + S2, flag REALM_PLATE_ENABLED off). Shows YOUR land as a gen 3 plate WITHOUT
// touching the real save. The guarantee is structural, not a promise of the realm code:
//   1. the whole game runs on a SANDBOX storage: it READS the device's 3D save but every write (save, backup, prefs in the save storage)
//      goes to memory only, so nothing on the device changes and a reload is the real game again;
//   2. no cloud save and no online (main.ts / tavernHud3d.ts pass an empty env while the trial runs), so nothing goes to the server;
//   3. the plate replaces the realm IN MEMORY (plateTrialState); no migration, no SAVE bump (that is slice S3).
import { newRealm, REALM_GEN_PLATE, type GameState } from '@pixel-hotel/shared';
import type { SaveStorage } from '../../api/saveStorage.ts';
import { pageSearch } from '../../api/pageQuery.ts';

/** True with ?plate=1 in the address. */
export function plateTrialOn(search: string = pageSearch()): boolean {
  return new URLSearchParams(search).get('plate') === '1';
}

/** A storage that reads `base` but never writes to it: sets and removes live in memory over it (the trial's sandbox). */
export function sandboxStorage(base: SaveStorage): SaveStorage {
  const over = new Map<string, string | null>();
  return {
    get: (key) => (over.has(key) ? over.get(key)! : base.get(key)),
    set: (key, value) => {
      over.set(key, value);
      return true;
    },
    remove: (key) => void over.set(key, null),
  };
}

/** The state with its realm swapped for a fresh plate of the same seed (unchanged when it already is a plate). */
export function plateTrialState(state: GameState): GameState {
  if (state.realm.gen === REALM_GEN_PLATE) return state;
  return { ...state, realm: newRealm(state.realm.seed, undefined, REALM_GEN_PLATE) };
}

/** The env the cloud save and online read: empty during the trial (no server is ever asked). */
export function trialEnv<T extends object>(env: T): T | Record<string, never> {
  return plateTrialOn() ? {} : env;
}
