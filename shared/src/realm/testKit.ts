// Test helpers for the realm rules (not exported from shared): small hand-made grids in absolute coordinates, and (S2) a game state with a realm.
import { REALM_MAX } from '../config/realm.ts';
import type { GameState } from '../gameState.ts';
import { applyChange } from '../ledger.ts';
import { createNewPlayer } from '../newPlayer.ts';
import type { MaterialId, Rng } from '../types.ts';
import { decodeRealm } from './codec.ts';
import { newRealm } from './state.ts';
import { newGrid, R_GRASS, R_STONE, type RealmCell, type RealmGrid, setCell } from './grid.ts';
import { findSpawn } from './terrain.ts';
import type { RealmBody } from './walk.ts';

/** An all-air grid whose window is the whole footprint (x, z from 0). */
export function emptyGrid(): RealmGrid {
  return newGrid(1, 1, REALM_MAX);
}

/** A flat test grid: stone up to y = 2, grass on y = 3 (stand level 4), w x d columns from (0, 0); air everywhere else. */
export function flat(w = 10, d = 10): RealmGrid {
  const g = emptyGrid();
  for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) for (let y = 0; y < 4; y++) setCell(g, x, y, z, y === 3 ? R_GRASS : R_STONE);
  return g;
}

// ---------- S2: a game state with a realm ----------

export const always = (v: number): Rng => () => v;

/** A new game with blocks and seeds in the bag, its decoded realm grid, the spawn body and the grass cell next to it (x + 1). The realm is
 * GEN 1 by default (these rule tests are written on its flat start land, whatever REALM_GEN new games get); pass 2 for the gen 2 island. */
export function realmKit(materials: Partial<Record<MaterialId, number>> = { dirt: 20, stone: 5, oak_stairs: 2, dirt_seed: 5, turnip_seed: 5 }, gen = 1): {
  s: GameState;
  g: RealmGrid;
  sp: RealmCell;
  body: RealmBody;
  ground: RealmCell;
} {
  const s0 = applyChange(createNewPlayer(undefined, 0), { reason: 'debug', materials }, 0)!;
  const s: GameState = s0.realm.gen === gen ? s0 : { ...s0, realm: newRealm(s0.realm.seed, undefined, gen) };
  const g = decodeRealm(s.realm);
  const sp = findSpawn(g);
  const body: RealmBody = { x: sp.x + 0.5, y: sp.y, z: sp.z + 0.5 };
  const ground = { x: sp.x + 1, y: sp.y - 1, z: sp.z };
  return { s, g, sp, body, ground };
}
