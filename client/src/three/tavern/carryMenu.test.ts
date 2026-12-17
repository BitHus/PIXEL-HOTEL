import { expect, it, vi } from 'vitest';
import type { MenuRowView } from '@pixel-hotel/shared';
import { carryMenuAction } from './carryMenu.ts';

function setup(id: MenuRowView['id'] = 'roasted_turnip') {
  const row: MenuRowView = { id, on: false, stock: 2, price: 4, baseValue: 4, history: [] };
  const getMenu = vi.fn(async () => [{ ...row }]);
  const setMenuEntry = vi.fn(async (): Promise<MenuRowView[] | null> => [{ ...row, on: true }]);
  const here = vi.fn(() => true);
  const refresh = vi.fn(async () => {});
  const toast = vi.fn();
  const offer = () => carryMenuAction({ getMenu, setMenuEntry }, id, here, refresh, toast);
  return { row, getMenu, setMenuEntry, here, refresh, toast, offer };
}

it.each(['roasted_turnip', 'root_ale'] as const)('leaves %s off until a tap and only enables it once', async id => {
  const h = setup(id);
  const action = await h.offer();
  expect(action?.label).toBe('Put on menu');
  expect(h.setMenuEntry).not.toHaveBeenCalled();
  await Promise.all([action!.run(), action!.run()]);
  expect(h.setMenuEntry).toHaveBeenCalledExactlyOnceWith(id, { on: true });
  expect(h.refresh).toHaveBeenCalledOnce();
  expect(h.toast).toHaveBeenCalledWith(expect.stringContaining('is on the menu.'));
});

it('keeps the normal station action for enabled, empty or unknown stock', async () => {
  const h = setup();
  h.row.on = true;
  expect(await h.offer()).toBeNull();
  h.row.on = false;
  h.row.stock = 0;
  expect(await h.offer()).toBeNull();
  h.getMenu.mockRejectedValueOnce(new Error('offline'));
  expect(await h.offer()).toBeNull();
});

it('rechecks the choice, remaining stock and trip after the player taps', async () => {
  const h = setup();
  const first = await h.offer();
  h.row.on = true;
  await first!.run();
  h.row.on = false;
  const second = await h.offer();
  h.row.stock = 0;
  await second!.run();
  h.row.stock = 1;
  const third = await h.offer();
  const pending = third!.run();
  h.here.mockReturnValue(false);
  await pending;
  expect(h.setMenuEntry).not.toHaveBeenCalled();
  expect(h.refresh).not.toHaveBeenCalled();
});

it('does not announce success when the menu change is refused', async () => {
  const h = setup();
  h.setMenuEntry.mockResolvedValueOnce(null);
  const action = await h.offer();
  await action!.run();
  expect(h.refresh).not.toHaveBeenCalled();
  expect(h.toast).toHaveBeenCalledWith(expect.stringContaining('Could not'));
});
