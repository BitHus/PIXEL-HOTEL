// SLOT + BAG (26 Dec), the pure part: what goes where when an item in the bag is tapped, and why not. The rules themselves stay in shared
// (taps.ts, casks.ts); this only plans the calls. `full` = nothing, else one short line that says why the item stays in the bag.
import { getDrinkType, isBaseDrinkId, isDrinkId, type BaseDrinkId, type Cask, type DrinkId, type TapCard } from '@pixel-hotel/shared';

export interface Put { slot: number; qty: number }
export type Fit = { puts: Put[]; why?: undefined } | { puts: []; why: string };
const no = (why: string): Fit => ({ puts: [], why });

/** One drink onto a stand: `picked` (an empty tap the player tapped) first, then the tap that pours it, then a free one. `all` = every tap that takes it. */
export function fitTaps(cards: readonly TapCard[], id: string, have: number, all = false, picked: number | null = null): Fit {
  if (!isDrinkId(id)) return no('Only drinks go on a tap.');
  if (have < 1) return no('None left in your bag.');
  const same = cards.filter((c) => c.drink === id);
  const free = cards.filter((c) => c.drink === null);
  const room = [...free.filter((c) => c.slot === picked), ...same, ...free.filter((c) => c.slot !== picked)].filter((c) => c.mugs < c.cap);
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
  const free = slots.filter((s) => !s.cask).sort((a, b) => Number(b.slot === picked) - Number(a.slot === picked));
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

/** What fits comes first; both halves keep the bag's own order. */
export function fitsFirst<T>(entries: readonly T[], fits: (e: T) => boolean): T[] {
  return [...entries.filter(fits), ...entries.filter((e) => !fits(e))];
}
