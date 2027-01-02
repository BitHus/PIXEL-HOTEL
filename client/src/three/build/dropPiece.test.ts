// AUDIT 27 DEC: a drag the system broke off put the piece down anyway, and a piece the API refused left its ghost hanging without a word.
import { describe, expect, it, vi } from 'vitest';
import { dropPiece } from './dropPiece.ts';

function setup(valid: boolean, placed: boolean) {
  const placer = {
    active: true, uid: 7 as number | null, valid,
    place: vi.fn(async () => { if (placed) placer.active = false; return placed; }),
    cancel: vi.fn(() => { placer.active = false; }),
  };
  return { placer, toast: vi.fn() };
}

describe('dropPiece', () => {
  it('releasing over the floor never commits the last valid wall preview', async () => {
    const { placer, toast } = setup(true, true);
    await dropPiece(placer, 7, false, toast, true);
    expect(placer.place).not.toHaveBeenCalled();
    expect(placer.cancel).toHaveBeenCalledOnce();
    expect(toast).toHaveBeenCalledOnce();
  });
  it('a broken off drag puts the piece back and places nothing', async () => {
    const { placer, toast } = setup(true, true);
    await dropPiece(placer, 7, true, toast);
    expect(placer.place).not.toHaveBeenCalled();
    expect(placer.cancel).toHaveBeenCalledOnce();
    expect(toast).not.toHaveBeenCalled();
  });
  it('a good drop is placed; a bad spot or a refusal puts it back and says so', async () => {
    const good = setup(true, true);
    await dropPiece(good.placer, 7, false, good.toast);
    expect(good.placer.cancel).not.toHaveBeenCalled();
    expect(good.toast).not.toHaveBeenCalled();
    for (const bad of [setup(false, false), setup(true, false)]) {
      await dropPiece(bad.placer, 7, false, bad.toast);
      expect(bad.placer.cancel).toHaveBeenCalledOnce();
      expect(bad.toast).toHaveBeenCalledOnce();
    }
  });
  it('a late refusal leaves another piece that is in the hand by then alone', async () => {
    const { placer, toast } = setup(true, false);
    const done = dropPiece(placer, 7, false, toast);
    placer.uid = 8;
    await done;
    expect(placer.cancel).not.toHaveBeenCalled();
  });
});
