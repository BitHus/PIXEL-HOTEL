import { expect, it, vi } from 'vitest';
import { createNewPlayer, dailyCryptView, type GameAPI } from '@pixel-hotel/shared';
import { askCryptRun } from './dailyCryptCard.ts';

const buttons = vi.hoisted(() => new Map<string, () => void>());
vi.mock('../../ui/dom.ts', () => ({
  el: () => ({
    dataset: { run: '' }, append() {}, setAttribute() {}, querySelector: () => null,
    addEventListener(_event: string, click: () => void) { buttons.set(this.dataset.run, click); },
  }),
  textButton: () => ({ setAttribute() {}, classList: { add() {} } }),
}));
vi.mock('../../ui/itemIcon.ts', () => ({ materialIconUrl: () => '', clothingIconUrl: () => '' }));
vi.mock('../../ui/lunchPicker.ts', () => ({ createLunchPicker: () => ({ el: {}, chosen: () => [] }) }));
vi.mock('../../ui/confirmBuy.ts', () => ({
  confirmBuy: (_ui: unknown, opts: { pick(go: () => void): void }) => new Promise(resolve => {
    opts.pick(() => resolve(true));
    buttons.get('daily')!();
  }),
}));

it('738 still starts the advertised daily crypt on the same day', async () => {
  const { player } = createNewPlayer(undefined, 0);
  const getDailyCrypt = async () => dailyCryptView(player, Date.UTC(2026, 11, 30));
  const dungeonStart = vi.fn();
  const api = { getPlayer: async () => player, getDailyCrypt, dungeonStart } as unknown as GameAPI;
  await askCryptRun(api, {} as HTMLElement, vi.fn());
  expect(dungeonStart).toHaveBeenCalledWith([], { daily: true });
});

it('738 stops before leaving the land or paying for a different daily crypt after midnight', async () => {
  const { player } = createNewPlayer(undefined, 0);
  const midnight = Date.UTC(2026, 11, 31);
  const getDailyCrypt = vi.fn().mockResolvedValueOnce(dailyCryptView(player, midnight - 1)).mockResolvedValue(dailyCryptView(player, midnight));
  const dungeonStart = vi.fn();
  const leave = vi.fn();
  const say = vi.fn();
  const api = { getPlayer: async () => player, getDailyCrypt, dungeonStart } as unknown as GameAPI;
  await askCryptRun(api, {} as HTMLElement, say, leave);
  expect(dungeonStart).not.toHaveBeenCalled();
  expect(leave).not.toHaveBeenCalled();
  expect(say).toHaveBeenCalled();
});
