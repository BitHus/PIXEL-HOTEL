import { afterEach, expect, it, vi } from 'vitest';
import { applyChange, createNewPlayer, GUIDE_V2_NEW, getFoodType, loadStash, menuRows, setMenu, stashPieces, STASH_SLOTS, tickGuideV2, unloadStash, type FoodId, type Guest, type MenuRowView } from '@pixel-hotel/shared';
import { createBrewRow } from '../station/brewRow3d.ts';
import { createCookingPanel } from '../../ui/cookingPanel.ts';
import { createMenuPanel } from '../../ui/menuPanel.ts';
import { createStationBag, type StationBagHooks } from '../station/stationBag3d.ts';
import { stageOpen } from '../game/stageStore.ts';
import { audio3d } from '../audio/audio3d.ts';
import { guideEvent } from '../game/guideEvents3d.ts';
import { createTavernPanels, type TavernPanelHooks } from './tavernPanels.ts';

vi.mock('../audio/audio3d.ts', () => ({ audio3d: { kitchenCue: vi.fn() } }));

// Capture the real panel callbacks without mounting the DOM panels.
vi.mock('../station/brewRow3d.ts', () => ({ createBrewRow: vi.fn(() => ({})) }));
vi.mock('../../ui/cookingPanel.ts', () => ({ createCookingPanel: vi.fn(() => ({})), cookTimeText: (ms: number) => `${ms} ms` }));
vi.mock('../../ui/menuPanel.ts', () => ({ createMenuPanel: vi.fn(() => ({ el: { querySelector: () => null } })) }));
vi.mock('../../ui/houseSlate.ts', () => ({ createHouseSlate: () => ({ el: {}, update: vi.fn() }) }));
vi.mock('../../ui/ordersStrip.ts', () => ({ createOrdersStrip: () => ({ sync: vi.fn() }) }));
vi.mock('../../ui/tapsPanel.ts', () => ({ noDrinkText: () => '' }));
vi.mock('../station/stationBag3d.ts', () => ({ createStationBag: vi.fn(() => ({ open: vi.fn(), update: vi.fn(), frame: vi.fn() })) }));
vi.mock('../../ui/stationPanel.ts', () => ({ createStationPanel: vi.fn(() => ({})), STATION_WORDS: {} }));
vi.mock('../game/guideEvents3d.ts', () => ({ guideEvent: vi.fn() }));
vi.mock('../game/stageStore.ts', () => ({ stageOpen: vi.fn() }));

/** The hooks (and the drawn bag) of the last food counter made. */
const counterHooks = (): StationBagHooks => vi.mocked(createStationBag).mock.calls.filter(([, h]) => h.id === 'stash').at(-1)![1];

it('OW-2 completes the cooking step only if Refill all moved plates into the hatch', async () => {
  const state = applyChange(createNewPlayer(), { reason: 'debug', materials: { potato_stew: 2 } }, 1)!;
  const stash = [{ pieceUid: stashPieces(state.items, state.tavern.roomId)[0]!.uid, slot: 0, dish: 'potato_stew', plates: 1 }];
  const refillAll = vi.fn().mockResolvedValueOnce(0).mockResolvedValueOnce(2);
  createTavernPanels({} as HTMLElement, {
    api: { refillAll }, store: { refresh: vi.fn(), skills: {}, inv: { materials: state.player.materials }, view: { ...state.tavern, stash } }, panels: { add: vi.fn() }, toast: vi.fn(), items: () => state.items,
  } as unknown as TavernPanelHooks);
  const refill = counterHooks().extra!()!;
  expect(refill.label).toBe('Refill all');
  refill.run();
  await Promise.resolve();
  expect(refillAll).toHaveBeenCalledWith('stash');
  expect(guideEvent).not.toHaveBeenCalled();
  expect(audio3d.kitchenCue).not.toHaveBeenCalled();

  refill.run();
  await Promise.resolve();
  expect(guideEvent).toHaveBeenCalledExactlyOnceWith('dish_stocked');
  expect(audio3d.kitchenCue).toHaveBeenCalledExactlyOnceWith('passBell');
  const walked = tickGuideV2(GUIDE_V2_NEW, 'walk').state;
  expect(tickGuideV2(walked, vi.mocked(guideEvent).mock.calls[0]![0]).ticked).toContain('cook');
});

