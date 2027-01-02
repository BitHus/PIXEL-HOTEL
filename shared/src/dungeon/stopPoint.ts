// THE STOP POINT (23 Dec; vault 'Diep - mijn en crypt' point 5): what the cards at the mine's ladder and the crypt's stairs say, always the
// same three lines in the same order: what you CARRY, what a FALL would cost, what is NEW one floor down. One card, no extra popup.
// Everything is read from the run and the rules that really run (the caches, the ward, the ore cart, the great stone's depths), so a line can
// never promise something else than what happens. Pure: no rng, no clock.

import { BOSS_FLOOR, CAVE_GUARDIAN_EVERY, DUNGEON_ROUNDS, MINE_DEATH_ORE_LOSS } from '../config.ts';
import { fallPreview } from './fallPreview.ts';
import { floorMoodOf } from './floorMood.ts';
import type { Loot } from './loot.ts';
import { deepBandAt } from './mineBands.ts';
import { MINE_BLOCKS } from './mineBlocks.ts';
import { mineDepthLook } from './mineDepths.ts';
import { isHollowDepth } from './mineHollow.ts';
import { bagThings, cartBanksHere, isCartDepth } from './oreCart.ts';
import type { DungeonRun, RunBag } from './run.ts';
import { addToBag, bagLoot } from './runBag.ts';
import { stairsHealShare } from './shrine.ts';

/** Carried out of the mine: half of each kind of ore is lost (rounded down), everything else comes home. */
export function carriedOutSplit(loot: readonly Loot[]): { kept: Loot[]; lost: Loot[] } {
  const totals = new Map<string, number>();
  for (const l of loot) totals.set(l.item, (totals.get(l.item) ?? 0) + l.qty);
  const kept: Loot[] = [];
  const lost: Loot[] = [];
  for (const [item, qty] of totals) {
    const gone = item.endsWith('_ore') ? Math.floor(qty * MINE_DEATH_ORE_LOSS) : 0;
    if (qty - gone > 0) kept.push({ item, qty: qty - gone });
    if (gone > 0) lost.push({ item, qty: gone });
  }
  return { kept, lost };
}

export interface StopPoint {
  carry: string;
  /** What a fall would cost. calm = nothing is lost. Null = nothing deeper to risk it on. */
  risk: { text: string; calm: boolean } | null;
  /** What waits one floor down; null on the last floor, or while the stairs are sealed. */
  deeper: { floor: number; text: string } | null;
  /** The hp the way down gives back. */
  heal: number;
}

const count = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
const both = (things: number, gems: number): string => [things > 0 ? count(things, 'item') : '', gems > 0 ? count(gems, 'gem') : ''].filter(Boolean).join(' and ');
const money = (b: RunBag): number => b.gold + b.gems;

function withMeals(text: string, meals: number): string {
  return meals ? [text, count(meals, 'meal')].filter(Boolean).join(' and ') : text;
}

function carryText(r: DungeonRun): string {
  const now = withMeals(both(bagThings(r.bag), money(r.bag)), r.place === 'mine' ? 0 : r.player.food.length);
  const safe = both(bagThings(r.banked), money(r.banked));
  if (!safe) return now || 'Nothing yet';
  return now ? `${now}. Already safe: ${safe}` : `Nothing at risk. Already safe: ${safe}`;
}

function riskText(r: DungeonRun): { text: string; calm: boolean } {
  const meals = r.place === 'mine' ? 0 : r.player.food.length;
  if (bagThings(r.bag) + money(r.bag) + meals === 0) return { text: 'Nothing to lose yet', calm: true };
  if (r.place === 'mine') {
    if (cartBanksHere(r)) return { text: 'Nothing: the ore cart takes your bag up first', calm: true };
    const ore = carriedOutSplit(bagLoot(r.bag)).lost.reduce((a, l) => a + l.qty, 0);
    return ore > 0 ? { text: `You lose ${ore} ore, the rest comes home`, calm: false } : { text: 'You keep all of it', calm: true };
  }
  const p = fallPreview({ ...r, drops: [] }); // only what you carry, so the two lines add up
  const lose = withMeals(both(p.lostItems, p.lostCoins), meals);
  const keep = both(p.keptItems, p.keptCoins);
  if (!lose) return { text: 'You keep all of it', calm: true };
  return { text: keep ? `You lose ${lose}, keep ${keep}` : `You lose ${lose}`, calm: false };
}

