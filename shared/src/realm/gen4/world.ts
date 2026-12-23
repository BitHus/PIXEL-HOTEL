// GEN 4: OWN WORLDS (vault spec 'Eigen werelden en wereldslot'). STUB (package A): flat ground in the kind's own top layer with a ring of
// water round it, so the save, API and screens can be built. Package B replaces the terrain; the exports below are the contract.
// Pure per cell, from the seed alone. Uses the gen 2 base palette (grid.ts basePaletteOf). No built scenery, no plots.
import { REALM_DIRT_LAYERS, REALM_GROUND_Y, REALM_H } from '../../config/realm.ts';
import { REALM_WORLD_SIZE } from '../../config/worlds.ts';
import { R2_MOSS, R2_SAND, R_AIR, R_BEDROCK, R_DIRT, R_GRASS, R_STONE, R_WATER } from '../grid.ts';

/** The five kinds of own world: island, valley with a river, marsh, rocky heights, dunes with an oasis. Append only (the order is the seed rule). */
export const WORLD_KINDS = ['island', 'valley', 'marsh', 'crags', 'dunes'] as const;
export type WorldKind = (typeof WORLD_KINDS)[number];

/** The kind of a world follows from its seed. */
export const worldKindOf = (seed: number): WorldKind => WORLD_KINDS[(seed >>> 0) % WORLD_KINDS.length]!;

const SHORE = 6;
const wet = (x: number, z: number): boolean => x < SHORE || z < SHORE || x >= REALM_WORLD_SIZE - SHORE || z >= REALM_WORLD_SIZE - SHORE;

/** The top solid y of a column (a water column: its bed). */
export function ground4(_seed: number, x: number, z: number): number {
  return wet(x, z) ? REALM_GROUND_Y - 2 : REALM_GROUND_Y;
}

/** The base kind (palette index, R_WATER for natural water) of a cell. Outside the footprint: air, below y 0 bedrock. */
export function cell4(seed: number, x: number, y: number, z: number): number {
  if (y < 0) return R_BEDROCK;
  if (x < 0 || z < 0 || x >= REALM_WORLD_SIZE || z >= REALM_WORLD_SIZE || y >= REALM_H) return R_AIR;
  if (y === 0) return R_BEDROCK;
  const top = ground4(seed, x, z);
  if (y > top) return wet(x, z) && y < REALM_GROUND_Y ? R_WATER : R_AIR;
  if (wet(x, z)) return y === top ? R2_SAND : R_STONE;
  const kind = worldKindOf(seed);
  if (y === top) return kind === 'dunes' ? R2_SAND : kind === 'marsh' ? R2_MOSS : kind === 'crags' ? R_STONE : R_GRASS;
  return y > REALM_GROUND_Y - REALM_DIRT_LAYERS - 1 ? R_DIRT : R_STONE;
}