/** A real tavern state behind the food counter: potato stew x2 (off the menu) and carrot soup x3 in the bag. */
function counterFixture() {
  let state = applyChange(createNewPlayer(), { reason: 'debug', materials: { potato_stew: 2, carrot_soup: 3, root_ale: 4 } }, 1)!;
  state = setMenu(state, 'potato_stew', { on: false })!;
  const uid = stashPieces(state.items, state.tavern.roomId)[0]!.uid;
  const panels = { open: null as string | null, add: vi.fn(), show: vi.fn((n: string) => { panels.open = n; }) };
  const toast = vi.fn();
  const api = {
    loadStash: vi.fn(async (piece: number, slot: number, dish: FoodId, qty: number) => {
      const next = loadStash(state, piece, slot, dish, qty, 2);
      if (next) state = next;
      return next !== null;
    }),
    unloadStash: vi.fn(async (piece: number, slot: number) => {
      const next = unloadStash(state, piece, slot, 'all', 3);
      if (next) state = next;
      return next !== null;
    }),
    getMenu: vi.fn(async () => menuRows(state)),
    setMenuEntry: vi.fn(async (id: FoodId, change: { on?: boolean }): Promise<MenuRowView[] | null> => {
      state = setMenu(state, id, change) ?? state;
      return menuRows(state) as MenuRowView[];
    }),
  };
  const goToCounter = vi.fn(), atCounter = vi.fn();
  const panel = createTavernPanels({} as HTMLElement, {
    api, panels, toast, goToCounter, atCounter, items: () => state.items,
    store: { refresh: vi.fn(), get view() { return state.tavern; }, get inv() { return state.player; }, get player() { return state.player; } },
  } as unknown as TavernPanelHooks);
  return { uid, panel, panels, api, toast, goToCounter, atCounter, bag: counterHooks(), state: () => state };
}
const settle = () => new Promise((done) => setTimeout(done, 0));

it('SLOT + BAG: a tap on a dish puts it on the counter under the finger, by your own hands, and the guide step ends', async () => {
  const f = counterFixture();
  vi.mocked(guideEvent).mockClear();
  f.panel.openStash(undefined, f.uid);
  expect(f.panels.open).toBe('stash');
  expect(f.goToCounter).toHaveBeenCalledExactlyOnceWith(f.uid);
  expect(f.bag.slots()).toHaveLength(STASH_SLOTS);
  const put = f.bag.fit('carrot_soup', 3, false, null).puts;
  expect(put).toEqual([{ slot: 0, qty: 3 }]);
  expect(await f.bag.put('carrot_soup', 0, 3)).toBe(true);
  expect(f.atCounter).toHaveBeenCalledExactlyOnceWith(f.uid);
  expect(guideEvent).toHaveBeenCalledExactlyOnceWith('dish_stocked');
  expect(f.state().player.materials.carrot_soup ?? 0).toBe(0);
  await f.bag.take(0);
  expect(f.state().player.materials.carrot_soup).toBe(3);
});

it('names what a waiting guest wants before anything else, and leads with it', () => {
  const f = counterFixture();
  f.state().tavern.guests.push({ phase: 'order', order: { item: 'carrot_soup' } } as Guest);
  f.panel.openStash();
  expect(f.bag.first!()?.line).toMatch(/carrot soup/);
  const bag = vi.mocked(createStationBag).mock.results.at(-1)!.value as { open: ReturnType<typeof vi.fn> };
  expect(bag.open).toHaveBeenLastCalledWith(null, 'carrot_soup');
  f.panel.openStash('potato_stew');
  expect(bag.open).toHaveBeenLastCalledWith(null, 'potato_stew');
});

it('a dish off the menu stays off until the button is pressed; a failed change can be tried again', async () => {
  const f = counterFixture();
  f.panel.openStash();
  await settle();
  expect(f.bag.first!()).toBeNull();
  await f.bag.put('potato_stew', 0, 2);
  await settle();
  expect(f.api.setMenuEntry).not.toHaveBeenCalled();
  const offer = f.bag.first!()!;
  expect(offer).toMatchObject({ line: 'Potato stew is off your menu.', label: 'Put on menu' });
  f.api.setMenuEntry.mockResolvedValueOnce(null);
  offer.run!();
  offer.run!();
  await settle();
  expect(f.api.setMenuEntry).toHaveBeenCalledExactlyOnceWith('potato_stew', { on: true });
  expect(f.toast).toHaveBeenCalledWith('Could not change the menu.');
  f.bag.first!()!.run!();
  await settle();
  expect(f.state().tavern.menu.potato_stew?.on).toBe(true);
  expect(f.bag.first!()).toBeNull();
});

