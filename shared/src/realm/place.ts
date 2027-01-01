// REALM PLACE (B1 S2, docs/PLAN-REALM-B1.md 2): putting a bag block into the realm. Pure rules on the saved realm plus its decoded grid.
// THE GRID IS THE API'S CACHE: a rule that succeeds writes the changed cell into `g` (and copies the palette when it grows), and the new
// state's realm carries the re-encoded chunk; a refused rule changes nothing. placeIn is ignored in the realm (every block goes).
import { isBlockId } from '../blockTypes.ts';
import type { UndoCell } from '../blockUndo.ts';
import { blockReachOf, bonusesOf } from '../skillRules.ts';
import { BLOCK_REACH } from '../config/blocks.ts';
import { REALM_CHUNK } from '../config/realm.ts';
import { WORLD_LOCK_ID } from '../config/worlds.ts';
import type { GameState } from '../gameState.ts';
import { applyChange } from '../ledger.ts';
import type { Player } from '../types.ts';
import { chunkOf, storeChunk } from './codec.ts';
import { isLava, isSolid, kindIndex, kindOf, realmPaletteFull, setCell, type RealmCell, type RealmGrid } from './grid.ts';
import { placedKind, realmNoTop } from './kinds.ts';
import { realmBuildTop } from './plate.ts';
import { protectedPlot } from './plots.ts';
import { inRealmReach } from './reach.ts';
import { realmKey, type RealmState } from './state.ts';
import { feetCell, openCellProblem, placeCellOf, type Face } from './target.ts';
import { plantedTrunkAt, realmRegrowMs, realmTreeTrunkAt } from './trees.ts';
import { bodyCells, type RealmBody } from './walk.ts';

export type RealmProblem =
  | 'protected' // inside the garden gate or pond plot (W1, plots.ts), or the gen 2 wilds (plots.ts inWilds)
  | 'outside' // off the land (the window) or below it
  | 'too_high' // above the build limit (y REALM_H - 1)
  | 'taken' // a block is there (lava may be filled), or a plant grows there
  | 'avatar' // where the avatar stands
  | 'empty' // none of it in the bag
  | 'unknown' // not a block / not a seed
  | 'reach' // too far from the avatar's feet (the API walks closer)
  | 'stairs' // on top of a stair, roof slope, half slab or post (no flat top)
  | 'palette_full' // S4: the land already holds the most kinds a land can (grid.ts REALM_PALETTE_MAX) and this one is new
  | 'support' // nothing solid next to the cell
  | 'no_block' // nothing to hit or plant on (air, lava, bedrock, the bottom layer)
  | 'cooldown' // too soon after the last hit (not an error)
  | 'planted' // the block carries a plant: harvest it first
  | 'no_soil' // nothing grows on this (bedrock)
  | 'needs_soil' // a food crop needs dirt, grass or rich soil
  | 'too_many_plants' // REALM_PLANT_CAP reached (a plate: REALM_PLATE_CROP_CAP crops)
  | 'too_many_seed_trees' // LAND PLATE S4: REALM_PLATE_SEED_TREE_CAP seed trees on a plate
  | 'no_plant'
  | 'unripe'
  | 'nothing_happens'
  | 'already_spliced'
  | 'ripe'
  // FV7 watering (watering.ts)
  | 'off' // the slice is switched off (WATERING_ENABLED)
  | 'watered' // already watered in this growth stage
  | 'spliced' // a spliced plant is not watered
  | 'no_can' // forge a watering can first
  // WG1 trees (trees.ts)
  // WG8 pond stocking (pondStock.ts)
  | 'not_fish' // not a stockable fish (a thing, a legendary, not a fish at all)
  | 'wrong_water' // that rank does not bite in this pond (a rare fish needs a bigger pond)
  | 'pond_full' // the pond holds as many kinds as its size allows
  | 'already_stocked'
  | 'not_stocked'
  | 'tree' // a tree stands on this block or fills this cell (chop it first)
  | 'no_tree' // no tree on this block
  | 'no_axe' // TOOLS 21 DEC: chopping needs an axe (toolNeed.ts)
  | 'no_rod' // TOOLS 21 DEC: fishing needs a rod (toolNeed.ts)
  | 'regrowing' // a stump: the wild tree grows back (leftMs)
  | 'growing' // a planted tree that is not grown yet (leftMs)
  | 'tree_space' // another trunk is too close (REALM_TREE_SPACING)
  | 'too_many_trees' // REALM_TREE_CAP planted trees reached
  // WG4 water (water.ts)
  | 'leaks' // the cell's basin is open: "Close the hole first"
  | 'holds_water' // this block holds water in: "Scoop the water first"
  | 'scoop_top' // higher water leans on this cell: scoop the top level first
  | 'too_deep' // REALM_WATER_DEPTH_MAX water cells in the column already
  | 'water_cap' // the land's placed water columns are full (realmWaterCap)
  | 'body_cap' // one made body would pass REALM_WATER_BODY_MAX surface columns
  | 'no_water' // no water there
  | 'running_water' // BUCKET 18 DEC: gen 2 runoff (mesh only): scoop where it comes from (the source) and the stream goes with it
  | 'no_bucket' // forge a bucket first
  | 'bucket_empty' // fill the bucket at any water first
  | 'bucket_full' // pour it out first
  // OWN WORLDS (worlds.ts)
  | 'lock_home' // the world lock does nothing on the home land: it is always yours
  | 'lock_there' // this world has its lock already, and a lock never comes loose
  | 'kept_max' // WORLDS_KEPT_MAX worlds are locked already
  | 'world_full' // this world holds as much as the save can keep (WORLD_CHARS_MAX)
  | 'too_small'; // WG5: under REALM_FISH_MIN_SURFACE surface columns: "Too small to hold fish"

