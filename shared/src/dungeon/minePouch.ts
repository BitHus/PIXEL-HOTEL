// SURPRISE LADDER V3: MINE POUCHES (vault 03 Ontwerp/Verrassingsladder.md 'Mijn, het buitzakje'). A visit started with pouches (bank.ts
// startMine) hides them in plain ore and stone nodes: the chance per node and the tier odds per depth are surprises.json 'mine_pouch',
// laid out per floor with the ladder's OWN rng (placeMinePouches), so nodes, ladder, mobs and every other roll stay as they were. A
// broken node pops its pouch, at most capPerFloor (2) a floor; it lies closed in its tier look until the player walks onto it, taps it
// in reach ('use') or DROP_LIFE_MS passes: then it goes CLOSED into the bag (SAVE 95, closedFinds.ts); leaving the floor in ANY way takes what still lies there (what is in it is never lost).
// This file only says WHEN one is picked up ('pouch_open'); closedFinds.ts bags it. The first pouch ever is sure: within the first
// firstWithinOre (12) ore nodes of a visit, bronze.
// R21-CHEST-1c THE MINE CHEST: a floor's hidden vault (mineBands.ts, behind the cracked wall, from VAULT_FROM_DEPTH) holds ONE ladder
// chest. It stands closed in its tier look the moment the wall gives way (vaultChest), is picked up exactly like a pouch (walk
// onto it, tap or Use in reach, DROP_LIFE_MS, leaving the floor), and never counts for the pouches' cap. Its tier is the floor's own
// (surprise.ts mineChestTier), its contents the mine ladder table with one extra floor roll. Pure.

import { CHEST_OPEN_REACH, DIG_REACH_PX, DROP_LIFE_MS, DROP_PICKUP_DELAY_MS } from '../config.ts';
import type { SurpriseTier } from '../config/surprise.ts';
import type { Point } from '../types.ts';
import { getSurpriseSource, mineChestTier, MINE_POUCH_SALT, placeMinePouches, surpriseOn, type MineNodeKind } from '../surprise.ts';
import { blockCenter } from './grid.ts';
import { floorRng } from './layoutCommon.ts';
import { getMineBlock, type MineBlockId } from './mineBlocks.ts';
import type { DigState, DungeonRun } from './run.ts';

/** A closed pouch (or the vault's chest) on the floor (world px). */
export interface GroundPouch {
  id: number;
  tier: SurpriseTier;
  x: number;
  y: number;
  /** r.timeMs when it popped out. */
  bornMs: number;
  /** The player's first mine pouch ever: fixed contents. */
  first?: true;
  /** R21-CHEST-1c: the mine chest of the floor's vault (source 'mine_chest'), not a pouch. */
  chest?: true;
}

/** The pouches of a mine visit (DungeonRun.pouches). */
export interface PouchState {
  /** This floor's hidden pouches: cell -> tier. */
  hid: Record<number, SurpriseTier>;
  /** Popped on this floor (at most capPerFloor). */
  popped: number;
  /** Popped this visit (the next id). */
  made: number;
  ground: GroundPouch[];
  /** The sure first one: ore nodes still to break before it pops. Missing = the player had it already. */
  firstIn?: number;
}

/** What a node counts as for the pouch chances: ore (also the rare ones), plain stone, or fill (dirt, clay and anything else: never). */
export function pouchNodeKind(kind: MineBlockId | ''): MineNodeKind {
  if (kind === 'stone') return 'stone';
  if (kind === '') return 'fill';
  const b = getMineBlock(kind);
  return !b.filler && !b.unbreakable && b.drop ? 'ore' : 'fill';
}

/** The hidden pouches of a floor. A node that hides a find already (geode, crate, gas) and the ladder rock hold none. */
export function hidePouches(seed: number, depth: number, dig: Pick<DigState, 'kinds' | 'finds' | 'ladder'>): Record<number, SurpriseTier> {
  const nodes = dig.kinds.map((k, cell) => (dig.finds?.[cell] || cell === dig.ladder ? 'fill' : pouchNodeKind(k)));
  // Not capped here: the cap counts the ones that POP, or the top rows of a big floor would hold them all.
  return Object.fromEntries(placeMinePouches(seed, depth, nodes, undefined, Infinity));
}

/** A visit's pouches on its first floor; `first` = the player never opened a mine pouch. */
export function startPouches(seed: number, depth: number, dig: DigState, first: boolean): PouchState {
  const within = getSurpriseSource('mine_pouch').trigger.firstWithinOre as number;
  return {
    hid: hidePouches(seed, depth, dig),
    popped: 0,
    made: 0,
    ground: [],
    ...(first && surpriseOn('mine_pouch') ? { firstIn: 1 + Math.floor(floorRng(seed, MINE_POUCH_SALT)() * within) } : {}),
  };
}

