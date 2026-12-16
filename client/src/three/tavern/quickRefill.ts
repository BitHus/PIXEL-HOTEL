import {
  isDrinkId, isFoodId, recalled, stashSlotOf, STASH_CAP, tapCapOf, tapOf,
  type Bonuses, type GameAPI, type Inventory, type TavernClientEvent, type TavernView,
} from '@pixel-hotel/shared';

type Stock = {
  view: Pick<TavernView, 'stash' | 'taps' | 'lastLoaded'>;
  skills: Bonuses;
  inv: Pick<Inventory, 'materials'>;
  refresh(): Promise<void>;
};

/** The event identifies the exact slot. The low-stock tag can refer to a different dish or drink. */
export function quickRefill(
  event: Extract<TavernClientEvent, { t: 'ran_dry' }>, store: Stock,
  here: () => boolean, api: Pick<GameAPI, 'loadStash' | 'loadTap'>,
) {
  const { kind, uid, slot, item } = event;
  const available = () => Math.min(kind === 'tap' ? tapCapOf(store.skills) : STASH_CAP, store.inv.materials[item] ?? 0);
  const qty = available();
  if (!qty || !here()) return null;
  const load = kind === 'tap' && isDrinkId(item) ? () => api.loadTap(uid, slot, item, qty)
    : kind === 'stash' && isFoodId(item) ? () => api.loadStash(uid, slot, item, qty) : null;
  if (!load) return null;
  let used = false;
  return {
    qty,
    async run(): Promise<boolean | undefined> {
      if (used || !here()) return;
      used = true;
      // The event arrives before the tray refresh. Never spend more than the displayed amount.
      await store.refresh();
      if (!here()) return;
      const { stash, taps, lastLoaded } = store.view;
      const occupied = kind === 'tap' ? tapOf(taps, uid, slot) : stashSlotOf(stash, uid, slot);
      if (occupied || recalled(lastLoaded, kind, uid, slot) !== item || available() < qty) return false;
      return load();
    },
  };
}
