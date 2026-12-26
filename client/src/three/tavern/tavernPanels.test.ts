import { afterEach, expect, it, vi } from 'vitest';
import type { StashSlot } from '@pixel-hotel/shared';
import { applyChange, createNewPlayer, GUIDE_V2_NEW, getFoodType, loadStash, menuRows, setMenu, stashPieces, STASH_SLOTS, tickGuideV2, type FoodId, type Guest } from '@pixel-hotel/shared';
import { createBrewingPanel } from '../../ui/brewingPanel.ts';
import { createCookingPanel } from '../../ui/cookingPanel.ts';
import { createMenuPanel } from '../../ui/menuPanel.ts';
import { createStashPanel } from '../../ui/stashPanel.ts';
import { stageOpen } from '../game/stageStore.ts';
import { audio3d } from '../audio/audio3d.ts';
import { guideEvent } from '../game/guideEvents3d.ts';
import { createTavernPanels, type TavernPanelHooks } from './tavernPanels.ts';

vi.mock('../audio/audio3d.ts', () => ({ audio3d: { kitchenCue: vi.fn() } }));

// Capture the real panel callbacks without mounting the DOM panels.
vi.mock('../../ui/brewingPanel.ts', () => ({ createBrewingPanel: vi.fn(() => ({})) }));
vi.mock('../../ui/cookingPanel.ts', () => ({ createCookingPanel: vi.fn(() => ({})), cookTimeText: (ms: number) => `${ms} ms` }));
vi.mock('../../ui/menuPanel.ts', () => ({ createMenuPanel: vi.fn(() => ({ el: { querySelector: () => null } })) }));
vi.mock('../../ui/houseSlate.ts', () => ({ createHouseSlate: () => ({ el: {}, update: vi.fn() }) }));
vi.mock('../../ui/ordersStrip.ts', () => ({ createOrdersStrip: () => ({}) }));
vi.mock('../../ui/tapsPanel.ts', () => ({ noDrinkText: () => '' }));
vi.mock('../station/stationBag3d.ts', () => ({ createStationBag: () => ({}) }));
vi.mock('../../ui/stationPanel.ts', () => ({ createStationPanel: vi.fn(() => ({})), STATION_WORDS: {} }));
vi.mock('../../ui/stashPanel.ts', () => ({ createStashPanel: vi.fn(() => ({})) }));
vi.mock('../game/guideEvents3d.ts', () => ({ guideEvent: vi.fn() }));
vi.mock('../game/stageStore.ts', () => ({ stageOpen: vi.fn() }));

it('OW-2 completes the cooking step only if Refill all moved plates into the hatch', async () => {
  const refillAll = vi.fn().mockResolvedValueOnce(0).mockResolvedValueOnce(2);
  createTavernPanels({} as HTMLElement, {
    api: { refillAll }, store: { refresh: vi.fn(), skills: {} }, panels: { add: vi.fn() }, toast: vi.fn(),
  } as unknown as TavernPanelHooks);
  const hatch = vi.mocked(createStashPanel).mock.calls[0]![1];
  hatch.refillAll();
  await Promise.resolve();
  expect(refillAll).toHaveBeenCalledWith('stash');
  expect(guideEvent).not.toHaveBeenCalled();
  expect(audio3d.kitchenCue).not.toHaveBeenCalled();

  hatch.refillAll();
  await Promise.resolve();
  expect(guideEvent).toHaveBeenCalledExactlyOnceWith('dish_stocked');
  expect(audio3d.kitchenCue).toHaveBeenCalledExactlyOnceWith('passBell');
  const walked = tickGuideV2(GUIDE_V2_NEW, 'walk').state;
  expect(tickGuideV2(walked, vi.mocked(guideEvent).mock.calls[0]![0]).ticked).toContain('cook');
});