it('a delayed menu answer after reopening the counter changes nothing by itself', async () => {
  const f = counterFixture();
  f.panel.openStash();
  await f.bag.put('potato_stew', 0, 2);
  await settle();
  let finish!: () => void;
  f.api.setMenuEntry.mockImplementationOnce(() => new Promise((done) => { finish = () => done([]); }));
  f.bag.first!()!.run!();
  f.panel.openStash();
  finish();
  await settle();
  expect(f.bag.first!()?.label).toBe('Put on menu');
  expect(f.toast).not.toHaveBeenCalled();
});

it('an empty slot goes where its need is met: the garden with seeds, the stove without, and nowhere while serving', () => {
  const { tavern, items, rooms } = createNewPlayer();
  const hatch = stashPieces(items, tavern.roomId)[0]!.uid;
  const materials: Record<string, number> = { turnip_seed: 1 };
  const view = { ...tavern, taps: [], stash: [], cooks: [], tray: [] as object[], lastLoaded: { [`stash:${hatch}:0`]: 'roasted_turnip' } };
  const makeTrip = vi.fn(), walk = vi.fn(), toast = vi.fn();
  const panels = { open: 'stash' as string | null, add: vi.fn(), show: vi.fn(), close: vi.fn(() => { panels.open = null; }) };
  const host = createTavernPanels({} as HTMLElement, {
    api: { getMenu: vi.fn().mockResolvedValue([]) }, toast, panels, items: () => items, room: () => rooms.find((r) => r.id === tavern.roomId)!, makeTrip,
    store: { refresh: vi.fn(), view, inv: { materials }, player: { materials } },
  } as unknown as TavernPanelHooks);
  const slot = () => counterHooks().need!()!;
  host.openStash(undefined, hatch);
  expect(slot()).toMatchObject({ line: 'Next: Roasted turnip. Need 1 \u00d7 turnip.', label: 'Recipe' });
  host.setGardenWalk(() => true, walk);
  expect(slot().label).toBe('Garden');
  view.tray.push({});
  slot().run!();
  expect(toast).toHaveBeenCalledExactlyOnceWith('Finish serving first.');
  expect(walk).not.toHaveBeenCalled();
  view.tray.length = 0;
  slot().run!();
  expect(walk).toHaveBeenCalledTimes(1);
  expect(panels.close).toHaveBeenCalledTimes(1);
  materials.turnip = 1;
  slot().run!();
  expect(makeTrip).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ item: 'roasted_turnip', state: 'make' }));
});

it('marks the active drink and dish after cravings unlock and follows the current week on refresh', () => {
  const store = { skills: {}, view: { craved: ['root_ale', 'potato_stew'] } };
  createTavernPanels({} as HTMLElement, {
    api: {}, store, panels: { add: vi.fn() }, toast: vi.fn(),
  } as unknown as TavernPanelHooks);
  const drink = vi.mocked(createBrewRow).mock.calls.at(-1)![1].craved!;
  const dish = vi.mocked(createCookingPanel).mock.calls.at(-1)![1].craved!;
  vi.mocked(stageOpen).mockReturnValue(false);
  expect(drink('root_ale')).toBe(false);
  expect(dish('potato_stew')).toBe(false);
  expect(stageOpen).toHaveBeenCalledWith('cravings');
  vi.mocked(stageOpen).mockReturnValue(true);
  expect(drink('root_ale')).toBe(true);
  expect(dish('potato_stew')).toBe(true);
  expect(drink('carrot_cider')).toBe(false);
  expect(dish('roasted_turnip')).toBe(false);
  store.view = { craved: ['carrot_cider', 'roasted_turnip'] };
  expect(drink('root_ale')).toBe(false);
  expect(dish('potato_stew')).toBe(false);
  expect(drink('carrot_cider')).toBe(true);
  expect(dish('roasted_turnip')).toBe(true);
  store.view = { craved: [] };
  expect(drink('carrot_cider')).toBe(false);
  expect(dish('roasted_turnip')).toBe(false);
});