/** A node at `cell` just broke (by a swing): its pouch, or the sure first one, pops out at `at`. */
export function pouchOnBreak(r: DungeonRun, cell: number, kind: MineBlockId, at: Point): void {
  const s = r.pouches;
  if (!s) return;
  const { firstIn, ...rest } = s;
  const left = firstIn === undefined ? undefined : firstIn - (pouchNodeKind(kind) === 'ore' ? 1 : 0);
  const hidden = s.hid[cell];
  const room = s.popped < (getSurpriseSource('mine_pouch').trigger.capPerFloor as number);
  const first = left !== undefined && room && (left <= 0 || hidden !== undefined);
  if (!first && (hidden === undefined || !room)) {
    if (left !== undefined) r.pouches = { ...s, firstIn: left };
    return;
  }
  const hid = { ...s.hid };
  delete hid[cell];
  const p: GroundPouch = { id: s.made + 1, tier: first ? 'bronze' : hidden!, x: at.x, y: at.y, bornMs: r.timeMs, ...(first ? { first: true as const } : {}) };
  r.pouches = { ...rest, hid, popped: s.popped + 1, made: p.id, ground: [...s.ground, p] };
  r.events.push({ t: 'pouch_drop', id: p.id, tier: p.tier, cell });
}

/**
 * R21-CHEST-1c: the vault behind the cracked wall just opened (`cells` = its floor cells, rockFinds.ts): the floor's mine chest stands
 * in it, closed, in its tier. The cell straight behind the wall's own (cells[1]), so it shows through the gap. Not a pop of the cap.
 */
export function vaultChest(r: DungeonRun, cells: readonly number[]): void {
  const s = r.pouches;
  const tier = s && r.dig && cells.length > 0 ? mineChestTier(r.seed, r.dig.depth) : null;
  if (!s || !tier) return;
  const cell = cells[Math.min(1, cells.length - 1)]!;
  const at = blockCenter(cell % r.map.cols, Math.floor(cell / r.map.cols));
  const p: GroundPouch = { id: s.made + 1, tier, x: at.x, y: at.y, bornMs: r.timeMs, chest: true };
  r.pouches = { ...s, made: p.id, ground: [...s.ground, p] };
  r.events.push({ t: 'pouch_drop', id: p.id, tier, cell, chest: true });
}

/** Picks one pouch up: it leaves the floor and the 'pouch_open' event puts it in the bag. */
export function openPouch(r: DungeonRun, p: GroundPouch, left = false): void {
  if (!r.pouches || (r.bagShut && !left)) return;
  r.pouches = { ...r.pouches, ground: r.pouches.ground.filter((x) => x.id !== p.id) };
  r.events.push({ t: 'pouch_open', id: p.id, tier: p.tier, x: p.x, y: p.y, ...(p.first ? { first: true as const } : {}), ...(left ? { left: true as const } : {}), ...(p.chest ? { chest: true as const } : {}) });
}

/** One tick: a pouch walked onto (after the pop was seen), or lying there for DROP_LIFE_MS, opens. */
export function tickPouches(r: DungeonRun): void {
  for (const p of r.pouches?.ground ?? []) {
    const age = r.timeMs - p.bornMs;
    if (age >= DROP_LIFE_MS || (age >= DROP_PICKUP_DELAY_MS && Math.hypot(p.x - r.player.x, p.y - r.player.y) <= CHEST_OPEN_REACH)) openPouch(r, p);
  }
}

/** The floor is left (deeper, out, carried out): every pouch still lying there opens. */
export function sweepPouches(r: DungeonRun): void {
  for (const p of r.pouches?.ground ?? []) openPouch(r, p, true);
}

/** The next floor's pouches (call after its dig state is set). */
export function nextFloorPouches(r: DungeonRun): void {
  if (r.pouches && r.dig) r.pouches = { ...r.pouches, hid: hidePouches(r.seed, r.dig.depth, r.dig), popped: 0, ground: [] };
}

/** The nearest closed pouch a tap or 'use' reaches: the pickaxe's reach, so one just dug out can always be opened from where you stand. */
export function pouchInReach(r: Pick<DungeonRun, 'player' | 'pouches'>, id?: number): GroundPouch | null {
  const dist = (p: Point): number => Math.hypot(p.x - r.player.x, p.y - r.player.y);
  let best: GroundPouch | null = null;
  for (const p of r.pouches?.ground ?? []) {
    if (id !== undefined && p.id !== id) continue;
    if (dist(p) <= DIG_REACH_PX && (!best || dist(p) < dist(best))) best = p;
  }
  return best;
}