function hatchFixture() {
  const { tavern, items } = createNewPlayer();
  const stash: StashSlot[] = [];
  const update = vi.fn();
  const toast = vi.fn();
  vi.mocked(createStashPanel).mockReturnValueOnce({ el: {} as HTMLElement, update });
  const api = {
    getMenu: vi.fn().mockImplementation(async () => [
      { id: 'grilled_perch', on: false, stock: stash.length },
      { id: 'potato_stew', on: true, stock: 1 },
      { id: 'roasted_turnip', on: false, stock: 0 },
    ]),
    addToStash: vi.fn().mockResolvedValue(1),
    setMenuEntry: vi.fn().mockResolvedValue([{ id: 'grilled_perch', on: true, stock: 2 }]),
  };
  const panel = createTavernPanels({} as HTMLElement, {
    api, toast, items: () => items, panels: { open: 'stash', add: vi.fn(), show: vi.fn() },
    store: { refresh: vi.fn(), view: { ...tavern, stash }, inv: { materials: {} } },
  } as unknown as TavernPanelHooks);
  const hatch = vi.mocked(createStashPanel).mock.calls.at(-1)![1];
  const offMenu = () => update.mock.calls.at(-1)![5];
  return { api, stash, hatch, panel, toast, offMenu };
}

function preparedHatch() {
  let state = applyChange(createNewPlayer(), { reason: 'debug', materials: { potato_stew: 2, carrot_soup: 3 } }, 1)!;
  state = setMenu(state, 'potato_stew', { on: false })!;
  const uid = stashPieces(state.items, state.tavern.roomId)[0]!.uid;
  const update = vi.fn();
  vi.mocked(createStashPanel).mockReturnValueOnce({ el: {} as HTMLElement, update });
  const panels = { open: 'stash', add: vi.fn(), show: vi.fn() };
  const api = {
    loadStash: vi.fn(async (piece: number, slot: number, dish: FoodId, qty: number) => {
      const next = loadStash(state, piece, slot, dish, qty, 2);
      if (!next) return false;
      state = next;
      return true;
    }),
    getMenu: vi.fn(async () => menuRows(state)),
    setMenuEntry: vi.fn(),
  };
  const panel = createTavernPanels({} as HTMLElement, {
    api, panels, toast: vi.fn(), items: () => state.items,
    store: { refresh: vi.fn(), get view() { return state.tavern; }, get inv() { return state.player; } },
  } as unknown as TavernPanelHooks);
  const target = () => update.mock.calls.at(-1)![6] as import('../../ui/stashPanel.ts').HatchTarget | undefined;
  return { uid, panel, panels, api, update, target, state: () => state };
}

it('stocks one selected plate once, leaving the other dish, the extra portion and the menu choice alone', async () => {
  const { uid, panel, target, state, api, update } = preparedHatch();
  panel.openStash('potato_stew');
  const offer = target()!;
  expect(offer.dish).toBe('potato_stew');
  expect(api.loadStash).not.toHaveBeenCalled();
  const done = offer.run!();
  offer.run!();
  await done;
  expect(api.loadStash).toHaveBeenCalledExactlyOnceWith(uid, 0, 'potato_stew', 1);
  expect(state().player.materials).toMatchObject({ potato_stew: 1, carrot_soup: 3 });
  expect(state().tavern.stash).toMatchObject([{ dish: 'potato_stew', plates: 1 }]);
  expect(target()).toBeUndefined();
  expect(api.setMenuEntry).not.toHaveBeenCalled();
  expect(state().tavern.menu.potato_stew?.on).toBe(false);
  expect(update.mock.calls.at(-1)![5]).toEqual(['potato_stew']);
});

it('drops the shortcut when closing or reopening normally, including an old click after the same dish is selected again', () => {
  const { panel, panels, target, api } = preparedHatch();
  panel.openStash('potato_stew');
  const previous = target()!;
  panels.open = 'menu';
  previous.run!();
  panels.open = 'stash';
  panel.openStash();
  expect(target()).toBeUndefined();
  panel.openStash('potato_stew');
  previous.run!();
  expect(api.loadStash).not.toHaveBeenCalled();
});

it('cannot replace a changed slot, load from an empty bag or overfill the hatch', () => {
  const { panel, target, state, uid, api } = preparedHatch();
  panel.openStash('potato_stew');
  const old = target()!;
  state().tavern.stash.push({ pieceUid: uid, slot: 0, dish: 'carrot_soup', plates: 1 });
  old.run!();
  for (let slot = 1; slot < STASH_SLOTS; slot++) {
    state().tavern.stash.push({ pieceUid: uid, slot, dish: 'carrot_soup', plates: 1 });
  }
  panel.openStash('potato_stew');
  expect(target()).toEqual({ dish: 'potato_stew' });
  state().tavern.stash.length = 0;
  panel.openStash('potato_stew');
  const gone = target()!;
  state().player.materials.potato_stew = 0;
  gone.run!();
  expect(target()).toBeUndefined();
  expect(api.loadStash).not.toHaveBeenCalled();
});