it('uses the same skill bonuses for the barrel preview and the brewing and cooking messages', async () => {
  const toast = vi.fn();
  const skills = { brewMsPct: -20, brewYieldPlus: 1, cookMsPct: -40 };
  createTavernPanels({} as HTMLElement, {
    api: { startBrew: async () => true, startCook: async () => true },
    store: { refresh: vi.fn(), skills, player: { seen: {} }, view: { renown: { renown: 0 }, cooks: [{ stoveUid: 2, food: 'roasted_turnip', qty: 1, bonus: 1, readyAt: 12000 }] } }, panels: { add: vi.fn() }, toast,
  } as unknown as TavernPanelHooks);
  const barrel = vi.mocked(createBrewRow).mock.calls.at(-1)![1];
  const stove = vi.mocked(createCookingPanel).mock.calls.at(-1)![1];
  expect(barrel.skills?.()).toEqual(skills);
  barrel.start(1, 'root_ale');
  stove.start(2, getFoodType('roasted_turnip'), 1);
  await Promise.resolve();
  expect(toast).toHaveBeenCalledWith(expect.stringContaining('8 mugs of Root ale: ready in 384000 ms'));
  await vi.waitFor(() => expect(toast).toHaveBeenCalledWith(expect.stringContaining('Cooking 2 \u00d7 Roasted turnip: ready in 12000 ms')));
});

it.each([
  { accepted: true, openStove: 2, closes: true },
  { accepted: false, openStove: 2, closes: false },
  { accepted: true, openStove: 3, closes: false },
  { accepted: true, openStove: null, closes: false },
])('Cook accepted=$accepted with stove $openStove open closes the panel=$closes and reports once', async ({ accepted, openStove, closes }) => {
  const toast = vi.fn();
  const panels = { open: openStove ? 'cooking' : null, add: vi.fn(), close: vi.fn(() => { panels.open = null; }) };
  const refresh = vi.fn();
  createTavernPanels({} as HTMLElement, {
    api: { startCook: async () => accepted }, panels, toast,
    store: { refresh, skills: {}, player: { seen: {} }, view: { renown: { renown: 0 }, cooks: [{ stoveUid: 2, food: 'roasted_turnip', qty: 1, readyAt: 12000 }] } },
  } as unknown as TavernPanelHooks);
  const stove = vi.mocked(createCookingPanel).mock.calls.at(-1)![1];
  Object.assign(vi.mocked(createCookingPanel).mock.results.at(-1)!.value, { stoveUid: openStove });
  stove.start(2, getFoodType('roasted_turnip'), 1);
  await vi.waitFor(() => expect(refresh).toHaveBeenCalledOnce());
  expect(panels.close).toHaveBeenCalledTimes(closes ? 1 : 0);
  expect(toast).toHaveBeenCalledOnce();
  expect(toast).toHaveBeenCalledWith(accepted ? expect.stringContaining('Roasted turnip: ready in') : 'The stove is busy.');
});

it('shows seeds in hand at the stove and barrel, then falls back when the last seed is planted', () => {
  const bag = { materials: { turnip_seed: 2, beet_seed: 1 } };
  const store = { inv: bag, player: bag };
  createTavernPanels({} as HTMLElement, {
    api: {}, store, panels: { add: vi.fn() }, toast: vi.fn(),
  } as unknown as TavernPanelHooks);
  const stove = vi.mocked(createCookingPanel).mock.calls.at(-1)![1].ingredientHint!;
  const barrel = vi.mocked(createBrewRow).mock.calls.at(-1)![1].ingredientHint!;
  vi.mocked(stageOpen).mockReturnValue(true);
  expect(stove('turnip')).toBe('Turnip seeds in bag: 2. Plant on your land, out the garden door.');
  expect(barrel('beet')).toBe('Beet seeds in bag: 1. Plant on your land, out the garden door.');
  vi.mocked(stageOpen).mockReturnValue(false);
  expect(stove('turnip')).toContain('Serve guests to open your land.');
  store.inv = store.player = { materials: { turnip_seed: 0, beet_seed: 0 } };
  expect(stove('turnip')).toContain('The Seed Barrow');
  expect(barrel('beet')).toBe('Splice seeds on your land.');
});

it('offers a garden walk only for missing turnips with seeds and a reachable garden door', () => {
  const materials = { turnip: 0, turnip_seed: 1 };
  const panels = { add: vi.fn(), open: 'cooking', close: vi.fn() };
  const tp = createTavernPanels({} as HTMLElement, {
    api: {}, store: { player: { materials } }, panels, toast: vi.fn(),
  } as unknown as TavernPanelHooks);
  const action = vi.mocked(createCookingPanel).mock.calls.at(-1)![1].gardenWalk!;
  expect(action()).toBeNull();
  let atDoorRoom = true;
  const walk = vi.fn();
  tp.setGardenWalk(() => atDoorRoom, walk);
  const press = action()!;
  atDoorRoom = false;
  expect(action()).toBeNull();
  press();
  atDoorRoom = true;
  materials.turnip_seed = 0;
  expect(action()).toBeNull();
  press();
  materials.turnip_seed = 1;
  materials.turnip = 1;
  expect(action()).toBeNull();
  press();
  materials.turnip = 0;
  panels.open = 'menu';
  press();
  expect(panels.close).not.toHaveBeenCalled();
  expect(walk).not.toHaveBeenCalled();
  panels.open = 'cooking';
  press();
  expect(panels.close).toHaveBeenCalledOnce();
  expect(walk).toHaveBeenCalledOnce();
});

