import { STASH_CAP, TAP_CAP, type Bonuses, type Inventory, type TavernView } from '@pixel-hotel/shared';
import { expect, it, vi } from 'vitest';
import { quickRefill, tillRefill } from './quickRefill.ts';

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

it('recovers the dry slot at the till without touching another dish or a manually emptied slot', async () => {
  const { store, here, api } = kitchen(3);
  const lowStock: TavernView['lowStock'] = [
    { uid: 7, kind: 'tap', level: 'empty' }, { uid: 8, kind: 'stash', level: 'empty' },
  ];
  const till = { ...store, view: { ...store.view, lowStock } };
  till.inv.materials.root_ale = 2;
  till.view.lastLoaded['tap:7:1'] = tap.item;
  const plate = tillRefill(till, here, api)!;
  expect(plate).toMatchObject({ kind: 'stash', qty: 3, item: dry.item });
  await plate.run();
  expect(api.loadStash).toHaveBeenCalledExactlyOnceWith(8, 2, dry.item, 3);
  delete till.view.lastLoaded['stash:8:2'];
  const mug = tillRefill(till, here, api)!;
  expect(mug).toMatchObject({ kind: 'tap', qty: 2, item: tap.item });
  here.mockReturnValue(false);
  expect(await mug.run()).toBeUndefined();
  expect(api.loadTap).not.toHaveBeenCalled();
  here.mockReturnValue(true);
  till.inv.materials.root_ale = 0;
  expect(tillRefill(till, here, api)).toBeNull();
});
