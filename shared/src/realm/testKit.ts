// Test helpers for the realm rules (not exported from shared): small hand-made grids in absolute coordinates.
import { REALM_MAX } from '../config/realm.ts';
import { newGrid, R_GRASS, R_STONE, type RealmGrid, setCell } from './grid.ts';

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