it('offers a single trip with just the collected batch and ignores stale room actions', () => {
  const { tavern, items, player } = createNewPlayer();
  const toast = vi.fn();
  const carryBatch = vi.fn();
  const close = vi.fn();
  let id = tavern.roomId;
  const panel = createTavernPanels({} as HTMLElement, {
    api: {}, store: { view: { ...tavern, renown: { renown: 0 } }, player }, toast, carryBatch, panels: { add: vi.fn(), open: 'cooking', close },
    items: () => items, room: () => ({ id }),
  } as unknown as TavernPanelHooks);
  const taps = vi.spyOn(panel, 'openTaps').mockImplementation(() => {});
  const hatch = vi.spyOn(panel, 'openStash').mockImplementation(() => {});
  panel.collected({ drink: 'root_ale', mugs: 5 });
  panel.collected({ food: 'roasted_turnip', qty: 1 });
  expect(taps).not.toHaveBeenCalled();
  expect(hatch).not.toHaveBeenCalled();
  const drinks = toast.mock.calls[0]![1];
  const dishes = toast.mock.calls[1]![1];
  expect(drinks.label).toBe('Carry to tap');
  expect(dishes.label).toBe('Carry to counter');
  expect(carryBatch).not.toHaveBeenCalled();
  drinks.run();
  drinks.run();
  dishes.run();
  dishes.run();
  expect(close).toHaveBeenCalledOnce();
  panel.collected({ food: 'grilled_perch', qty: 3 });
  id++;
  toast.mock.calls[2]![1].run();
  expect(taps).not.toHaveBeenCalled();
  expect(hatch).not.toHaveBeenCalled();
  expect(carryBatch).toHaveBeenCalledTimes(2);
  expect(carryBatch).toHaveBeenNthCalledWith(1, 'root_ale', 5);
  expect(carryBatch).toHaveBeenCalledWith('roasted_turnip', 1);
});

it('distinguishes cellar collection from missing stations and ignores shortcuts after removal', () => {
  const { tavern, items, player } = createNewPlayer();
  const toast = vi.fn();
  let id = tavern.roomId;
  let placed = items;
  const carryBatch = vi.fn();
  const panel = createTavernPanels({} as HTMLElement, {
    api: {}, store: { view: { ...tavern, renown: { renown: 0 } }, player }, toast, carryBatch, panels: { add: vi.fn() },
    items: () => placed, room: () => ({ id }),
  } as unknown as TavernPanelHooks);
  placed = [];
  panel.openTaps();
  panel.openStash();
  expect(toast).toHaveBeenCalledWith('Place a tap stand on the bar. Hoop & Stave sells them in Castle Square.');
  expect(toast).toHaveBeenCalledWith('Place a food counter on the bar. Buy one at Hoop & Stave in Castle Square.');
  placed = items;
  toast.mockClear();
  const taps = vi.spyOn(panel, 'openTaps').mockImplementation(() => {});
  const hatch = vi.spyOn(panel, 'openStash').mockImplementation(() => {});
  const collect = () => {
    panel.collected({ drink: 'root_ale', mugs: 5 });
    panel.collected({ food: 'grilled_perch', qty: 1 });
  };
  collect();
  placed = items.filter(i => i.typeId !== 'tap_stand' && i.typeId !== 'serving_hatch');
  toast.mock.calls[0]![1].run();
  toast.mock.calls[1]![1].run();
  expect(carryBatch).not.toHaveBeenCalled();
  expect(taps).not.toHaveBeenCalled();
  expect(hatch).not.toHaveBeenCalled();
  toast.mockClear();
  collect();
  expect(toast).toHaveBeenCalledWith(expect.stringContaining('Place a tap stand on the bar.'));
  expect(toast).toHaveBeenCalledWith(expect.stringContaining('Place a food counter in your tavern.'));
  id++;
  toast.mockClear();
  collect();
  expect(toast).toHaveBeenCalledWith('5 × Root ale in your bag.');
  expect(toast).toHaveBeenCalledWith('1 × Grilled perch in your bag.');
});

