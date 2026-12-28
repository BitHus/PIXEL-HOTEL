import { STASH_CAP, TAP_CAP, type Bonuses, type Inventory, type MaterialId, type TavernView } from '@pixel-hotel/shared';
import { expect, it, vi } from 'vitest';
import { quickRefill, refillWords, tillRefill } from './quickRefill.ts';

const dry = { t: 'ran_dry', kind: 'stash', uid: 8, slot: 2, n: 3, item: 'grilled_perch' } as const;

function kitchen(count: number) {
  const view: Pick<TavernView, 'stash' | 'taps' | 'lastLoaded'> = {
    taps: [],
    stash: [{ pieceUid: 8, slot: 0, dish: 'roasted_turnip', plates: 1 }],
    lastLoaded: { 'stash:8:0': 'roasted_turnip', 'stash:8:2': dry.item },
  };
  const inv: Pick<Inventory, 'materials'> = { materials: { grilled_perch: count, roasted_turnip: 9 } };
  const store = { inv, view, skills: {} as Bonuses, refresh: vi.fn(async () => {}) };
  const api = { loadStash: vi.fn(async () => true), loadTap: vi.fn(async () => true) };
  const here = vi.fn(() => true);
  return { store, api, here, offer: quickRefill(dry, store, here, api) };
}

const tap = { t: 'ran_dry', kind: 'tap', uid: 7, slot: 1, n: 2, item: 'root_ale' } as const;

it('respects the upgraded tap cap and refills only the named stand and slot once', async () => {
  const { store, api, here } = kitchen(3);
  expect(quickRefill(tap, store, here, api)).toBeNull();
  store.skills.tapCapPlus = 4;
  store.inv.materials.root_ale = TAP_CAP + 8;
  store.view.lastLoaded['tap:7:1'] = tap.item;
  store.view.taps.push({ standUid: 7, slot: 0, drink: tap.item, mugs: 2 }, { standUid: 9, slot: 1, drink: tap.item, mugs: 1 });
  const refill = quickRefill(tap, store, here, api)!;
  expect(refill.qty).toBe(TAP_CAP + 4);
  await Promise.all([refill.run(), refill.run()]);
  expect(api.loadTap).toHaveBeenCalledExactlyOnceWith(7, 1, tap.item, TAP_CAP + 4);
  expect(api.loadStash).not.toHaveBeenCalled();
});

it.each(['loaded', 'other stand', 'other slot', 'other station'])('rejects a stale tap or mismatched memory (%s)', async change => {
  const { store, api, here } = kitchen(0);
  store.inv.materials.root_ale = 2;
  store.view.lastLoaded = { 'tap:7:1': tap.item };
  const refill = quickRefill(tap, store, here, api)!;
  store.refresh.mockImplementationOnce(async () => {
    if (change === 'loaded') store.view.taps.push({ standUid: 7, slot: 1, drink: tap.item, mugs: 1 });
    if (change === 'other stand') store.view.lastLoaded = { 'tap:9:1': tap.item };
    if (change === 'other slot') store.view.lastLoaded = { 'tap:7:0': tap.item };
    if (change === 'other station') store.view.lastLoaded = { 'stash:7:1': tap.item };
  });
  expect(await refill.run()).toBe(false);
  expect(api.loadTap).not.toHaveBeenCalled();
});

it('refills the announced slot just once even when both taps land before the stock refresh', async () => {
  const { offer, store, api } = kitchen(STASH_CAP + 2);
  expect(offer?.qty).toBe(STASH_CAP);
  expect(api.loadStash).not.toHaveBeenCalled();
  await Promise.all([offer!.run(), offer!.run()]);
  expect(store.refresh).toHaveBeenCalledOnce();
  expect(api.loadStash).toHaveBeenCalledExactlyOnceWith(8, 2, dry.item, STASH_CAP);
});

it('keeps the offered amount if more food arrives, or leaves the normal hatch action when none is available', async () => {
  expect(kitchen(0).offer).toBeNull();
  const { offer, store, api } = kitchen(2);
  store.inv.materials.grilled_perch = 5;
  await offer!.run();
  expect(api.loadStash).toHaveBeenCalledExactlyOnceWith(8, 2, dry.item, 2);
});

