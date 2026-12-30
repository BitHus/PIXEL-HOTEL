// R22-PLACE THE WOODLAND (woods.ts): the outdoor place south-west of the town. The numbers; the layout is shared/data/woods.json.

import type { MaterialId } from '../types.ts';

/** The woodland's room id (a data room like the castle square: negative, never saved). */
export const WOODS_ROOM_ID = -120;
/** Hits an ore rock takes. */
export const WOODS_ROCK_HITS = 5;
/** Between two swings of the pickaxe at a rock (ms). */
export const WOODS_ROCK_COOLDOWN_MS = 450;
/** A felled tree grows back after this long: slower than the lake (5 min), so 22 trees together stay under the lake's wood per hour. */
export const WOODS_TREE_REGROW_MS = 30 * 60_000;
/** A broken rock shows its ore again after this long. */
export const WOODS_ROCK_REGROW_MS = 45 * 60_000;
/** A picked patch (berries, mushrooms, herbs) grows back after this long. */
export const WOODS_FORAGE_REGROW_MS = 3 * 60 * 60_000;
/** How far (px) the avatar may stand from a thing to use it. */
export const WOODS_REACH_PX = 72;
/** How far (px) the avatar may stand from the water it casts into. */
export const WOODS_CAST_REACH_PX = 160;
/** A rock gives this much coal, and by chance one ore. */
export const WOODS_ROCK_COAL = { min: 1, max: 2 } as const;
export const WOODS_ROCK_COPPER_CHANCE = 0.4;
export const WOODS_ROCK_IRON_CHANCE = 0.12;

/** EACH TREE ITS OWN NATURE (26 Dec 2026, vault 'Diepte bos mijn crypte' step 1): which tree stands where is in shared/data/woods.json. */
export type WoodsTreeKind = 'oak' | 'birch' | 'fir' | 'elm';
export interface WoodsTreeDef {
  name: string;
  /** Hits with the basic axe (a better axe needs fewer, sweep.ts treeHitsNeeded). */
  hits: number;
  wood: { min: number; max: number };
  /** At most ONE of these falls out with the wood: the chance of each (0 to 1, together under 1). */
  extras: Partial<Record<MaterialId, number>>;
}
export const WOODS_HOLLOW_LOOT = { wild_honey: 1 } as const;
/** The 22 trees together give 2.36 wood, 0.20 resin and 0.04 amber a tree: not more than the old one-kind-fits-all roll (2.5, 0.20, 0.045). */
export const WOODS_TREES: Readonly<Record<WoodsTreeKind, WoodsTreeDef>> = {
  oak: { name: 'Oak', hits: 7, wood: { min: 3, max: 4 }, extras: { golden_acorn: 0.04, amber: 0.04, resin: 0.1 } },
  birch: { name: 'Birch', hits: 3, wood: { min: 1, max: 2 }, extras: { brown_cap: 0.15, resin: 0.05, hop_cone: 0.6 } },
  fir: { name: 'Fir', hits: 5, wood: { min: 2, max: 3 }, extras: { amber: 0.04, resin: 0.5 } },
  elm: { name: 'Elm', hits: 5, wood: { min: 2, max: 3 }, extras: { amber: 0.07, resin: 0.1 } },
};