it('the chopping game comes first: its taps go with the dish, a skip sends none, going away cooks nothing', async () => {
  const api = { startCook: vi.fn().mockResolvedValue(true) };
  const toast = vi.fn();
  const chopFirst = vi.fn();
  createTavernPanels({} as HTMLElement, {
    api, store: { refresh: vi.fn(), skills: {}, player: { seen: {} }, view: { cooks: [], renown: { renown: 0 } } }, panels: { add: vi.fn() }, toast, chopFirst,
  } as unknown as TavernPanelHooks);
  const stove = vi.mocked(createCookingPanel).mock.calls.at(-1)![1];
  const soup = getFoodType('carrot_soup');
  const cook = async (): Promise<void> => { stove.start(2, soup, 2); await new Promise((r) => setTimeout(r)); };
  chopFirst.mockReturnValue(Promise.resolve(null));
  await cook();
  expect(api.startCook).not.toHaveBeenCalled();
  expect(toast).toHaveBeenCalledWith(expect.stringContaining('still in your bag'));
  chopFirst.mockReturnValue(Promise.resolve([350, 350, 350, 350]));
  await cook();
  expect(api.startCook).toHaveBeenLastCalledWith(2, soup.id, 2, [350, 350, 350, 350]);
  for (const nothing of [Promise.resolve([]), null]) {
    chopFirst.mockReturnValue(nothing);
    await cook();
    expect(api.startCook).toHaveBeenLastCalledWith(2, soup.id, 2);
  }
});

it('hands the split to the next free barrel only on success and forgets it after brewing', async () => {
  const api = {
    startCook: vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true),
    startBrew: vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true),
  };
  createTavernPanels({} as HTMLElement, {
    api, store: { refresh: vi.fn(), skills: {}, player: { seen: {} }, view: { cooks: [], renown: { renown: 0 } } }, panels: { add: vi.fn() }, toast: vi.fn(),
  } as unknown as TavernPanelHooks);
  const barrel = vi.mocked(createBrewRow).mock.calls.at(-1)![1];
  const stove = vi.mocked(createCookingPanel).mock.calls.at(-1)![1];
  const soup = getFoodType('carrot_soup');
  const cook = () => stove.start(2, soup, 2, 'carrot_cider');
  cook();
  await Promise.resolve();
  expect(barrel.harvestDrink?.()).toBeUndefined();
  cook();
  await Promise.resolve();
  expect(api.startCook).toHaveBeenLastCalledWith(2, soup.id, 2);
  expect(barrel.harvestDrink?.()).toBe('carrot_cider');
  expect(api.startBrew).not.toHaveBeenCalled();
  barrel.start(3, 'carrot_cider');
  await Promise.resolve();
  expect(barrel.harvestDrink?.()).toBe('carrot_cider');
  barrel.start(3, 'carrot_cider');
  await Promise.resolve();
  expect(api.startBrew).toHaveBeenLastCalledWith(3, 'carrot_cider');
  expect(barrel.harvestDrink?.()).toBeUndefined();
  cook();
  await Promise.resolve();
  stove.start(2, soup, 1);
  await Promise.resolve();
  expect(barrel.harvestDrink?.()).toBeUndefined();
});

it('shows seasonal follow-ups only after the open barrel confirms the event', async () => {
  let late!: (v: { open: boolean }) => void;
  const delayed = new Promise<{ open: boolean }>(resolve => { late = resolve; });
  const getMidwinter = vi.fn().mockResolvedValueOnce({ open: true }).mockReturnValueOnce(delayed)
    .mockResolvedValueOnce({ open: false }).mockRejectedValueOnce(new Error('offline'));
  const panels = { add: vi.fn(), open: 'brewing', show: vi.fn() };
  const host = createTavernPanels({} as HTMLElement, {
    api: { getMidwinter }, store: { inv: { materials: {} }, view: { brews: [] } }, panels, toast: vi.fn(),
  } as unknown as TavernPanelHooks);
  const mock = vi.mocked(createBrewRow).mock;
  const barrel = mock.calls.at(-1)![1];
  const stove = vi.mocked(createCookingPanel).mock.calls.at(-1)![1];
  Object.assign(mock.results.at(-1)!.value, { barrelUid: 5, open: vi.fn(), refresh: vi.fn(), setBrews: vi.fn() });
  host.openBrewing(5);
  await Promise.resolve();
  expect(barrel.eventDrinks?.()).toBe(true);
  expect(stove.eventDrinks?.()).toBe(false);
  host.openBrewing(5);
  expect(barrel.eventDrinks?.()).toBe(false);
  host.openBrewing(5);
  await Promise.resolve();
  late({ open: true });
  await Promise.resolve();
  expect(barrel.eventDrinks?.()).toBe(false);
  host.openBrewing(5);
  await Promise.resolve();
  expect(barrel.eventDrinks?.()).toBe(false);
});

