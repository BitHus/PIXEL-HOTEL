import { getMaterialType, isMaterialId, RANKS, type DungeonRun, type RunBag } from '@pixel-hotel/shared';
import { moneyText } from '../../ui/moneyWord.ts';

type Loot = Pick<DungeonRun, 'bag' | 'banked'>;

export function roomClearText(clean?: boolean): string {
  return clean ? 'Untouched! +Shield' : 'Room clear';
}

/** Banking also secures earlier finds. Only the loot between the kill and banking came from the boss. */
export function bossBankedText(name: string, events: DungeonRun['events']): string {
  let boss = false;
  let best = '';
  let rank = -1;
  let value = 0;
  for (const e of events) {
    if (e.t === 'boss_banked') break;
    if (e.t === 'kill') boss = e.kind === 'bone_king';
    if (!boss || e.t !== 'loot' || !isMaterialId(e.item)) continue;
    const material = getMaterialType(e.item);
    const rarity = RANKS.indexOf(e.rank ?? material.rank);
    if (rarity > rank || (rarity === rank && material.baseValue > value)) {
      rank = rarity;
      value = material.baseValue;
      best = `${e.qty > 1 ? e.qty + ' × ' : ''}${material.name}. `;
    }
  }
  return `${name} falls! ${best}Your bag is safe.`;
}

function hasLoot(bag: RunBag): boolean {
  return bag.slots.length > 0 || bag.gold + bag.gems > 0;
}

/** Only carried loot is at risk. Secured boss loot needs no second collection. */
export function stairHint(run: Pick<DungeonRun, 'bag' | 'floor' | 'maxFloors'>, visible: boolean): string {
  if (!visible) return '';
  const last = run.floor >= run.maxFloors;
  if (!hasLoot(run.bag)) return last ? 'Exit' : '';
  return last ? 'Exit · keep bag' : 'Leave or go deeper';
}

/** Boss banking removes the contents from the carried bag. Both still count toward this trip's goal. */
export function cryptTripBag({ bag, banked }: Loot): RunBag {
  if (!hasLoot(banked)) return bag;
  if (!hasLoot(bag)) return banked;
  return { slots: [...banked.slots, ...bag.slots], gold: banked.gold + bag.gold, gems: banked.gems + bag.gems };
}

/** Keep the normal bag display until the first secured loot, including on resuming a saved run. */
export function cryptLootLines({ bag, banked }: Loot): string[] | undefined {
  if (!hasLoot(banked)) return undefined;
  const count = (b: RunBag) => b.slots.length + (b.slots.length === 1 ? ' slot' : ' slots') + ' · ' + moneyText(b.gold + b.gems);
  return ['Secured · ' + count(banked), 'At risk · ' + count(bag)];
}
