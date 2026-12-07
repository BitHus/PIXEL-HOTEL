// The tavern's appeal (brief section 9): it sets how fast guests come (tavern.ts guestIntervalMs).
// Pure.

import { SHOP_APPEAL_MAX } from './config.ts';
import { appealPlusOf, appealTypeCapOf } from './skillRules.ts';
import type { Bonuses } from './stats.ts';
import { getFurnitureType } from './furniture.ts';
import { dominantFloorStyle, type Room } from './room.ts';
import { bestTheme, themeAppealBonus } from './roomThemes.ts';
import { showcaseAppeal } from './showcase.ts';
import { styleAppeal } from './styles.ts';
import { blockAppeal } from './toyBlocks.ts';
import type { FurnitureItem } from './types.ts';

/**
 * K1 slice 2 (owner 30 Nov, PLAN-TAVERN-DEEP question 5): COPIES COUNT HALF. In uid order the first `fullCopies` pieces of one type count their
 * appeal in full, every further copy half of the one before (full, half, quarter, ...). Returns the unrounded sum; callers round the total down.
 */
export function halvedAppeal(items: readonly Pick<FurnitureItem, 'uid' | 'typeId'>[], fullCopies: number): number {
  const counted = new Map<string, number>();
  let sum = 0;
  for (const i of [...items].sort((a, b) => a.uid - b.uid)) {
    const n = counted.get(i.typeId) ?? 0;
    counted.set(i.typeId, n + 1);
    sum += getFurnitureType(i.typeId).appeal * 0.5 ** Math.max(0, n - fullCopies + 1);
  }
  return sum;
}

/**
 * tavernAppeal = min(100, floor(the appeal of the placed items, decor too, extra copies of one type counting half of the one before) + the
 * appeal of the floor and wall styles). C3: toy blocks with `appeal` (lantern, song, spring, bell) count like decor (toyBlocks.ts blockAppeal).
 * WG8b: `garden` = the garden view of a made pond by the tavern door on your land (realm/pondCharm.ts gardenAppeal, at most POND_CHARM_MAX).
 */
export function tavernAppeal(room: Room, items: readonly FurnitureItem[], attached: readonly number[] = [], b?: Bonuses, garden = 0): number {
  // CEL-2: the pieces of the attached kitchen and cellar count for the tavern like its own.
  const mine = items.filter((i) => i.roomId === room.id || (i.roomId !== null && attached.includes(i.roomId)));
  const sum = Math.floor(halvedAppeal(mine, appealTypeCapOf(b)) + blockAppeal(room, appealTypeCapOf(b))) + styleAppeal('floor', dominantFloorStyle(room)) + styleAppeal('wall', room.wallStyle) + appealPlusOf(b) + themeAppealBonus(bestTheme(mine, room.id)) + showcaseAppeal(mine); // DH1: a themed room adds up to THEME_APPEAL_MAX; C5: filled showcase pieces
  return Math.min(SHOP_APPEAL_MAX, sum + Math.max(0, garden));
}