afterEach(() => { vi.unstubAllGlobals(); });

function regularTrip() {
  const state = createNewPlayer();
  const buttons: HTMLButtonElement[] = [];
  vi.stubGlobal('document', { createElement: () => {
    const b = Object.assign(new EventTarget(), {
      disabled: false, style: {}, remove() { buttons.splice(buttons.indexOf(b as unknown as HTMLButtonElement), 1); },
      click() { b.dispatchEvent(new Event('click')); },
    });
    return b;
  } });
  const panels = { open: '', add: vi.fn(), show: vi.fn((name: string) => { panels.open = name; }) };
  const stationary = () => ({
    el: { querySelector: (s: string) => s === '.panel-strip' ? { append: (b: HTMLButtonElement) => buttons.push(b) } : null },
    refresh: vi.fn(), setBonus: vi.fn(), setCooks: vi.fn(), setBrews: vi.fn(), open: vi.fn(), focusRecipe: vi.fn(),
  });
  vi.mocked(createCookingPanel).mockReturnValueOnce(stationary() as unknown as ReturnType<typeof createCookingPanel>);
  vi.mocked(createBrewRow).mockReturnValueOnce(stationary() as unknown as ReturnType<typeof createBrewRow>);
  const heading = { focus: vi.fn() };
  const body = { prepend: vi.fn(), scrollTop: 10, getBoundingClientRect: () => ({ top: 50 }) };
  const fold = { open: false, querySelector: () => heading, getBoundingClientRect: () => ({ top: 400 }) };
  const more = { open: false };
  const menu = {
    setTab: vi.fn(), update: vi.fn(),
    el: { querySelector: (s: string) => s === '.regulars-fold' ? fold : s === '.menu-more' ? more : s === '.panel-body' ? body : null },
  };
  vi.mocked(createMenuPanel).mockReturnValueOnce(menu as unknown as ReturnType<typeof createMenuPanel>);
  const api = { getMenu: vi.fn().mockResolvedValue([]), getMidwinter: vi.fn().mockResolvedValue({ open: false }),
    startBrew: vi.fn(), startCook: vi.fn(), setMenuEntry: vi.fn() };
  const toast = vi.fn();
  const host = createTavernPanels({} as HTMLElement, {
    api, panels, toast, items: () => state.items, room: () => state.rooms.find(r => r.id === state.tavern.roomId),
    store: { view: { ...state.tavern, caskCaps: {}, lastLoaded: {} }, inv: state.player, player: state.player },
  } as unknown as TavernPanelHooks);
  return { host, buttons, panels, menu, api, body, fold, more, heading, toast };
}

it.each(['cooking', 'brewing'])('returns to Regulars only after an explicit choice from %s', async station => {
  const t = regularTrip();
  if (station === 'cooking') t.host.openCooking(3, 'potato_stew', undefined, 'regulars');
  else t.host.openBrewing(4, 'root_ale', 'regulars');
  expect(t.buttons).toHaveLength(1);
  expect(t.panels.open).toBe(station);
  expect(t.api.getMenu).not.toHaveBeenCalled();
  t.buttons[0]!.click();
  t.buttons[0]!.click();
  await Promise.resolve();
  expect(t.api.getMenu).toHaveBeenCalledTimes(1);
  expect(t.panels.open).toBe('menu');
  expect(t.menu.setTab).toHaveBeenCalledWith('menu');
  expect(t.more.open && t.fold.open).toBe(true);
  expect(t.body.scrollTop).toBe(344);
  expect(t.heading.focus).toHaveBeenCalledWith({ preventScroll: true });
  expect(t.api.startBrew).not.toHaveBeenCalled();
  expect(t.api.startCook).not.toHaveBeenCalled();
  expect(t.api.setMenuEntry).not.toHaveBeenCalled();
});

it('leaves normal, hatch and harvest visits alone, including a delayed return after reopening', async () => {
  const t = regularTrip();
  t.host.openCooking(3, 'potato_stew', undefined, 'regulars');
  t.buttons[0]!.click();
  t.panels.open = '';
  t.host.openCooking(3, 'potato_stew');
  await Promise.resolve();
  expect(t.panels.open).toBe('cooking');
  expect(t.buttons).toHaveLength(0);
  t.host.openBrewing(4, 'root_ale');
  t.host.openCooking(3, undefined, 'turnip');
  expect(t.buttons).toHaveLength(0);
  expect(t.menu.setTab).not.toHaveBeenCalled();
});

