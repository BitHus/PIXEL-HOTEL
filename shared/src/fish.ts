// The catches of the lakeside (brief section 10d, step 9f): fish and the things fished up, data in
// shared/data/fish.json. Data only (the rolling is in fishing.ts), so materials.ts can build the
// stackable goods from it. Fish are shop goods of the category 'food'; fished-up things are
// materials. Both stack in Player.materials and are in the Book's Fish tab.

import type { FishWhen } from './fishWhen.ts';
import type { Icon } from './icons.ts';
import fishData from '../data/fish.json';
import type { FishId, Rank, ThingId } from './types.ts';

export type FishFamily = 'river' | 'pond' | 'deep';
export const FISH_FAMILIES: readonly FishFamily[] = ['river', 'pond', 'deep'];

export interface CatchType {
  id: FishId | ThingId;
  name: string;
  kind: 'fish' | 'thing';
  rank: Rank;
  baseValue: number;
  /** Placeholder icon colour (palette index). */
  color: number;
  icon: Icon;
  /** Fish only: the size range of a catch in cm. */
  minCm?: number;
  maxCm?: number;
  /** Fish only (GP3-9): the species families bait can aim at. */
  family?: FishFamily[];
  /** The weight among the catches of the same rank (fish 3, things 1). */
  weight: number;
  /** WA4 (fishWhen.ts): the place / weather / hour this catch likes (front of the table while it holds). */
  when?: FishWhen;
  /** WA4: true = it bites ONLY while `when` holds (never at the lakeside or the tavern pond). */
  only?: boolean;
  /** WA4: the short cast hint while `when` holds ('Rain brings the copper trout.'). */
  hint?: string;
  /** MI-12 (things only): one fixed line the item card may show (the message bottle's note). Look only, no rule reads it. */
  line?: string;
}

export const CATCH_TYPES = fishData as CatchType[];
export const FISH_TYPES = CATCH_TYPES.filter((c) => c.kind === 'fish');
export const THING_TYPES = CATCH_TYPES.filter((c) => c.kind === 'thing');
/** WA4: the catches that bite with no conditions (every row without `only`): the lakeside, the tavern pond and every base table. */
export const BASE_CATCH_TYPES = CATCH_TYPES.filter((c) => !c.only);

/** THE FUNNY TWELVE (SAVE 91): their own two pages of the Fish Book count them (fishBook.ts); the Book's percents and the trophy sets of an older
 *  save never move, so a reward that was earned stays earned. */
export const FUNNY_FISH: readonly string[] = ['bootfish', 'pincushion_puffer', 'bumble_angelfish', 'veil_ghostfish', 'pearl_angler', 'knightfin', 'dragonfin', 'squire_swordfish', 'cask_carp', 'big_tipper', 'rainbow_wrasse', 'nightsky_betta'];

export function getCatchType(id: string): CatchType {
  const c = CATCH_TYPES.find((x) => x.id === id);
  if (!c) throw new Error(`unknown catch ${id}`);
  return c;
}

export function isCatchId(id: string): boolean {
  return CATCH_TYPES.some((x) => x.id === id);
}
