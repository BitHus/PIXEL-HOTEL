import {
  getMaterialType, isDrinkId, isFoodId, recalled, STASH_SLOTS, TAP_SLOTS, stashSlotOf, STASH_CAP, tapCapOf, tapOf,
  type Bonuses, type GameAPI, type Inventory, type MaterialId, type TavernClientEvent, type TavernView,
} from '@pixel-hotel/shared';

type Stock = {
  view: Pick<TavernView, 'stash' | 'taps' | 'lastLoaded'>;
  skills: Bonuses;
  inv: Pick<Inventory, 'materials'>;
  refresh(): Promise<void>;
};

/** The event identifies the exact slot. The low-stock tag can refer to a different dish or drink. */
export function quickRefill(
  event: Pick<Extract<TavernClientEvent, { t: 'ran_dry' }>, 'kind' | 'uid' | 'slot' | 'item'>, store: Stock,
  here: () => boolean, api: Pick<GameAPI, 'loadStash' | 'loadTap'>, most = Infinity,
) {
  const { kind, uid, slot, item } = event;
  const available = () => Math.min(kind === 'tap' ? tapCapOf(store.skills) : STASH_CAP, store.inv.materials[item] ?? 0);
  const qty = Math.min(available(), most);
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

/** One slot that ran dry, and what this round puts back in it. */
export interface RefillRow { kind: 'tap' | 'stash'; uid: number; slot: number; item: MaterialId; qty: number }

/** ONE ROUND AT THE TILL (28 Dec, plan 625 point 7): every slot that ran dry and that the bag can fill, food first, the bag shared out in order.
 * A slot the keeper emptied by hand is not remembered, so it stays empty. */
export function dryRows(store: Omit<Stock, 'refresh'> & { view: Pick<TavernView, 'lowStock'> }): RefillRow[] {
  const { lowStock, taps, stash, lastLoaded } = store.view;
  const left = { ...store.inv.materials };
  const rows: RefillRow[] = [];
  for (const kind of ['stash', 'tap'] as const) {
    for (const mark of lowStock) {
      if (mark.kind !== kind || mark.level !== 'empty') continue;
      const uid = mark.uid;
      const [size, cap] = kind === 'tap' ? [TAP_SLOTS, tapCapOf(store.skills)] : [STASH_SLOTS, STASH_CAP];
      for (let slot = 0; slot < size; slot++) {
        const item = recalled(lastLoaded, kind, uid, slot);
        if (!item || (kind === 'tap' ? tapOf(taps, uid, slot) : stashSlotOf(stash, uid, slot))) continue;
        const qty = Math.min(cap, left[item] ?? 0);
        if (qty < 1) continue;
        left[item] = (left[item] ?? 0) - qty;
        rows.push({ kind, uid, slot, item, qty });
      }
    }
  }
  return rows;
}

/** 'Refill: 6 x Potato stew, 12 x Root ale'; the same thing in two slots is named once. */
export function refillWords(rows: readonly RefillRow[]): string {
  const sum = new Map<MaterialId, number>();
  for (const r of rows) sum.set(r.item, (sum.get(r.item) ?? 0) + r.qty);
  return [...sum].map(([item, n]) => `${n} x ${getMaterialType(item).name}`).join(', ');
}

/** The offer at the till, or null. `run` answers the rows that went in (undefined = it never started); a slot that changed meanwhile is left alone. */
export function tillRefill(store: Stock & { view: Pick<TavernView, 'lowStock'> },
  here: () => boolean, api: Pick<GameAPI, 'loadStash' | 'loadTap'>) {
  const rows = dryRows(store);
  if (!rows.length || !here()) return null;
  let used = false;
  return {
    rows,
    async run(): Promise<RefillRow[] | undefined> {
      if (used || !here()) return;
      used = true;
      const done: RefillRow[] = [];
      for (const row of rows) {
        const offer = quickRefill(row, store, here, api, row.qty);
        if (offer && (await offer.run())) done.push({ ...row, qty: offer.qty });
        if (!here()) break;
      }
      return done;
    },
  };
}
