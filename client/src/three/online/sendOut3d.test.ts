// SEND OUT, the 'Kept out' list: a player whose name an admin reset is told apart by the moment, and never let in on one tap.
import type { SentOutPlayer } from '@pixel-hotel/shared';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { CloudApi } from '../../api/cloudApi.ts';
import { confirmBuy } from '../../ui/confirmBuy.ts';
import { asEl, Part } from '../../ui/testDom.ts';
import { createSendOut3d, sentOutLabel } from './sendOut3d.ts';

vi.mock('../../ui/confirmBuy.ts', () => ({ confirmBuy: vi.fn() }));
beforeEach(() => void vi.stubGlobal('document', { createElement: (tag: string) => new Part(tag) }));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.mocked(confirmBuy).mockReset();
});
const settle = () => new Promise((r) => setTimeout(r, 0));
const T = new Date(2026, 11, 27, 14, 5).getTime();

async function list(players: SentOutPlayer[]) {
  const block = vi.fn(async () => ({ ok: true, value: true }));
  const box = new Part();
  const out = createSendOut3d({ ui: asEl(new Part()), cloud: { block, sentOut: async () => ({ ok: true, value: players }) } as unknown as CloudApi, toast() {}, ownRoom: () => true, session: () => 'ann', changed() {} });
  await out.renderList(asEl(box));
  return { block, box };
}

it('two nameless players have different rows', () => {
  expect(sentOutLabel({ name: 'Bo', at: T })).toBe('Bo');
  expect(sentOutLabel({ name: null, at: T })).toMatch(/27 Dec.*14:05/);
  expect(sentOutLabel({ name: null, at: T })).not.toBe(sentOutLabel({ name: null, at: T + 60_000 }));
});
it('a nameless one is asked about first; No keeps them out, Yes lets that row in', async () => {
  const t = await list([{ id: 3, at: T, name: null }]);
  vi.mocked(confirmBuy).mockResolvedValueOnce(false);
  t.box.button('Let back in')!.click();
  await settle();
  expect(t.block).not.toHaveBeenCalled();
  vi.mocked(confirmBuy).mockResolvedValueOnce(true);
  t.box.button('Let back in')!.click();
  await settle();
  expect(t.block).toHaveBeenCalledWith({ id: 3, at: T, blocked: false });
});
it('one with a name comes back on one tap, as before', async () => {
  const t = await list([{ id: 4, at: T, name: 'Bo' }]);
  t.box.button('Let back in')!.click();
  await settle();
  expect(confirmBuy).not.toHaveBeenCalled();
  expect(t.block).toHaveBeenCalledWith({ id: 4, at: T, blocked: false });
});