it('keeps waiting orders first and avoids a second stock action for the same dish', () => {
  const { panel, target, state, update } = preparedHatch();
  state().tavern.guests.push({ phase: 'order', order: { item: 'carrot_soup' } } as Guest);
  panel.openStash('potato_stew');
  expect(update.mock.calls.at(-1)![4]).toEqual([{ dish: 'carrot_soup', missing: 1 }]);
  expect(target()?.dish).toBe('potato_stew');
  panel.openStash('carrot_soup');
  expect(target()).toBeUndefined();
});

it('an empty slot goes where its need is met: the garden with seeds, the stove without, and nowhere while serving', () => {
  const { tavern, items, rooms } = createNewPlayer();
  const hatch = stashPieces(items, tavern.roomId)[0]!.uid;
  const materials: Record<string, number> = { turnip_seed: 1 };
  const view = { ...tavern, taps: [], stash: [], cooks: [], tray: [] as object[], lastLoaded: { [`stash:${hatch}:0`]: 'roasted_turnip' } };
  const makeTrip = vi.fn(), walk = vi.fn(), toast = vi.fn();
  const panels = { open: 'stash' as string | null, add: vi.fn(), show: vi.fn(), close: vi.fn(() => { panels.open = null; }) };
  const host = createTavernPanels({} as HTMLElement, {
    api: { addToStash: vi.fn().mockResolvedValue(1) }, toast, panels, items: () => items, room: () => rooms.find((r) => r.id === tavern.roomId)!, makeTrip,
    store: { refresh: vi.fn(), view, inv: { materials }, player: { materials } },
  } as unknown as TavernPanelHooks);
  const slot = () => vi.mocked(createStashPanel).mock.calls.at(-1)![1].emptySlot!(hatch, 0)!;
  expect(slot()).toMatchObject({ name: 'Roasted turnip', line: 'Need 1 \u00d7 turnip', label: 'Recipe' });
  host.setGardenWalk(() => true, walk);
  expect(slot().label).toBe('Garden');
  view.tray.push({});
  slot().run();
  expect(toast).toHaveBeenCalledExactlyOnceWith('Finish serving first.');
  expect(walk).not.toHaveBeenCalled();
  view.tray.length = 0;
  slot().run();
  expect(walk).toHaveBeenCalledTimes(1);
  expect(panels.close).toHaveBeenCalledTimes(1);
  materials.turnip = 1;
  slot().run();
  expect(makeTrip).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ item: 'roasted_turnip', state: 'make' }));
});

it('keeps a stocked dish off menu until explicitly enabled once, even across two slots', async () => {
  const { api, stash, hatch, panel, toast, offMenu } = hatchFixture();
  panel.openStash();
  await Promise.resolve();
  expect(offMenu()).toEqual([]);
  stash.push({ pieceUid: 1, slot: 0, dish: 'grilled_perch', plates: 1 },
    { pieceUid: 1, slot: 1, dish: 'grilled_perch', plates: 1 },
    { pieceUid: 1, slot: 2, dish: 'potato_stew', plates: 1 });
  hatch.put('grilled_perch');
  await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('1 x Grilled perch put out for guests. Off menu.'));
  expect(api.setMenuEntry).not.toHaveBeenCalled();
  expect(offMenu()).toEqual(['grilled_perch']);
  hatch.putOnMenu!('grilled_perch');
  hatch.putOnMenu!('grilled_perch');
  await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Grilled perch is on the menu.'));
  expect(api.setMenuEntry).toHaveBeenCalledExactlyOnceWith('grilled_perch', { on: true });
  expect(offMenu()).toEqual([]);
});

it('ignores a delayed menu confirmation after reopening the hatch and changing the menu again', async () => {
  const { api, stash, hatch, panel, toast, offMenu } = hatchFixture();
  stash.push({ pieceUid: 1, slot: 0, dish: 'grilled_perch', plates: 1 });
  panel.openStash();
  await vi.waitFor(() => expect(offMenu()).toEqual(['grilled_perch']));
  let finish!: () => void;
  api.setMenuEntry.mockImplementationOnce(() => new Promise(resolve => {
    finish = () => resolve([{ id: 'grilled_perch', on: true, stock: 1 }]);
  }));
  const pending = hatch.putOnMenu!('grilled_perch');
  panel.openStash();
  finish();
  await pending;
  expect(offMenu()).toEqual(['grilled_perch']);
  expect(toast).not.toHaveBeenCalled();
});

