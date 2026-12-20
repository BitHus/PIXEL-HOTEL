import { expect, it, vi } from 'vitest';
import { applyChange, createNewPlayer, saveKey, seededRng, toSaveText, type Guest, type TavernClientEvent } from '@pixel-hotel/shared';
import { LocalGameAPI } from '../../api/localGameAPI.ts';
import { memoryStorage } from '../../api/saveStorage.ts';
import { servePlate } from './servePlate.ts';

const dish = 'roasted_turnip';
const guest = { id: -7, phase: 'order', seated: true, order: { item: dish, price: 4, coins: 6 } } as Guest;
const view = () => ({ guests: [guest], tray: [], serveQueue: [], stash: [{ dish: 'roasted_turnip' as const, pieceUid: 2, slot: 1, plates: 1 }] });

it('offers only a visible unambiguous order while free to serve', () => {
  const hidden: Guest = { ...guest, order: { ...guest.order!, riddle: { clues: [], text: '?', seat: 1, answer: dish } } };
  const full = view();
  for (const now of [
    null, { ...full, guests: [] }, { ...full, guests: [hidden] }, { ...full, guests: [guest, { ...guest, id: -5 }] },
    { ...full, stash: [] }, { ...full, serveQueue: [-2] }, { ...full, tray: [{ item: 'root_ale' as const }] }, { ...full, toTap: true },
  ]) expect(servePlate(dish, () => now, vi.fn())).toBeUndefined();
  expect(servePlate('potato_stew', view, vi.fn())).toBeUndefined();
});

it('does not redirect a changed order or spend a plate after leaving or starting another delivery', () => {
  const serve = vi.fn();
  const full = view();
  for (const changed of [null, { ...full, stash: [] }, { ...full, guests: [{ ...guest, id: -8 }] },
    { ...full, guests: [{ ...guest, again: true }] }, { ...full, serveQueue: [-7] },
    { ...full, guests: [guest, { ...guest, id: -8 }] }]) {
    const offer = servePlate(dish, vi.fn().mockReturnValueOnce(full).mockReturnValue(changed), serve)!;
    offer.run();
  }
  expect(serve).not.toHaveBeenCalled();
});

it('lets one real waiting guest receive a single plate after an explicit tap, even on a double press', async () => {
  let now = 1000;
  const state = applyChange({ ...createNewPlayer(undefined, 0), playerCreated: true }, { reason: 'debug', materials: { roasted_turnip: 2 } }, 0)!;
  const storage = memoryStorage({ [saveKey()]: toSaveText(state, 0) });
  const { api } = LocalGameAPI.open(storage, () => now, seededRng(4));
  await api.enterRoom(state.player.shopRoomId);
  const piece = state.items.find(i => i.typeId === 'serving_hatch')!;
  expect(await api.loadStash(piece.uid, 0, dish, 1)).toBe(true);
  await api.setMenuEntry('root_ale', { on: false });
  const events: TavernClientEvent[] = [];
  api.onTavern(e => events.push(e));
  const read = () => api.snapshot().tavern;
  for (; now < 90000 && !read().guests.some(g => g.phase === 'order' && g.order?.item === dish); now += 100) api.update();
  const waiting = read().guests.find(g => g.phase === 'order' && g.order?.item === dish)!;
  expect(waiting).toBeDefined();
  const serve = vi.fn((id: number) => api.serveGuest(id));
  // The guest already ordered when the slot ran out. Restore just one plate.
  expect(await api.unloadStash(piece.uid, 0, 'all')).toBe(true);
  expect(servePlate(dish, read, serve)).toBeUndefined();
  expect(await api.loadStash(piece.uid, 0, dish, 1)).toBe(true);
  const offer = servePlate(dish, read, serve)!;
  expect(serve).not.toHaveBeenCalled();
  expect(read().stash[0]?.plates).toBe(1);
  offer.run();
  offer.run();
  expect(serve.mock.calls).toEqual([[waiting.id]]);
  expect(await serve.mock.results[0]!.value).toBe(true);
  for (; now < 120000 && !events.some(e => e.t === 'served'); now += 100) api.update();
  expect(events.filter(e => e.t === 'served')).toHaveLength(1);
  expect(read().stash.some(s => s.dish === dish)).toBe(false);
  expect((await api.getInventory()).materials[dish]).toBe(1);
});
