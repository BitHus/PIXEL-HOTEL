// D4 M2 FINDS IN THE ROCK (owner 14 Dec, docs/PLAN-DEPTH-14DEC.md Mine M2): some nodes of a cave floor hide something.
// - GEODE: a floor's rare node (crystal, gold vein, diamond) with GEODE_CHANCE; it takes no hits, only GEODE_TAPS TIMED taps
//   (pickRhythm.ts) open it, and it gives the same rare item and gem roll it always did (the floor's own rare roll, nothing extra).
// - GAS POCKET: from GAS_FROM_DEPTH, in a plain stone node; broken it hisses GAS_TELL_MS, then hurts within GAS_RADIUS_PX.
// - FOSSIL: a stone node with a bone print; broken it gives FOSSIL_BONE bone (instead of the stone's own chance drop).
// - BURIED CRATE: from CRATE_FROM_DEPTH, in a dirt node (CRATE_HITS hits); it holds the ore of CRATE_NODES ordinary ore nodes of the
//   floor, which turn to plain stone: the same ore per floor, bundled, no gem roll (no new money).
// Laid out by placeRockFinds after the floor is built, with its OWN seeded rng, so every floor's nodes, ladder and mobs stay exactly as
// they were. Pure.

import {
  CRATE_CHANCE,
  CRATE_FROM_DEPTH,
  CRATE_HITS,
  CRATE_NODES,
  FINDS_SPAWN_CLEAR,
  FOSSIL_BONE,
  FOSSIL_CHANCE,
  FOSSIL_MAX,
  GAS_FROM_DEPTH,
  GAS_MAX,
  GAS_TELL_MS,
  GEODE_CHANCE,
  GEODE_TAPS,
  ROCK_FINDS_ENABLED,
} from '../config.ts';
import { rngInt } from '../rng.ts';
import { oreQtyOf } from '../skillRules.ts';
import { xpFor } from '../xp.ts';
import type { Rank, Rng } from '../types.ts';
import type { DigHooks } from './mineStep.ts';
import { floorRng } from './layoutCommon.ts';
import { getMineBlock, type MineBlockId } from './mineBlocks.ts';
import type { DigState, DungeonBlock, DungeonRun, RockFind } from './run.ts';
import { blockCenter } from './grid.ts';
import { vaultLoot, vaultWallHits } from './mineBands.ts';
import { vaultChest } from './minePouch.ts';
import { capLoot } from './caveCaps.ts';
import type { Loot } from './loot.ts';

/** Where a floor's finds may go: the built floor's kinds, its rare cells, the ladder, the vein cells (lodes and seam) and the spawn. */
export interface FindsInput {
  kinds: readonly (MineBlockId | '')[];
  cols: number;
  rare: readonly number[];
  ladder: number;
  veins: readonly number[];
  spawn: number;
}

function shuffle<T>(rng: Rng, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
}

/** An ordinary ore node (a crate may pack it): not filler, rare or bedrock. */
const plainOre = (k: MineBlockId): boolean => {
  const b = getMineBlock(k);
  return !b.filler && !b.rare && !b.unbreakable && !!b.drop;
};

/** The finds of one floor and the kinds after them (a crate's ore nodes become stone). Same seed and depth = same finds. Off (kill
 *  switch or `on` false) = no finds and the kinds unchanged. */
export function placeRockFinds(
  seed: number,
  depth: number,
  f: FindsInput,
  on: boolean = ROCK_FINDS_ENABLED,
): { kinds: (MineBlockId | '')[]; finds: Record<number, RockFind> } {
  const kinds = f.kinds.slice();
  const finds: Record<number, RockFind> = {};
  if (!on) return { kinds, finds };
  const rng = floorRng(seed, 3000 + depth);
  const veins = new Set(f.veins);
  const sc = f.spawn % f.cols;
  const sr = Math.floor(f.spawn / f.cols);
  const fromSpawn = (cell: number): number => Math.abs((cell % f.cols) - sc) + Math.abs(Math.floor(cell / f.cols) - sr);
  const free = (cell: number): boolean => cell !== f.ladder && !veins.has(cell) && finds[cell] === undefined && fromSpawn(cell) >= FINDS_SPAWN_CLEAR;
  const cellsOf = (ok: (k: MineBlockId) => boolean): number[] => shuffle(rng, kinds.flatMap((k, cell) => (k !== '' && ok(k) && free(cell) ? [cell] : [])));

  // Geodes: the floor's own rares (never near the spawn: rares already keep DIG_SPAWN_CLEAR).
  for (const cell of f.rare) if (kinds[cell] && rng() < GEODE_CHANCE) finds[cell] = { kind: 'geode', taps: 0 };

  // Gas pockets and fossils in plain stone.
  const gas = depth >= GAS_FROM_DEPTH ? rngInt(rng, 0, GAS_MAX) : 0;
  const fossils = rng() < FOSSIL_CHANCE ? FOSSIL_MAX : 0;
  const stones = cellsOf((k) => k === 'stone');
  for (let i = 0; i < gas && stones.length > 0; i++) finds[stones.pop()!] = { kind: 'gas' };
  for (let i = 0; i < fossils && stones.length > 0; i++) finds[stones.pop()!] = { kind: 'fossil' };

  // A buried crate in dirt, packed with the ore of CRATE_NODES ordinary ore nodes (not hard, not rare, not in a vein).
  if (depth >= CRATE_FROM_DEPTH && rng() < CRATE_CHANCE) {
    const dirt = cellsOf((k) => k === 'dirt');
    const ore = cellsOf((k) => plainOre(k) && !getMineBlock(k).hard);
    if (dirt.length > 0 && ore.length > 0) {
      const holds: MineBlockId[] = [];
      for (const cell of ore.slice(0, CRATE_NODES)) {
        holds.push(kinds[cell] as MineBlockId);
        kinds[cell] = 'stone';
      }
      finds[dirt[0]!] = { kind: 'crate', holds };
    }
  }
  return { kinds, finds };
}

