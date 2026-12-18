// BIG-CRYPT-1 THE RUNE GATE FLOOR + ITS CHOICE (docs/ROADMAP.md BIG-CRYPT-1; builds on C5 runeGate.ts and the counted caches).
// - ONE floor of a run is the rune gate floor (runeFloorOf: seeded, never the last floor). Only there the stairs down are sealed until
//   the keys are taken (the other floors get an empty RuneState: need 0, no label, never sealed).
// - When the gate is open the player, standing near the stairs (RUNE_GATE_PICK_BLOCKS), takes ONE of two gifts (input 'gate'):
//   'ward' = if you fall later this run, your RUNE_WARD_ITEMS best finds (by base value, one of each) stay yours on top of the caches;
//   'mend' = RUNE_MEND_HEAL of max hp back at once. Never gold, gems, items or xp: a ward only keeps what you found yourself.
// - Pure: no rng, no clock; the run fields are optional (runeFloor, gate), so older saved runs play as before.

import { DUNGEON_BLOCK, RUNE_GATE_PICK_BLOCKS, RUNE_MEND_HEAL, RUNE_WARD_ITEMS } from '../config.ts';
import { getFurnitureType } from '../furniture.ts';
import { getMaterialType, isMaterialId } from '../materials.ts';
import type { Loot } from './loot.ts';
import type { DungeonRun } from './run.ts';

export type GatePick = 'ward' | 'mend';
export const GATE_PICKS: readonly GatePick[] = ['ward', 'mend'];

/** The gate's gift taken on this run (floor = the gate floor). */
export interface GateState {
  floor: number;
  pick: GatePick;
}

/** The card words for each gift (title, one short line). */
export const GATE_CARDS: Readonly<Record<GatePick, { name: string; note: string }>> = {
  ward: { name: 'Ward', note: `Keep ${RUNE_WARD_ITEMS} finds if you fall.` },
  mend: { name: 'Mend', note: `Heal ${Math.round(RUNE_MEND_HEAL * 100)}% of your hp now.` },
};

/** A 32-bit hash of the run seed (its own salt, never the floor's rng). */
function gateHash(seed: number): number {
  let h = Math.imul((seed ^ 0x6a7e5) >>> 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return (h ^ (h >>> 13)) >>> 0;
}

/** The run's rune gate floor: 1 .. maxFloors - 1 by the seed; 0 = none (a one-floor run). */
export function runeFloorOf(seed: number, maxFloors: number): number {
  if (maxFloors <= 1) return 0;
  return 1 + (gateHash(seed) % (maxFloors - 1));
}

/** True while the gate's gift can be taken: active crypt run, on the gate floor, every key taken, no gift yet, near the stairs. */
export function gateChoiceOpen(r: Pick<DungeonRun, 'place' | 'status' | 'floor' | 'runes' | 'gate' | 'player' | 'map'>): boolean {
  const s = r.runes;
  if (r.place !== 'crypt' || r.status !== 'active' || r.gate) return false;
  if (!s || s.floor !== r.floor || s.need <= 0 || s.got < s.need) return false;
  const c = Math.floor(r.player.x / DUNGEON_BLOCK);
  const row = Math.floor(r.player.y / DUNGEON_BLOCK);
  return Math.max(Math.abs(c - r.map.exit.c), Math.abs(row - r.map.exit.r)) <= RUNE_GATE_PICK_BLOCKS;
}

/** The 'gate' input: takes one gift (event 'gate_pick'); anything else does nothing. */
export function gateInput(r: DungeonRun, pick: GatePick): void {
  if (!GATE_PICKS.includes(pick) || !gateChoiceOpen(r)) return;
  r.gate = { floor: r.floor, pick };
  const p = r.player;
  let healed = 0;
  if (pick === 'mend') {
    healed = Math.min(p.maxHp - p.hp, Math.round(p.maxHp * RUNE_MEND_HEAL));
    p.hp += healed;
  }
  r.events.push({ t: 'gate_pick', pick, healed });
}

/** An item's base value (materials and furniture; unknown = 0). */
export function lootValue(item: string): number {
  try {
    return isMaterialId(item) ? getMaterialType(item).baseValue : getFurnitureType(item).baseValue;
  } catch {
    return 0;
  }
}

/**
 * The ward at death: of `pool` (bag + floor drops), the `n` best single finds by base value (one of each item, ties by first seen),
 * gold and gems never. Pure.
 */
export function wardPicks(pool: readonly Loot[], n: number = RUNE_WARD_ITEMS): Loot[] {
  const seen: string[] = [];
  for (const l of pool) {
    if (l.qty <= 0 || l.item === 'gold' || l.item === 'gems' || l.item === 'gem' || seen.includes(l.item)) continue;
    seen.push(l.item);
  }
  return seen
    .map((item, i) => ({ item, i, v: lootValue(item) }))
    .sort((a, b) => b.v - a.v || a.i - b.i)
    .slice(0, Math.max(0, n))
    .map(({ item }) => ({ item, qty: 1 }));
}

/** True when the run took the ward. */
export function hasWard(r: Pick<DungeonRun, 'gate'>): boolean {
  return r.gate?.pick === 'ward';
}