it('allows retry and respects closing the barrel while the request is pending', async () => {
  const t = regularTrip();
  t.host.openBrewing(4, 'root_ale', 'regulars');
  t.api.getMenu.mockRejectedValueOnce(new Error('offline'));
  t.buttons[0]!.click();
  await Promise.resolve();
  expect(t.buttons[0]!.disabled).toBe(false);
  expect(t.toast).toHaveBeenCalledOnce();
  t.buttons[0]!.click();
  t.panels.open = '';
  await Promise.resolve();
  expect(t.panels.open).toBe('');
  expect(t.menu.setTab).not.toHaveBeenCalled();
});

it('AGAIN: a collected batch offers the same brew once more only when no tap can take it', () => {
  const state = createNewPlayer();
  const toast = vi.fn();
  const roomFor = vi.fn(() => true), run = vi.fn(), carryBatch = vi.fn();
  const host = createTavernPanels({} as HTMLElement, {
    api: {}, panels: { open: null, add: vi.fn() }, toast, items: () => state.items, room: () => state.rooms.find(r => r.id === state.tavern.roomId),
    roomFor, again: () => ({ label: 'Brew again', run }), carryBatch,
    store: { view: { ...state.tavern, caskCaps: {}, lastLoaded: {}, renown: { renown: 0 } }, inv: state.player, player: state.player },
  } as unknown as TavernPanelHooks);
  host.collected({ drink: 'root_ale', mugs: 7 });
  expect(toast.mock.calls.at(-1)![1].label).toBe('Carry to tap');
  expect(toast.mock.calls.at(-1)![0]).toBe('7 × Root ale in your bag. The next brew takes 60000 ms.'); // the first ales: firstBrew.ts
  roomFor.mockReturnValue(false);
  host.collected({ drink: 'root_ale', mugs: 7 });
  // An empty tap that waits for another drink is not full.
  expect(toast.mock.calls.at(-1)![0]).toBe('7 × Root ale in your bag. No matching or free tap.');
  toast.mock.calls.at(-1)![1].run();
  expect(run).toHaveBeenCalledOnce();
  expect(carryBatch).not.toHaveBeenCalled();
});

it('keeps recipe buttons through a guest tick but refreshes when ingredients change', () => {
  const state = createNewPlayer();
  const view = { ...state.tavern, renown: { renown: 0 }, guests: [{ phase: 'order', id: -1, order: { item: 'root_ale' }, patienceMs: 50000 }] };
  const host = createTavernPanels({} as HTMLElement, {
    api: {}, panels: { open: 'cooking', add: vi.fn() }, toast: vi.fn(), items: () => state.items,
    store: { view, inv: state.player, player: state.player },
  } as unknown as TavernPanelHooks);
  const refresh = vi.fn(), setCooks = vi.fn();
  Object.assign(vi.mocked(createCookingPanel).mock.results.at(-1)!.value, { refresh, setCooks });
  host.sync(null);
  view.guests[0]!.patienceMs -= 100;
  host.sync(null);
  expect(refresh).toHaveBeenCalledOnce();
  expect(setCooks).toHaveBeenCalledOnce();
  state.player.materials.turnip = (state.player.materials.turnip ?? 0) + 1;
  host.sync(null);
  expect(refresh).toHaveBeenCalledTimes(2);
});

it('AGAIN: with the same dish on two stoves the batch you took decides how many come next', () => {
  const state = createNewPlayer();
  const view = { ...state.tavern, caskCaps: {}, lastLoaded: {}, cooks: [
    { stoveUid: 90, food: 'potato_stew', qty: 2, readyAt: 1 }, { stoveUid: 91, food: 'potato_stew', qty: 5, readyAt: 2 },
  ] };
  const host = createTavernPanels({} as HTMLElement, {
    api: {}, panels: { open: null, add: vi.fn() }, toast: vi.fn(), items: () => state.items, room: () => state.rooms.find(r => r.id === state.tavern.roomId),
    store: { view, inv: state.player, player: state.player },
  } as unknown as TavernPanelHooks);
  host.sync(null);
  view.cooks = view.cooks.slice(1);
  host.sync(null);
  host.collected({ food: 'potato_stew', qty: 3 }, 90);
  expect(host.lastBatch('potato_stew')?.qty).toBe(2);
  host.sync(null); // the other stove still cooks five
  expect(host.lastBatch('potato_stew')?.qty).toBe(2);
});
