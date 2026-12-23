// FH-C2 THE MOVING CRATE (docs/PLAN-FIRST-HOUR-13DEC.md C2; ROADMAP FH-C + L5 S3; owner Q3 recommendation YES: old farm rooms into a
// moving crate, timers kept, every block back once, nothing lost). PURE and NOT WIRED: no SAVE shape, no GameAPI, no client. Slice C3
// (a SAVE bump, server first, owner-coordinated) stores the crate in the state and calls packFarm in a migration; until then these rules
// only prove that the move can never make or lose a thing (farmToLand.test.ts, fast-check conservation).
//
// packFarm: what a farm room holds goes into ONE crate: every plant with its timers (seed, splice partner, planted / ready time, companion
// and watering marks), every block of every stack (precious ones too: they come back whole, once), every ground drop, every placed piece
// of furniture (by uid). Nothing goes straight to the bag.
// crateTake: blocks and drops into the bag through ONE ledger entry each ('block_return' for blocks, never a new Book find; 'pickup' for
// drops, like a room pickup), only what the bag has room for (bagHasRoomFor rule: a stack it holds, or a free slot); the rest stays in
// the crate. Furniture goes back to the inventory with its old uid (no ledger: furniture only changes place).
// crateHarvest: a RIPE crate plant is harvested exactly like a farm plant (farm.ts harvestPlant + harvestToState, same ledger reasons),
// its things go in the bag (no floor to pop them on). An unripe one is refused: a tap can never destroy it.
// crateReplant: a crate plant goes onto a land host block with its timers unchanged, under the land's own plant rules (realmPlantProblem:
// soil for food crops, the plant cap, reach, no tree in the way). Moving a plant changes no item, so it writes no ledger entry.

import { bagSlotsOf, bonusesOf } from './skillRules.ts';
import { harvestPlant, harvestToState, isRipe, readyInMs, type HarvestRoll } from './farm.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import type { Plant } from './room.ts';
import type { MaterialId, Rng } from './types.ts';
import { ownedClothing } from './wardrobe.ts';
import type { RealmCell, RealmGrid } from './realm/grid.ts';
import { otherCropsOf, realmPlantProblem } from './realm/plants.ts';
import { realmReachBonus, type RealmProblem } from './realm/place.ts';
import { realmKey } from './realm/state.ts';
import { realmTreeAt, realmTreeTrunkAt } from './realm/trees.ts';
import type { RealmBody } from './realm/walk.ts';
import { isSaplingId } from './treeData.ts';

type Counts = Partial<Record<MaterialId, number>>;

/** One plant in the crate: the farm's own Plant (timers untouched) and the farm cell it came from ("col,row", for the Moving day card). */
export interface CratePlant {
  plant: Plant;
  from: string;
}

export interface MovingCrate {
  /** The farm room it was packed from. */
  fromRoom: number;
  packedAt: number;
  plants: CratePlant[];
  /** Every block of every stack, by id (precious ones too). */
  blocks: Counts;
  /** Ground drops that lay in the farm, by item: found ones (a break or harvest) ... */
  drops: Counts;
  /** ... and the player's own drops (they come back without a Book count, like a room pickup marked notFound). */
  ownDrops: Counts;
  /** Furniture placed in the farm (uids); back to the inventory with the same uid. */
  furniture: number[];
}

const add = (into: Counts, id: MaterialId, n: number): void => {
  if (n > 0) into[id] = (into[id] ?? 0) + n;
};

/** Packs a farm room (the player's own, kind 'farm') into a crate. Null = no such farm. The state itself is not changed (C3 removes the room). */
export function packFarm(state: GameState, roomId: number, at: number): MovingCrate | null {
  const room = state.rooms.find((r) => r.id === roomId);
  if (!room || room.kind !== 'farm' || room.ownerId !== state.player.id) return null;
  const blocks: Counts = {};
  for (const stack of Object.values(room.blocks)) for (const b of stack) add(blocks, b.id as MaterialId, 1);
  const drops: Counts = {};
  const ownDrops: Counts = {};
  for (const d of room.drops ?? []) add(d.by === 'player' ? ownDrops : drops, d.item, d.qty);
  const plants = Object.keys(room.plants)
    .sort()
    .map((from) => ({ plant: { ...room.plants[from]! }, from }));
  const furniture = state.items.filter((i) => i.roomId === roomId).map((i) => i.uid);
  return { fromRoom: roomId, packedAt: at, plants, blocks, drops, ownDrops, furniture };
}

