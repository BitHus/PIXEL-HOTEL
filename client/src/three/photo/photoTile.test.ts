import { expect, it, vi } from 'vitest';
import { addPhotoMode, PHOTO_LOAD_FAILED, type PhotoTileHooks } from './photoTile.ts';

it('the code comes at the first tap, once; without a line it says so and the next tap asks again', async () => {
  let tap = (): void => {};
  const toast = vi.fn();
  const open = vi.fn();
  const code = vi.fn().mockRejectedValueOnce(new Error('no line')).mockResolvedValue({ setupPhoto3d: () => ({ isOpen: false, open, close() {} }) });
  addPhotoMode({ toast, addToMenu: (_i: string, _l: string, _t: string, on: () => void) => void (tap = on) } as unknown as PhotoTileHooks, code);
  const settle = () => new Promise((r) => setTimeout(r, 0));
  expect(code).not.toHaveBeenCalled();
  tap();
  await settle();
  expect(toast).toHaveBeenCalledWith(PHOTO_LOAD_FAILED);
  expect(open).not.toHaveBeenCalled();
  tap();
  await settle();
  tap();
  await settle();
  expect(open).toHaveBeenCalledTimes(2);
  expect(code).toHaveBeenCalledTimes(2);
});