it('hydrates on hatch open, keeps failed changes retryable and ignores a vanished plate', async () => {
  const { api, stash, hatch, panel, toast, offMenu } = hatchFixture();
  stash.push({ pieceUid: 1, slot: 0, dish: 'grilled_perch', plates: 1 });
  panel.openStash();
  await vi.waitFor(() => expect(offMenu()).toEqual(['grilled_perch']));
  api.setMenuEntry.mockResolvedValueOnce(null);
  await hatch.putOnMenu!('grilled_perch');
  expect(toast).toHaveBeenCalledWith('Could not change the menu.');
  expect(offMenu()).toEqual(['grilled_perch']);
  stash.length = 0;
  hatch.putOnMenu!('grilled_perch');
  expect(api.setMenuEntry).toHaveBeenCalledTimes(1);
});

it('marks the active drink and dish after cravings unlock and follows the current week on refresh', () => {
  const store = { skills: {}, view: { craved: ['root_ale', 'potato_stew'] } };
  createTavernPanels({} as HTMLElement, {
    api: {}, store, panels: { add: vi.fn() }, toast: vi.fn(),
  } as unknown as TavernPanelHooks);
  const drink = vi.mocked(createBrewingPanel).mock.calls.at(-1)![1].craved!;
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
  const barrel = vi.mocked(createBrewingPanel).mock.calls.at(-1)![1];
  const stove = vi.mocked(createCookingPanel).mock.calls.at(-1)![1];
  expect(barrel.skills?.()).toEqual(skills);
  barrel.start(1, 'root_ale');
  stove.start(2, getFoodType('roasted_turnip'), 1);
  await Promise.resolve();
  expect(toast).toHaveBeenCalledWith(expect.stringContaining('8 mugs of Root ale: ready in 384000 ms'));
  await vi.waitFor(() => expect(toast).toHaveBeenCalledWith(expect.stringContaining('Cooking 2 \u00d7 Roasted turnip: ready in 12000 ms')));
});

it('shows seeds in hand at the stove and barrel, then falls back when the last seed is planted', () => {
  const bag = { materials: { turnip_seed: 2, beet_seed: 1 } };
  const store = { inv: bag, player: bag };
  createTavernPanels({} as HTMLElement, {
    api: {}, store, panels: { add: vi.fn() }, toast: vi.fn(),
  } as unknown as TavernPanelHooks);
  const stove = vi.mocked(createCookingPanel).mock.calls.at(-1)![1].ingredientHint!;
  const barrel = vi.mocked(createBrewingPanel).mock.calls.at(-1)![1].ingredientHint!;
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
  const { tavern, items } = createNewPlayer();
  const toast = vi.fn();
  const carryBatch = vi.fn();
  const close = vi.fn();
  let id = tavern.roomId;
  const panel = createTavernPanels({} as HTMLElement, {
    api: {}, store: { view: tavern }, toast, carryBatch, panels: { add: vi.fn(), open: 'cooking', close },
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
  const { tavern, items } = createNewPlayer();
  const toast = vi.fn();
  let id = tavern.roomId;
  let placed = items;
  const carryBatch = vi.fn();
  const panel = createTavernPanels({} as HTMLElement, {
    api: {}, store: { view: tavern }, toast, carryBatch, panels: { add: vi.fn() },
    items: () => placed, room: () => ({ id }),
  } as unknown as TavernPanelHooks);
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
  expect(toast).toHaveBeenCalledWith(expect.stringContaining('Return to the tavern to load the taps.'));
  expect(toast).toHaveBeenCalledWith(expect.stringContaining('Return to the tavern to fill the food counter.'));
});

it('hands the split to the next free barrel only on success and forgets it after brewing', async () => {
  const api = {
    startCook: vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true),
    startBrew: vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true),
  };
  createTavernPanels({} as HTMLElement, {
    api, store: { refresh: vi.fn(), skills: {}, player: { seen: {} }, view: { cooks: [], renown: { renown: 0 } } }, panels: { add: vi.fn() }, toast: vi.fn(),
  } as unknown as TavernPanelHooks);
  const barrel = vi.mocked(createBrewingPanel).mock.calls.at(-1)![1];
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
  const mock = vi.mocked(createBrewingPanel).mock;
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
  vi.mocked(createBrewingPanel).mockReturnValueOnce(stationary() as unknown as ReturnType<typeof createBrewingPanel>);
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