/** Everything a crate holds, as one count per id (plants count their seed and splice partner: what was put in the ground). */
export function crateCounts(crate: MovingCrate): Record<string, number> {
  const out: Record<string, number> = {};
  const put = (id: string, n: number) => {
    if (n > 0) out[id] = (out[id] ?? 0) + n;
  };
  for (const c of [crate.blocks, crate.drops, crate.ownDrops]) for (const [id, n] of Object.entries(c)) put(id, n ?? 0);
  for (const p of crate.plants) {
    put(p.plant.seed, 1);
    if (p.plant.with) put(p.plant.with, 1);
  }
  for (const uid of crate.furniture) put(`furniture#${uid}`, 1);
  return out;
}

/** The same count for a farm room as it stands (the conservation check: crateCounts(packFarm(s, id)) equals this). */
export function farmCounts(state: GameState, roomId: number): Record<string, number> {
  const room = state.rooms.find((r) => r.id === roomId);
  const out: Record<string, number> = {};
  if (!room) return out;
  const put = (id: string, n: number) => {
    if (n > 0) out[id] = (out[id] ?? 0) + n;
  };
  for (const stack of Object.values(room.blocks)) for (const b of stack) put(b.id, 1);
  for (const d of room.drops ?? []) put(d.item, d.qty);
  for (const p of Object.values(room.plants)) {
    put(p.seed, 1);
    if (p.with) put(p.with, 1);
  }
  for (const i of state.items) if (i.roomId === roomId) put(`furniture#${i.uid}`, 1);
  return out;
}

/** True when the crate holds nothing any more. */
export const crateEmpty = (c: MovingCrate): boolean =>
  c.plants.length === 0 && c.furniture.length === 0 && [c.blocks, c.drops, c.ownDrops].every((m) => Object.values(m).every((n) => !n));

/** The crate plants that are ripe now (indexes), for the "harvest from the crate" row. */
export function crateRipe(crate: MovingCrate, at: number): number[] {
  return crate.plants.flatMap((p, i) => (isRipe(p.plant, at) ? [i] : []));
}

/**
 * Splits `want` into what the bag can take now (a stack it already holds always; a new id only while a free slot is left, counting the
 * ones this take fills) and what stays.
 */
function fitBag(state: GameState, want: Counts, slotsUsed: { n: number }): { take: Counts; keep: Counts } {
  const m = state.player.materials;
  const slots = bagSlotsOf(bonusesOf(state.player));
  const take: Counts = {};
  const keep: Counts = {};
  for (const id of Object.keys(want).sort() as MaterialId[]) {
    const n = want[id] ?? 0;
    if (n <= 0) continue;
    if ((m[id] ?? 0) > 0) take[id] = n;
    else if (slotsUsed.n < slots) {
      take[id] = n;
      slotsUsed.n++;
    } else keep[id] = n;
  }
  return { take, keep };
}

const any = (c: Counts): boolean => Object.values(c).some((n) => (n ?? 0) > 0);

export interface CrateTakeResult {
  state: GameState;
  crate: MovingCrate;
  /** True when something stayed behind because the bag was full. */
  bagFull: boolean;
}

/**
 * Takes the crate's blocks, drops and furniture: blocks in ONE 'block_return' entry (notFound: they come back), drops in ONE 'pickup'
 * entry (the player's own ones notFound), furniture to the inventory. Only what the bag has room for; the rest stays in the crate.
 * Null = the ledger refused (it never should: these entries only add).
 */