/** The hits a node needs: a crate CRATE_HITS (at least its own), a cracked vault wall VAULT_WALL_HITS, anything else its kind's hits. */
export function findHits(d: Pick<DigState, 'finds'>, cell: number, base: number, hitsLess = 0): number {
  const kind = d.finds?.[cell]?.kind;
  // M-C: a Pry wedge takes `hitsLess` off a crate or a cracked wall, never below the rock's own hits.
  if (kind === 'vault') return Math.max(base, vaultWallHits(base) - hitsLess); // D12 M4: the cracked wall
  return kind === 'crate' ? Math.max(base, CRATE_HITS - hitsLess) : base;
}

/** M-C: the timed taps a geode needs (GEODE_TAPS less a Geode chisel's `tapsLess`, never below 1). */
export const geodeTapsNeeded = (tapsLess = 0): number => Math.max(1, GEODE_TAPS - tapsLess);

/** A swing on a geode: a timed one adds a tap ('geode_tap'), anything else clinks ('geode_dull'). True = this tap opened it (the
 *  caller breaks the node as usual and it drops its rare item). */
export function geodeSwing(r: DungeonRun, cell: number, timed: boolean): boolean {
  const d = r.dig!;
  const g = d.finds?.[cell];
  if (!g || g.kind !== 'geode') return true;
  if (!timed) {
    r.events.push({ t: 'geode_dull', cell });
    return false;
  }
  const taps = (g.taps ?? 0) + 1;
  const need = geodeTapsNeeded(r.player.pickFit?.geodeTapsLess);
  if (taps >= need) return true;
  d.finds = { ...d.finds, [cell]: { ...g, taps } };
  r.events.push({ t: 'geode_tap', cell, taps, need });
  return false;
}

/** A node with a find just broke: the find leaves the floor's list. Gas starts hissing, a fossil gives bone, a crate its ore (true =
 *  handled, no other drop); a geode returns false (its rare item drops the usual way). */
export function openFind(r: DungeonRun, cell: number, find: RockFind, now: number, rng: Rng, hooks: DigHooks, at: { x: number; y: number }): boolean {
  const d = r.dig!;
  const rest = { ...d.finds };
  delete rest[cell];
  d.finds = rest;
  const cols = r.map.cols;
  if (find.kind === 'gas') {
    d.hazards = [...d.hazards, { c: cell % cols, r: Math.floor(cell / cols), kind: 'gas', state: 'cracking', crackMs: GAS_TELL_MS }];
    r.events.push({ t: 'gas_hiss', cell, at: now + GAS_TELL_MS });
    return true;
  }
  if (find.kind === 'fossil') {
    hooks.addLoot([{ item: 'bone', qty: FOSSIL_BONE }], at);
    return true;
  }
  if (find.kind === 'cap') {
    hooks.addLoot(capLoot(find.cap ?? 'brown_cap', rng), at); // M4
    return true;
  }
  if (find.kind === 'vault') {
    // D12 M4: the vault behind the cracked wall opens (its bedrock turns to floor) and the band's blocks lie inside. Never a gem.
    const cells = find.cells ?? [];
    const open = new Set(cells);
    d.kinds = d.kinds.map((k, i) => (open.has(i) ? '' : k));
    const blocks: DungeonBlock[] = r.map.blocks.slice();
    for (const c of cells) blocks[c] = 'floor';
    r.map = { ...r.map, blocks };
    d.rev += 1;
    r.events.push({ t: 'vault_open', cell, cells });
    const loot = vaultLoot(d.depth, rng);
    if (loot.length > 0 && cells.length > 0) {
      const inside = cells.map((c) => blockCenter(c % cols, Math.floor(c / cols)));
      hooks.addLoot(loot, { x: inside.reduce((a, p) => a + p.x, 0) / inside.length, y: inside.reduce((a, p) => a + p.y, 0) / inside.length });
      hooks.gainXp(xpFor({ t: 'rare_block' }));
    }
    vaultChest(r, cells); // R21-CHEST-1c: the floor's ladder chest stands in the vault (its own rng: the roll above is as before)
    return true;
  }
  if (find.kind === 'crate') {
    const loot: (Loot & { rank?: Rank })[] = [];
    for (const k of find.holds ?? []) {
      const b = getMineBlock(k);
      if (!b.drop) continue;
      const qty = oreQtyOf(rngInt(rng, b.drop.min, b.drop.max), r.player.skill, rng);
      const same = loot.find((l) => l.item === b.drop!.item);
      if (same) same.qty += qty;
      else loot.push({ item: b.drop.item, qty });
    }
    if (loot.length > 0) {
      hooks.addLoot(loot, at);
      hooks.gainXp(xpFor({ t: 'ore', qty: loot.reduce((a, l) => a + l.qty, 0) })); // the same xp the nodes would have paid
    }
    return true;
  }
  return false;
}