/** The realm's side-reach bonus from skills (Long arms): blockReachOf over BLOCK_REACH. */
export const realmReachBonus = (player: Player): number => Math.max(0, blockReachOf(bonusesOf(player)) - BLOCK_REACH);

/**
 * Why a block cannot go into `cell` now (null = it can): too_high, outside, taken (a block, or the cell over a planted host), avatar,
 * stairs (on a stair's top), support (nothing solid next to it), reach. `body` null = no reach and no body check (tests, the server's own).
 */
export function realmPlaceProblem(realm: Pick<RealmState, 'plants' | 'trees'>, g: RealmGrid, cell: RealmCell, body: RealmBody | null, bonus = 0, blockId?: string | null): RealmProblem | null {
  if (cell.y >= g.h || cell.y > realmBuildTop(g.gen)) return 'too_high'; // GEN 3: the plate builds up to REALM_PLATE_BUILD_TOP
  if (protectedPlot(g, cell.x, cell.z)) return 'protected';
  const open = openCellProblem(g, cell, body ? bodyCells(body) : []);
  if (open) return open;
  if (realm.plants[realmKey({ x: cell.x, y: cell.y - 1, z: cell.z })]) return 'taken';
  if (plantedTrunkAt(realm, cell)) return 'tree';
  const below = kindOf(g, cell.x, cell.y - 1, cell.z);
  if (realmNoTop(below)) return 'stairs'; // S4: a half slab and a post have no flat top either
  // Filling a gap must obey the same stacking rule as placing the top block last.
  if (blockId && isSolid(g, cell.x, cell.y + 1, cell.z) && realmNoTop(placedKind(blockId))) return 'stairs';
  const next = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ] as const;
  if (!next.some(([dx, dy, dz]) => isSolid(g, cell.x + dx, cell.y + dy, cell.z + dz))) return 'support';
  if (body && !inRealmReach(feetCell(body), cell, bonus)) return 'reach';
  return null;
}

