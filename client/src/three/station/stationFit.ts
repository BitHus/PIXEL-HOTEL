// SLOT + BAG (26 Dec), the pure part: what goes where when an item in the bag is tapped, and why not. The rules themselves stay in shared
// (taps.ts, casks.ts); this only plans the calls. `full` = nothing, else one short line that says why the item stays in the bag.
import { moneyText } from '../../ui/moneyWord.ts';
import { FORGE, getDrinkType, getMaterialType, isBaseDrinkId, isDrinkId, isFoodId, maxSmelts, type BaseDrinkId, type Cask, type DrinkId, type MaterialId, type StashCard, type TapCard } from '@pixel-hotel/shared';

export interface Put { slot: number; qty: number }
export type Fit = { puts: Put[]; why?: undefined } | { puts: []; why: string };
/** The slot the player chose (an empty one tapped, or the one a drag ends on) goes first, when it is one of these. */
const chosen = <T extends { slot: number }>(cards: readonly T[], picked: number | null): T[] => [...cards.filter((c) => c.slot === picked), ...cards.filter((c) => c.slot !== picked)];
const no = (why: string): Fit => ({ puts: [], why });

/** One drink onto a stand: `picked` (the tap the player chose) first, then the tap that pours it, then a free one. `all` = every tap that takes it. */
export function fitTaps(cards: readonly TapCard[], id: string, have: number, all = false, picked: number | null = null): Fit {
  if (!isDrinkId(id)) return no('Only drinks go on a tap.');
  if (have < 1) return no('None left in your bag.');
  const same = cards.filter((c) => c.drink === id);
  const free = cards.filter((c) => c.drink === null);
  const room = chosen([...same, ...free], picked).filter((c) => c.mugs < c.cap);
  if (room.length === 0) return no(same.length > 0 ? 'That tap is full.' : 'Another drink is on the tap. Tap it to take it off.');
  let left = have;
  const puts: Put[] = [];
  for (const c of all ? room : room.slice(0, 1)) {
    const qty = Math.min(left, c.cap - c.mugs);
    if (qty > 0) puts.push({ slot: c.slot, qty });
    left -= qty;
  }
  return { puts };
}

/** One drink into the free casks of a rack: a whole brew per cask. */
export function fitCasks(slots: readonly { slot: number; cask: Cask | null }[], id: string, have: number, all = false, picked: number | null = null): Fit {
  if (!isDrinkId(id)) return no('Only fresh drinks age in a cask.');
  if (!isBaseDrinkId(id)) return no('This one has aged already. Put it on a tap.');
  if (have < 1) return no('None left in your bag.');
  const free = chosen(slots.filter((s) => !s.cask), picked);
  if (free.length === 0) return no(slots.length > 1 ? 'Every cask is full.' : 'This cask is full.');
  let left = have;
  const puts: Put[] = [];
  for (const s of all ? free : free.slice(0, 1)) {
    const qty = Math.min(left, getDrinkType(id as DrinkId & BaseDrinkId).mugs);
    if (qty > 0) puts.push({ slot: s.slot, qty });
    left -= qty;
  }
  return { puts };
}

/** A chosen amount goes into exactly one cask, even on a hold. Check the latest bag and cask capacity. */
export function splitCask(plan: Fit, mugs: number): Fit {
  if (plan.why !== undefined) return plan;
  const first = plan.puts[0];
  if (!first || !Number.isInteger(mugs) || mugs < 1 || mugs > first.qty) return no('Choose fewer mugs for this drink.');
  return { puts: [{ slot: first.slot, qty: mugs }] };
}

/** One dish into a food counter: `picked` first, then the slot that holds the dish, then a free one. `all` = every slot that takes it. */
export function fitStash(cards: readonly StashCard[], id: string, have: number, all = false, picked: number | null = null): Fit {
  if (isDrinkId(id)) return no('Drinks go on a tap, not on the food counter.');
  if (!isFoodId(id)) return no('Only cooked dishes go on the food counter.');
  if (have < 1) return no('None left in your bag.');
  const same = cards.filter((c) => c.dish === id);
  const free = cards.filter((c) => c.dish === null);
  const room = chosen([...same, ...free], picked).filter((c) => c.plates < c.cap);
  if (room.length === 0) return no(same.length > 0 ? 'No more of this dish fits here.' : 'Every slot is taken. Tap a slot to free it.');
  let left = have;
  const puts: Put[] = [];
  for (const c of all ? room : room.slice(0, 1)) {
    const qty = Math.min(left, c.cap - c.plates);
    if (qty > 0) puts.push({ slot: c.slot, qty });
    left -= qty;
  }
  return { puts };
}

/** The ore of one bar into the fire (slot 0); `all` = every bar the ore and the gems pay for. `qty` = ore. */
export function fitForge(materials: Partial<Record<MaterialId, number>>, gems: number, id: string, all = false): Fit {
  if (FORGE.smelting.some((r) => r.bar === id)) return no('This is a bar already. Tap Make gear to use it.');
  const r = FORGE.smelting.find((x) => x.ore === id);
  if (!r) return no('Only ore from the mine goes in the fire.');
  const have = materials[r.ore] ?? 0;
  if (have < FORGE.orePerBar) return no(`${FORGE.orePerBar} ${getMaterialType(r.ore).name.toLowerCase()} make a bar. You have ${have}.`);
  const most = maxSmelts(materials, gems, r.bar);
  if (most < 1) return no(`This bar costs ${moneyText(r.fee)}. You have ${gems}.`);
  return { puts: [{ slot: 0, qty: (all ? most : 1) * FORGE.orePerBar }] };
}

/** What a tap on the bag just did, in one line: "5 × Root ale on tap. 2 stay in your bag." */
export function putLine(name: string, qty: number, left: number, where: string): string {
  return `${qty} \u00d7 ${name} ${where}.${left > 0 ? ` ${left} ${left === 1 ? 'stays' : 'stay'} in your bag.` : ''}`;
}

/** Dragging: the slots that take this item when it is let go on them. */
export function dropSlots(slots: readonly number[], fit: (picked: number) => Fit): number[] {
  return slots.filter((s) => fit(s).puts[0]?.slot === s);
}

/** What fits comes first; both halves keep the bag's own order. */
export function fitsFirst<T>(entries: readonly T[], fits: (e: T) => boolean): T[] {
  return [...entries.filter(fits), ...entries.filter((e) => !fits(e))];
}