export function crateTake(state: GameState, crate: MovingCrate, at: number): CrateTakeResult | null {
  const slotsUsed = { n: Object.values(state.player.materials).filter((n) => (n ?? 0) > 0).length };
  const b = fitBag(state, crate.blocks, slotsUsed);
  const d = fitBag(state, crate.drops, slotsUsed);
  const o = fitBag(state, crate.ownDrops, slotsUsed);
  let s = state;
  if (any(b.take)) {
    const next = applyChange(s, { reason: 'block_return', materials: b.take, notFound: b.take, note: `moving crate blocks (room ${crate.fromRoom})` }, at);
    if (!next) return null;
    s = next;
  }
  const dropsIn: Counts = { ...d.take };
  for (const [id, n] of Object.entries(o.take) as [MaterialId, number][]) dropsIn[id] = (dropsIn[id] ?? 0) + n;
  if (any(dropsIn)) {
    const next = applyChange(s, { reason: 'pickup', materials: dropsIn, ...(any(o.take) ? { notFound: o.take } : {}), note: `moving crate drops (room ${crate.fromRoom})` }, at);
    if (!next) return null;
    s = next;
  }
  if (crate.furniture.length > 0) {
    const back = new Set(crate.furniture);
    s = { ...s, items: s.items.map((i) => (back.has(i.uid) ? { ...i, roomId: null, x: 0, y: 0, onItemUid: null } : i)) };
  }
  const left: MovingCrate = { ...crate, blocks: b.keep, drops: d.keep, ownDrops: o.keep, furniture: [] };
  return { state: s, crate: left, bagFull: any(b.keep) || any(d.keep) || any(o.keep) };
}

export type CrateHarvestResult =
  | { ok: false; problem: 'no_plant' | 'unripe' | 'refused'; leftMs?: number }
  | { ok: true; state: GameState; crate: MovingCrate; roll: HarvestRoll };

/** Harvests the ripe crate plant at `index` like a farm plant (same roll, same ledger entry, same xp); its things go in the bag. */
export function crateHarvest(state: GameState, crate: MovingCrate, index: number, at: number, rng: Rng): CrateHarvestResult {
  const entry = crate.plants[index];
  if (!entry) return { ok: false, problem: 'no_plant' };
  if (!isRipe(entry.plant, at)) return { ok: false, problem: 'unripe', leftMs: readyInMs(entry.plant, at) };
  const roll = harvestPlant(entry.plant, rng, ownedClothing(state.player), bonusesOf(state.player));
  const done = harvestToState(state, entry.plant, roll, at, { key: `crate@${entry.from}`, remove: (x) => x });
  if (!done) return { ok: false, problem: 'refused' };
  return { ok: true, state: done, crate: { ...crate, plants: crate.plants.filter((_, i) => i !== index) }, roll };
}

export type CrateReplantResult =
  | { ok: false; problem: RealmProblem | 'no_plant' | 'tree' | 'sapling' }
  | { ok: true; state: GameState; crate: MovingCrate };

/**
 * Puts the crate plant at `index` on a land host block, timers unchanged (a ripe one stays ripe, a growing one keeps its time left).
 * The land's rules decide (realmPlantProblem: host, soil for a food crop, cap, reach with `body`; no tree there). No ledger entry.
 */
export function crateReplant(state: GameState, crate: MovingCrate, index: number, g: RealmGrid, host: RealmCell, at: number, body: RealmBody | null): CrateReplantResult {
  const entry = crate.plants[index];
  if (!entry) return { ok: false, problem: 'no_plant' };
  if (isSaplingId(entry.plant.seed)) return { ok: false, problem: 'sapling' };
  const problem = realmPlantProblem(state.realm, g, host, entry.plant.seed, body, realmReachBonus(state.player), otherCropsOf(state));
  if (problem) return { ok: false, problem };
  if (realmTreeAt(state.realm, g, host, at) || realmTreeTrunkAt(state.realm, g, { x: host.x, y: host.y + 1, z: host.z }, at)) return { ok: false, problem: 'tree' };
  const plants = { ...state.realm.plants, [realmKey(host)]: { ...entry.plant } };
  return { ok: true, state: { ...state, realm: { ...state.realm, plants } }, crate: { ...crate, plants: crate.plants.filter((_, i) => i !== index) } };
}