/** The chunks a change at `cell` touches for the mesher: its own, plus a neighbour when the cell is on a chunk edge. */
export function changedChunks(cell: RealmCell): { cx: number; cz: number }[] {
  const { cx, cz } = chunkOf(cell.x, cell.z);
  const out = [{ cx, cz }];
  const lx = cell.x - cx * REALM_CHUNK;
  const lz = cell.z - cz * REALM_CHUNK;
  if (lx === 0) out.push({ cx: cx - 1, cz });
  if (lx === REALM_CHUNK - 1) out.push({ cx: cx + 1, cz });
  if (lz === 0) out.push({ cx, cz: cz - 1 });
  if (lz === REALM_CHUNK - 1) out.push({ cx, cz: cz + 1 });
  return out;
}

/**
 * Writes one cell (a kind name) into the grid and returns the realm with the re-encoded chunk (a new object; the old realm is not touched:
 * a growing palette is copied first) and its crack cleared.
 */
export function writeRealmCell(realm: RealmState, g: RealmGrid, cell: RealmCell, kind: string): RealmState {
  if (g.palette === realm.palette) g.palette = [...realm.palette];
  setCell(g, cell.x, cell.y, cell.z, kindIndex(g, kind));
  const next: RealmState = { ...realm, palette: g.palette, chunks: { ...realm.chunks } };
  const { cx, cz } = chunkOf(cell.x, cell.z);
  storeChunk(next, g, cx, cz);
  const key = realmKey(cell);
  if (next.cracks[key]) {
    const cracks = { ...next.cracks };
    delete cracks[key];
    next.cracks = cracks;
  }
  return next;
}

export type RealmPlaceResult = { ok: true; state: GameState; cell: UndoCell; kind: string } | { ok: false; problem: RealmProblem };

/** Only a new placement buries grass. Both cells belong to the same vertical chunk. */
export function writePlacedBlock(realm: RealmState, g: RealmGrid, cell: RealmCell, kind: string): RealmState {
  const { x, y, z } = cell;
  const below = kindOf(g, x, y - 1, z);
  if (below === 'grass' || below === 'dirt@grass') {
    setCell(g, x, y - 1, z, kindIndex(g, below === 'grass' ? 't:dirt' : 'dirt'));
  }
  return writeRealmCell(realm, g, cell, kind);
}

/**
 * Puts one block of the bag on a face (the cell the face looks into; ledger 'block_place', note "<kind>@realm@x,y,z"). A stairs block keeps
 * `facing` (0..3). Lava is filled. `body` null = no reach or body check.
 */
export function placeRealmBlock(state: GameState, g: RealmGrid, face: Face, blockId: string, at: number, body: RealmBody | null, facing?: number): RealmPlaceResult {
  if (!isBlockId(blockId)) return { ok: false, problem: 'unknown' };
  if (blockId === WORLD_LOCK_ID) return { ok: false, problem: 'lock_home' }; // only worlds.ts lockWorld places it
  if ((state.player.materials[blockId] ?? 0) < 1) return { ok: false, problem: 'empty' };
  const cell: UndoCell = placeCellOf(face);
  const problem = realmPlaceProblem(state.realm, g, cell, body, realmReachBonus(state.player), blockId);
  if (problem) return { ok: false, problem };
  if (realmTreeTrunkAt(state.realm, g, cell, at, realmRegrowMs(state))) return { ok: false, problem: 'tree' }; // WG1: a trunk fills the cell
  const kind = placedKind(blockId, facing);
  if (realmPaletteFull(g, kind)) return { ok: false, problem: 'palette_full' }; // S4: a spoken refusal instead of the old throw
  const paid = applyChange(state, { reason: 'block_place', materials: { [blockId]: -1 }, note: `${kind}@realm@${realmKey(cell)}` }, at);
  if (!paid) return { ok: false, problem: 'empty' };
  if (isLava(g, cell.x, cell.y, cell.z)) cell.filledLava = true;
  return { ok: true, state: { ...paid, realm: writePlacedBlock(state.realm, g, cell, kind) }, cell, kind };
}
