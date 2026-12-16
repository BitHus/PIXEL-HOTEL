import { expect, it, vi } from 'vitest';
import { GUIDE_V2_NEW, getFoodType, tickGuideV2 } from '@pixel-hotel/shared';
import { createBrewingPanel } from '../../ui/brewingPanel.ts';
import { createCookingPanel } from '../../ui/cookingPanel.ts';
import { createStashPanel } from '../../ui/stashPanel.ts';
import { stageOpen } from '../game/stageStore.ts';
import { guideEvent } from '../game/guideEvents3d.ts';
import { createTavernPanels, type TavernPanelHooks } from './tavernPanels.ts';

// Capture the real panel callbacks without mounting the DOM panels.
vi.mock('../../ui/brewingPanel.ts', () => ({ createBrewingPanel: vi.fn(() => ({})) }));
vi.mock('../../ui/cookingPanel.ts', () => ({ createCookingPanel: vi.fn(() => ({})), cookTimeText: (ms: number) => `${ms} ms` }));
vi.mock('../../ui/menuPanel.ts', () => ({ createMenuPanel: () => ({}) }));
vi.mock('../../ui/ordersStrip.ts', () => ({ createOrdersStrip: () => ({}) }));
vi.mock('../../ui/tapsPanel.ts', () => ({ createTapsPanel: () => ({}) }));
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

  hatch.refillAll();
  await Promise.resolve();
  expect(guideEvent).toHaveBeenCalledExactlyOnceWith('dish_stocked');
  const walked = tickGuideV2(GUIDE_V2_NEW, 'walk').state;
  expect(tickGuideV2(walked, vi.mocked(guideEvent).mock.calls[0]![0]).ticked).toContain('cook');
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
    store: { refresh: vi.fn(), skills }, panels: { add: vi.fn() }, toast,
  } as unknown as TavernPanelHooks);
  const barrel = vi.mocked(createBrewingPanel).mock.calls.at(-1)![1];
  const stove = vi.mocked(createCookingPanel).mock.calls.at(-1)![1];
  expect(barrel.skills?.()).toEqual(skills);
  barrel.start(1, 'root_ale');
  stove.start(2, getFoodType('roasted_turnip'), 1);
  await Promise.resolve();
  expect(toast).toHaveBeenCalledWith(expect.stringContaining('8 mugs of Root ale: ready in 384000 ms'));
  expect(toast).toHaveBeenCalledWith(expect.stringContaining('ready in 12000 ms'));
});

it('shows seeds in hand at the stove and barrel, then falls back when the last seed is planted', () => {
  const bag = { materials: { turnip_seed: 2, beet_seed: 1 } };
  const store = { inv: bag, player: bag };
  createTavernPanels({} as HTMLElement, {
    api: {}, store, panels: { add: vi.fn() }, toast: vi.fn(),
  } as unknown as TavernPanelHooks);
  const stove = vi.mocked(createCookingPanel).mock.calls.at(-1)![1].ingredientHint!;
  const barrel = vi.mocked(createBrewingPanel).mock.calls.at(-1)![1].ingredientHint!;
  const turnip = { id: 'turnip', have: 1, need: 2 } as const;
  const beet = { id: 'beet', have: 0, need: 1 } as const;
  expect(stove([turnip, beet])).toBe('Turnip seeds in bag: 2. Plant on dirt or grass.');
  expect(barrel([{ ...turnip, have: 2 }, beet])).toBe('Beet seeds in bag: 1. Plant on dirt or grass.');
  expect(stove([{ ...turnip, have: 2 }])).toBeNull();
  store.inv = store.player = { materials: { turnip_seed: 0, beet_seed: 0 } };
  expect(stove([turnip])).toContain('The Seed Barrow');
  expect(barrel([beet])).toBe('Splice seeds for beet.');
});