/** One true line about a depth of the mine: its biggest news first, then whether its ore cart takes the bag up safe when you climb on from there. */
export function mineNews(r: Pick<DungeonRun, 'maxFloors' | 'seam' | 'player' | 'dig'>, depth: number): string {
  const cart = r.dig?.cave === true && isCartDepth(depth, r.maxFloors);
  const news = depthNews(r, depth);
  if (!cart) return news ?? `${mineDepthLook(depth).name}: more ore, rarer insects`;
  return news ? `${news}. A cart takes your bag up` : `${mineDepthLook(depth).name}: an ore cart to send your bag up`;
}

/** What a depth has of its own; null = nothing special. */
function depthNews(r: Pick<DungeonRun, 'seam' | 'player'>, depth: number): string | null {
  const name = mineDepthLook(depth).name;
  if (isHollowDepth(depth)) return `${name}: an old miners' chest`;
  if (depth % CAVE_GUARDIAN_EVERY === 0) return `${name}: a great stone on the ladder`;
  if (r.seam?.depth === depth) return `${name}: today's rich seam`;
  const band = deepBandAt(depth);
  if (band && band.from === depth) return `${name}: stone can hold ${band.block}`;
  // The nugget pocket starts with the gold vein: 'gold' says both, so the line stays short enough for the cart.
  const fresh = MINE_BLOCKS.filter((b) => b.id !== 'gold_vein' && b.minDepth === depth && b.drop && depth > 1 && (!b.hard || r.player.minesMithril)).map((b) => b.name.toLowerCase().replace(/ vein$/, ''));
  if (fresh.length > 0) return `${name}: first ${fresh.join(' and ')}`;
  return null;
}

/** One true line about a floor of the crypt. `boss` = the name of who sits on the boss floor this trip (his look is the client's). */
export function cryptNews(r: Pick<DungeonRun, 'seed' | 'round' | 'runeFloor' | 'moodRules' | 'varied'>, floor: number, boss = 'The Bone King'): string {
  if (DUNGEON_ROUNDS[r.round].boss && floor === BOSS_FLOOR) return `${boss}. Step out of the red, then strike`;
  const mood = floorMoodOf(r.seed, floor, r.varied === true);
  if (r.runeFloor === floor) return `${mood.name}: rune keys, and a gift at the gate`;
  return `${mood.name}. ${r.moodRules ? mood.rule.note : mood.line}`;
}

/** Preview the floor sweep without releasing a pack if the player chooses to stay.
 * Overflow comes down too, as ground loot at the player's feet. */
function previewSweep(r: DungeonRun): DungeonRun {
  const loot = [...(r.drops ?? [])];
  let gems = r.bag.gems + r.pickups.reduce((sum, g) => sum + g.qty, 0);
  for (const { held } of r.packs ?? []) {
    if (!held) continue;
    loot.push(...held.drops);
    for (const g of held.pickups) gems += g.qty;
  }
  const { bag } = addToBag(r.bag, loot, Infinity);
  return { ...r, bag: { ...bag, gems } };
}

/** The three lines for the card at the exit now. `sealed` = the stairs down are still shut (rune keys missing). */
export function stopPoint(r: DungeonRun, sealed = false, boss?: string): StopPoint & { bag: RunBag } {
  const more = r.floor < r.maxFloors && !sealed;
  const next = r.floor + 1;
  if (more || r.place === 'crypt') r = previewSweep(r);
  const p = r.player;
  return {
    bag: r.bag,
    heal: more ? Math.min(p.maxHp - p.hp, Math.round(p.maxHp * stairsHealShare(r))) : 0,
    carry: carryText(r),
    risk: more ? riskText(r) : null,
    deeper: more ? { floor: next, text: (r.place === 'mine' ? mineNews(r, next) : cryptNews(r, next, boss)).replace(/\.$/, '') } : null,
  };
}
