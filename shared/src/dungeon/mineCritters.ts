// M-G MINE CRITTERS DROP MINE FINDS (docs/RESEARCH-PIXELWORLDS-NETHER-FISH-MINE.md M-G, ROADMAP BIG-MINE-1). Pure.
// A slime or bat killed in the mine drops, with MINE_CRITTER_DROP_CHANCE, ONE mine find from MINE_CRITTER_FINDS (bone, crystal, and on
// a deep band depth the band's block): the things the forge's pick fittings (pickUpgrades.json) ask for. The roll is a hash of the run
// seed, depth and enemy id (no rng drawn, so every other roll of the run stays where it was). Never a gem or gold; the cave guardian
// and the small ooze bits keep their own rules.

import { MINE_CRITTER_BAND_WEIGHT, MINE_CRITTER_DROP_CHANCE, MINE_CRITTER_FINDS, MINE_CRITTERS_ENABLED } from '../config.ts';
import { getMaterialType } from '../materials.ts';
import type { MaterialId, Rank } from '../types.ts';
import { bandRoll, deepBandAt } from './mineBands.ts';

/** The finds a critter kind may carry at a depth (weights > 0 only). */
export function critterFindsAt(kind: string, depth: number, bandsOn?: boolean): { item: string; weight: number }[] {
  const table = MINE_CRITTER_FINDS[kind === 'bat' ? 'bat' : 'slime'];
  const list = table.filter((f) => depth >= f.fromDepth && f.weight > 0).map((f) => ({ item: f.item, weight: f.weight }));
  const band = deepBandAt(depth, bandsOn);
  if (band && MINE_CRITTER_BAND_WEIGHT > 0) list.push({ item: band.block, weight: MINE_CRITTER_BAND_WEIGHT });
  return list;
}

/** The find a mine critter drops when killed, or null. Same seed, depth and enemy id = same answer. */
export function mineCritterDrop(
  seed: number,
  depth: number,
  enemyId: number,
  kind: string,
  on: boolean = MINE_CRITTERS_ENABLED,
  bandsOn?: boolean,
): { item: string; qty: number; rank: Rank } | null {
  if (!on) return null;
  if (bandRoll(seed ^ 0x6d47, depth, 200000 + enemyId) >= MINE_CRITTER_DROP_CHANCE) return null;
  const list = critterFindsAt(kind, depth, bandsOn);
  const total = list.reduce((s, f) => s + f.weight, 0);
  if (total <= 0) return null;
  let pick = bandRoll(seed ^ 0x4d47, depth, 300000 + enemyId) * total;
  for (const f of list) {
    pick -= f.weight;
    if (pick < 0) return { item: f.item, qty: 1, rank: getMaterialType(f.item as MaterialId).rank };
  }
  const last = list[list.length - 1]!;
  return { item: last.item, qty: 1, rank: getMaterialType(last.item as MaterialId).rank };
}
