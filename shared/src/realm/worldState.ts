// OWN WORLDS: the saved shape (SAVE 73, GameState.worlds) and THE LENS. The home land is always GameState.realm; every other world lives in
// GameState.worlds. The realm rules (place, punch, plants, trees, water, drops ...) read and write `state.realm`, so while the player is in
// world N the API hands them a LENSED state: `realm` = that world's realm and `lens` = which world it is plus the home land put aside.
// foldWorld turns the result back (world into `worlds`, home into `realm`, no `lens`) BEFORE it is kept or saved. Pure.
import type { GameState } from '../gameState.ts';
import { REALM_GEN_WORLD } from '../config/worlds.ts';
import type { RealmCell } from './grid.ts';
import type { RealmState } from './state.ts';

/** One own world that is not the home land. Its kind follows from realm.seed (gen4 worldKindOf). */
export interface OwnWorld {
  /** 1 and up, never reused (0 = the home land). */
  id: number;
  realm: RealmState;
  foundAt: number;
  /** The player's name for it (a kept world only). Missing = its kind's title. */
  name?: string;
  /** When it was locked. Missing = the wild world. */
  keptAt?: number;
  /** Where the lock stands. */
  lock?: RealmCell;
}

export interface WorldsState {
  /** The one world without a lock: seeking another replaces it. */
  wild: OwnWorld | null;
  /** Locked worlds (at most WORLDS_KEPT_MAX), oldest first. */
  kept: OwnWorld[];
  nextId: number;
  /** Worlds sought so far (the next offers follow from it). */
  sought: number;
}

/** The world a lensed state looks at and the home land it put aside. In memory only: a state with a lens is never kept or saved. */
export interface WorldLens {
  id: number;
  home: RealmState;
}

export const emptyWorlds = (): WorldsState => ({ wild: null, kept: [], nextId: 1, sought: 0 });

/** Every own world of the save (not the home land). */
export const allWorlds = (w: WorldsState): OwnWorld[] => (w.wild ? [...w.kept, w.wild] : w.kept);

export const worldById = (w: WorldsState, id: number): OwnWorld | null => allWorlds(w).find((x) => x.id === id) ?? null;

/** The state as the realm rules must see it in world `id` (0 = the home land = the state itself). Null when there is no such world. */
export function lensWorld(state: GameState, id: number): GameState | null {
  if (id === 0) return state;
  const world = worldById(state.worlds, id);
  return world ? { ...state, realm: world.realm, lens: { id, home: state.realm } } : null;
}

/**
 * The state to keep: a lensed one gets its world written back and its home land back in place. Null = REFUSED, nothing may be kept: a gen 4
 * land in the home place, a lens on a world that is gone, or a land that is not that world's (another seed or generator).
 */
export function foldWorld(state: GameState): GameState | null {
  const { lens, ...rest } = state;
  if (!lens) return state.realm.gen === REALM_GEN_WORLD ? null : state;
  const world = worldById(state.worlds, lens.id);
  if (!world || lens.home.gen === REALM_GEN_WORLD || state.realm.gen !== REALM_GEN_WORLD || state.realm.seed !== world.realm.seed) return null;
  if (world.realm === state.realm) return { ...rest, realm: lens.home };
  const put = (w: OwnWorld): OwnWorld => (w.id === lens.id ? { ...w, realm: state.realm } : w);
  const worlds = { ...state.worlds, wild: state.worlds.wild && put(state.worlds.wild), kept: state.worlds.kept.map(put) };
  return { ...rest, realm: lens.home, worlds };
}