it.each(['loaded', 'forgotten', 'changed', 'spent', 'left'])('does not refill after the slot, bag or room changed (%s)', async change => {
  const { offer, store, api, here } = kitchen(3);
  store.refresh.mockImplementationOnce(async () => {
    if (change === 'loaded') store.view.stash.push({ pieceUid: 8, slot: 2, dish: dry.item, plates: 1 });
    if (change === 'forgotten') delete store.view.lastLoaded['stash:8:2'];
    if (change === 'changed') store.view.lastLoaded['stash:8:2'] = 'roasted_turnip';
    if (change === 'spent') store.inv.materials.grilled_perch = 1;
    if (change === 'left') here.mockReturnValue(false);
  });
  expect(await offer!.run()).toBe(change === 'left' ? undefined : false);
  expect(api.loadStash).not.toHaveBeenCalled();
});

function till(materials: Partial<Inventory['materials']>) {
  const k = kitchen(0);
  const lowStock: TavernView['lowStock'] = [{ uid: 7, kind: 'tap', level: 'empty' }, { uid: 8, kind: 'stash', level: 'empty' }];
  const store = { ...k.store, view: { ...k.store.view, lowStock } };
  store.inv.materials = { ...materials };
  store.view.lastLoaded = { 'stash:8:0': 'roasted_turnip', 'stash:8:2': dry.item, 'tap:7:0': tap.item, 'tap:7:1': tap.item };
  // The bag really empties, so a slot can never get what an earlier one took.
  const take = (item: MaterialId, qty: number) => { store.inv.materials[item] = (store.inv.materials[item] ?? 0) - qty; return true; };
  k.api.loadStash.mockImplementation((async (_u: number, _s: number, item: MaterialId, qty: number) => take(item, qty)) as never);
  k.api.loadTap.mockImplementation((async (_u: number, _s: number, item: MaterialId, qty: number) => take(item, qty)) as never);
  return { ...k, store };
}

it('refills every slot that ran dry in one round, food first, and shares the bag out', async () => {
  const { store, api, here } = till({ grilled_perch: 3, root_ale: TAP_CAP + 2, roasted_turnip: 9 });
  const offer = tillRefill(store, here, api)!;
  expect(offer.rows.map((r) => [r.kind, r.slot, r.qty])).toEqual([['stash', 2, 3], ['tap', 0, TAP_CAP], ['tap', 1, 2]]);
  expect(refillWords(offer.rows)).toBe(`3 x Grilled perch, ${TAP_CAP + 2} x Root ale`);
  const [done] = await Promise.all([offer.run(), offer.run()]);
  expect(done).toEqual(offer.rows);
  expect(api.loadStash).toHaveBeenCalledExactlyOnceWith(8, 2, dry.item, 3);
  expect(api.loadTap.mock.calls).toEqual([[7, 0, tap.item, TAP_CAP], [7, 1, tap.item, 2]]);
  expect(store.inv.materials).toMatchObject({ grilled_perch: 0, root_ale: 0, roasted_turnip: 9 });
});

it('leaves a slot emptied by hand alone, keeps what worked when another slot changed, and stops when you leave', async () => {
  const { store, api, here } = till({ grilled_perch: 3, root_ale: 5 });
  delete store.view.lastLoaded['tap:7:0'];
  const offer = tillRefill(store, here, api)!;
  expect(offer.rows.map((r) => r.slot)).toEqual([2, 1]);
  store.refresh.mockImplementationOnce(async () => {}).mockImplementationOnce(async () => { delete store.view.lastLoaded['tap:7:1']; });
  expect(await offer.run()).toEqual([offer.rows[0]]);
  store.view.lastLoaded['tap:7:1'] = tap.item;
  const late = tillRefill(store, here, api)!;
  here.mockReturnValue(false);
  expect(await late.run()).toBeUndefined();
  expect(tillRefill(store, here, api)).toBeNull();
  here.mockReturnValue(true);
  store.inv.materials.root_ale = 0;
  expect(tillRefill(store, here, api)).toBeNull();
  expect(api.loadTap).not.toHaveBeenCalled();
});
