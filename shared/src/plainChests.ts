// PLAIN CHESTS IN THE BAG (SAVE 95, owner 1 Jan 2027: the closed finds REPLACE the chests that opened where they stood). The crypt's floor chests, the
// one hidden in a breakable, and the mine's lantern chests go closed into the bag too. Their loot is rolled the moment you take them, with the very same
// rolls as before (dungeon/step.ts openChest, mineStep.ts), and kept in the find (ClosedFind.loot): what happens to the run does not touch it, and
// loading a save changes nothing. They are no part of the surprise ladder (surprise.ts): no tier roll, no gift for the first one, no Book count.
// Mimics stay: they wake, and what they drop is run loot. Pure.

import { GEM_DROP_MULT, GEM_RANK_MULT, GEMS, GEMS_GAIN_ID, GLOWCAP_SPORE_CHANCE, MINE_HOLLOW_CHEST, MINE_POCKET_CHEST } from './config.ts';
import type { SurpriseTier } from './config/surprise.ts';
import { getLootTable, type Loot, type LootTableId, rankChances } from './dungeon/loot.ts';
import type { SheetLine } from './surprise.ts';
import type { Rank } from './types.ts';

interface PlainChest {
  name: string;
  /** Its picture and the colour of its frame; no roll. */
  tier: SurpriseTier;
  /** Rolled contents: this loot table, and the gems a chest of this rank drops. */
  table?: LootTableId;
  gems?: Rank;
  /** Or: always these. */
  sure?: readonly Loot[];
}

export const PLAIN_CHESTS = {
  crypt_wooden: { name: 'Wooden chest', tier: 'bronze', table: 'wooden_chest', gems: 'common' },
  crypt_golden: { name: 'Golden chest', tier: 'gold', table: 'golden_chest', gems: 'rare' },
  mine_pocket: { name: "Miners' chest", tier: 'silver', sure: MINE_POCKET_CHEST },
  mine_hollow: { name: 'Lantern chest', tier: 'gold', sure: MINE_HOLLOW_CHEST },
} as const satisfies Record<string, PlainChest>;

export type PlainChestId = keyof typeof PLAIN_CHESTS;

/** Only these pickups can be lost when abandoning a crypt run. */
export const isCryptFloorChest = (source: unknown): boolean => source === 'crypt_wooden' || source === 'crypt_golden';

export const plainChest = (id: string): PlainChest | undefined => (Object.hasOwn(PLAIN_CHESTS, id) ? PLAIN_CHESTS[id as PlainChestId] : undefined);

/** Run money and gems are one thing once they are home. */
export const isMoney = (item: string): boolean => item === 'gold' || item === GEMS_GAIN_ID;

/**
 * Exact chances of a closed plain chest, out of the same table as its roll. `extra` = the 'Gilded chests' day (one item roll more, dailyTwists.ts),
 * `spore` = a glowing floor (a glowcap spore for sure).
 */
export function plainSheet(id: PlainChestId, o: { extra?: boolean; spore?: boolean } = {}): SheetLine[] {
  const chest: PlainChest = PLAIN_CHESTS[id];
  if (chest.sure) return chest.sure.map((l) => ({ item: l.item, p: 1, mean: l.qty, min: l.qty, max: l.qty }));
  const table = getLootTable(chest.table!);
  const lines = new Map<string, { miss: number; mean: number; min: number; max: number }>();
  const hit = (item: string, p: number, mean: number, min: number, max: number): void => {
    const l = lines.get(item) ?? { miss: 1, mean: 0, min, max: 0 };
    lines.set(item, { miss: l.miss * (1 - p), mean: l.mean + mean, min: Math.min(l.min, min), max: l.max + max });
  };
  const byRank = rankChances(table);
  const one = (d: (typeof table.drops)[number]): number => (byRank[d.rank] * d.weight) / table.drops.filter((x) => x.rank === d.rank).reduce((a, x) => a + x.weight, 0);
  const money = table.drops.filter((d) => isMoney(d.item)).reduce((a, d) => a + one(d), 0);
  for (const d of table.drops) {
    const p = one(d);
    const avg = (d.min + d.max) / 2;
    hit(isMoney(d.item) ? GEMS_GAIN_ID : d.item, 1 - (1 - p) ** table.rolls, table.rolls * p * avg, d.min, d.max * table.rolls);
    // The gilded roll: the first thing that is no money, out of at most four goes at the whole table (step.ts itemsOnlyRoll).
    if (o.extra && !isMoney(d.item)) {
      const q = (p / (1 - money)) * (1 - money ** (table.rolls * 4));
      hit(d.item, q, q * avg, d.min, d.max);
    }
  }
  const g = GEMS.chest;
  const mult = GEM_DROP_MULT * GEM_RANK_MULT[chest.gems!];
  hit(GEMS_GAIN_ID, g.chance, (g.chance * mult * (g.min + g.max)) / 2, g.min * mult, g.max * mult);
  const spore = o.spore ? 1 : GLOWCAP_SPORE_CHANCE;
  hit('glowcap_spore', spore, spore, 1, 1);
  return [...lines].map(([item, l]) => ({ item, p: 1 - l.miss, mean: l.mean, min: l.min, max: l.max }));
}
