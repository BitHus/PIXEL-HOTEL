// THE HOUSE AT A GLANCE (THE TAVERN LOOP, owner 22 Dec; 'De herberglus': see at once what is ripe, what runs out and what is wanted). Pure:
// it sums what TavernView already holds (casks, taps, stash, orders, cravings) into three short lists. No rule changes, nothing is stored.
import type { TavernView } from './api.ts';
import { caskItem, caskTier } from './casks.ts';
import { REFILL_LOW_AT } from './config.ts';
import { orderNeeds } from './hatchNeeds.ts';
import type { Bonuses } from './stats.ts';
import type { MaterialId } from './types.ts';

export interface GlanceItem {
  item: MaterialId;
  /** ripe: mugs in the cask; low: how many are left out (0 = ran dry); wanted: guests waiting for it (0 = this week's craving, none out). */
  count: number;
  /** ripe: true = as good as this rack makes it; false = you may collect now or wait for more. */
  best?: boolean;
}
export interface HouseGlance {
  ripe: GlanceItem[];
  low: GlanceItem[];
  wanted: GlanceItem[];
}

export type GlanceView = Pick<TavernView, 'casks' | 'caskCaps' | 'taps' | 'stash' | 'lastLoaded' | 'guests' | 'tray'> & Partial<Pick<TavernView, 'craved'>>;

/** What is ripe (best first), what runs out (emptiest first) and what is wanted but not out (waiting guests first, then cravings). An item stands in `low` or `wanted`, never both. */
export function houseGlance(view: GlanceView, now: number, skills?: Bonuses): HouseGlance {
  const ripe = new Map<MaterialId, GlanceItem>();
  for (const c of view.casks) {
    const cap = view.caskCaps[c.rackUid] ?? 'vintage';
    const tier = caskTier(c, now, cap, skills);
    if (tier === 'fresh') continue;
    const item = caskItem(c, now, cap, skills);
    const had = ripe.get(item);
    ripe.set(item, { item, count: (had?.count ?? 0) + c.mugs, best: tier === cap || had?.best === true });
  }

  // Per item over all its slots: one nearly empty tap beside a full one of the same drink is not a shortage.
  const out = new Map<MaterialId, number>();
  for (const item of Object.values(view.lastLoaded)) out.set(item, 0);
  for (const t of view.taps) out.set(t.drink, (out.get(t.drink) ?? 0) + t.mugs);
  for (const s of view.stash) out.set(s.dish, (out.get(s.dish) ?? 0) + s.plates);

  const wanted: GlanceItem[] = orderNeeds(view).map((n) => ({ item: n.item, count: n.missing }));
  for (const id of view.craved ?? []) {
    const item = id as MaterialId;
    if (!out.get(item) && !wanted.some((w) => w.item === item)) wanted.push({ item, count: 0 });
  }
  const low = [...out].filter(([item, n]) => n <= REFILL_LOW_AT && !wanted.some((w) => w.item === item)).map(([item, count]) => ({ item, count }));
  return {
    ripe: [...ripe.values()].sort((a, b) => Number(b.best) - Number(a.best) || b.count - a.count),
    low: low.sort((a, b) => a.count - b.count),
    wanted: wanted.sort((a, b) => b.count - a.count),
  };
}
