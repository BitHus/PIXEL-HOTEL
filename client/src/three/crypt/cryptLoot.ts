import { DUNGEON_BLOCK, getMaterialType, isMaterialId, RANKS, type DungeonRun, type Player, type RunBag } from '@pixel-hotel/shared';
import { moneyText } from '../../ui/moneyWord.ts';
import type { groundDrops, Reward } from '../fx/groundDrops3d.ts';

export function cryptEntryPlayer(p: Pick<Player, 'wardrobe' | 'seen' | 'closedFinds'>) {
  return { wardrobe: p.wardrobe, seen: p.seen, closedFinds: p.closedFinds ?? [] };
}

type Loot = Pick<DungeonRun, 'bag' | 'banked'>;

/** Draw the direct part of a chest, boss or rock reward once. The rest already has run.drops. */
export function showPaidLoot(spawn: ReturnType<typeof groundDrops>['spawn'], money: (x: number, z: number, qty: number) => void, events: DungeonRun['events']): void {
  const piles = new Map<string, { x: number; z: number; items: Reward[] }>();
  for (const e of events) {
    if ((e.t !== 'loot' && e.t !== 'gem_pickup') || !e.visualAt) continue;
    const { x, y } = e.visualAt;
    if (e.t === 'gem_pickup') {
      money(x / DUNGEON_BLOCK, y / DUNGEON_BLOCK, e.qty); // money, never the item 'gem' (the rough jewel)
      continue;
    }
    const key = `${x},${y}`;
    let pile = piles.get(key);
    if (!pile) piles.set(key, pile = { x: x / DUNGEON_BLOCK, z: y / DUNGEON_BLOCK, items: [] });
    pile.items.push({ itemId: e.item, qty: e.qty, ...(e.rank ? { rank: e.rank } : {}) });
  }
  for (const { x, z, items } of piles.values()) spawn(items, { x, y: 0, z });
}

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
