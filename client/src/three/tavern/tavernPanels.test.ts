import { expect, it, vi } from 'vitest';
import { GUIDE_V2_NEW, tickGuideV2 } from '@pixel-hotel/shared';
import { createStashPanel } from '../../ui/stashPanel.ts';
import { guideEvent } from '../game/guideEvents3d.ts';
import { createTavernPanels, type TavernPanelHooks } from './tavernPanels.ts';

// Capture the real serving hatch callbacks without mounting the DOM panels.
vi.mock('../../ui/brewingPanel.ts', () => ({ createBrewingPanel: () => ({}) }));
vi.mock('../../ui/cookingPanel.ts', () => ({ createCookingPanel: () => ({}) }));
vi.mock('../../ui/menuPanel.ts', () => ({ createMenuPanel: () => ({}) }));
vi.mock('../../ui/ordersStrip.ts', () => ({ createOrdersStrip: () => ({}) }));
vi.mock('../../ui/tapsPanel.ts', () => ({ createTapsPanel: () => ({}) }));
vi.mock('../../ui/stashPanel.ts', () => ({ createStashPanel: vi.fn(() => ({})) }));
vi.mock('../game/guideEvents3d.ts', () => ({ guideEvent: vi.fn() }));

it('OW-2 completes the cooking step only if Refill all moved plates into the hatch', async () => {
  const refillAll = vi.fn().mockResolvedValueOnce(0).mockResolvedValueOnce(2);
  createTavernPanels({} as HTMLElement, {
    api: { refillAll }, store: { refresh: vi.fn() }, panels: { add: vi.fn() }, toast: vi.fn(),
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
