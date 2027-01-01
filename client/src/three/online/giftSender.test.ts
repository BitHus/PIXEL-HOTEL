import { afterEach, expect, it, vi } from 'vitest';
import {
  applyChange, createNewPlayer, DEFAULT_NEW_PLAYER, isGiftKey, newGiftKey, readSave, takeGift, toSaveText, type GameAPI,
} from '@pixel-hotel/shared';
import { createCloudApi, type CloudApi } from '../../api/cloudApi.ts';
import { CLOUD_SESSION_KEY } from '../../api/cloudSave.ts';
import { memoryStorage } from '../../api/saveStorage.ts';
import { asEl, Part } from '../../ui/testDom.ts';
import { createGifts3d } from './gifts3d.ts';

vi.mock('../../ui/itemIcon.ts', () => ({ materialIconUrl: () => '', furnitureIconUrl: () => '' }));
vi.mock('../../ui/panelShell.ts', () => ({ iconBox: () => new Part() }));
afterEach(() => vi.unstubAllGlobals());

const item = { kind: 'material', id: 'turnip' } as const;
const a = 'a'.repeat(24);
const b = 'b'.repeat(24);
const key = (tag: string, n = 0) => tag + newGiftKey(() => n);

it('keeps the sender through save/load and counts pending gifts separately', () => {
  const state = applyChange(createNewPlayer(DEFAULT_NEW_PLAYER, 0), { reason: 'debug', materials: { turnip: 3 } }, 1)!;
  const first = takeGift(state, item, 'Bo', key(a), 2)!;
  const loaded = readSave(toSaveText(first, 3));
  if (!loaded.ok) throw Error(loaded.problem);
  expect(loaded.state.player.gifts?.out[0]?.key).toBe(key(a));
  expect(takeGift(loaded.state, item, 'Bo', key(a, 0.5), 4)).toBeNull();
  expect(takeGift(loaded.state, item, 'Bo', key(b), 4)?.player.gifts?.out).toHaveLength(2);
});

it('recognises the same login, never guests, and invalidates a stale session', async () => {
  const storage = memoryStorage();
  const cloud = createCloudApi({ baseUrl: 'https://example.invalid' }, storage);
  const login = (username: string, token: string) => storage.set(CLOUD_SESSION_KEY, JSON.stringify({ username, token }));
  expect(await cloud.giftAccount()).toBeNull();
  login('', 'guest');
  expect(await cloud.giftAccount()).toBeNull();
  login('Anna', 'one');
  const first = (await cloud.giftAccount())!;
  expect(first.tag).toMatch(/^[a-f0-9]{24}$/);
  expect(isGiftKey(key(first.tag))).toBe(true);
  login('ANNA', 'two');
  expect(first.current()).toBe(false);
  expect((await cloud.giftAccount())?.tag).toBe(first.tag);
  login('Bea', 'three');
  expect((await cloud.giftAccount())?.tag).not.toBe(first.tag);
});

function setup(keys: string[]) {
  vi.stubGlobal('document', { createElement: (tag: string) => new Part(tag) });
  let tag = b;
  const giftSend = vi.fn(async () => ({ ok: true, value: 1 }));
  const giftSettle = vi.fn();
  const ui = new Part();
  const giftTake = vi.fn(async (_item: typeof item, _name: string, _key: string) => true);
  const cloud = {
    giftAccount: async () => ({ tag, current: () => true }),
    giftSend, giftBox: async () => ({ ok: true, value: { on: true, off: false, sentToday: 0, gifts: [] } }),
  } as unknown as CloudApi;
  const api = { giftTake, giftable: async () => [item], giftSettle, giftsOut: async () => keys.map(key => ({ key, item, to: 'Bo' })) } as unknown as GameAPI;
  const gifts = createGifts3d({ ui: asEl(ui), api, cloud, toast: vi.fn(), ready: () => true,
    addTile: () => new Part('button') as unknown as HTMLButtonElement });
  const tick = async (now = 0) => {
    gifts.tick(now);
    await new Promise(resolve => setTimeout(resolve, 0));
  };
  return { tick, ui, gifts, giftTake, giftSend, giftSettle, login: (id: string) => { tag = id; gifts.reset(); } };
}

it('Send uses the current sender for both the saved and transmitted key', async () => {
  const t = setup([key(a)]);
  t.gifts.pickFor('Bo');
  await new Promise(resolve => setTimeout(resolve, 0));
  t.ui.button('Turnip')!.click();
  t.ui.button('Send')!.click();
  await new Promise(resolve => setTimeout(resolve, 0));
  const saved = t.giftTake.mock.calls[0]![2];
  expect(saved.startsWith(b) && isGiftKey(saved)).toBe(true);
  expect(t.giftSend).toHaveBeenCalledExactlyOnceWith('Bo', item, saved);
});

it('leaves another sender pending until the original sender returns', async () => {
  const t = setup([key(a)]);
  await t.tick();
  expect(t.giftSend).not.toHaveBeenCalled();
  expect(t.giftSettle).not.toHaveBeenCalled();
  t.login(a);
  await t.tick(86400000);
  expect(t.giftSend).toHaveBeenCalledExactlyOnceWith('Bo', item, key(a));
  expect(t.giftSettle).toHaveBeenCalledExactlyOnceWith(key(a), true);
});

it('checks every record when accounts change during a retry', async () => {
  const t = setup([key(b), key(b, 0.5)]);
  t.giftSend.mockImplementationOnce(async () => {
    t.login(a);
    return { ok: true, value: 1 };
  });
  await t.tick();
  expect(t.giftSend).toHaveBeenCalledTimes(1);
  expect(t.giftSettle).toHaveBeenCalledExactlyOnceWith(key(b), true);
});

it('retries legacy keys unchanged', async () => {
  const t = setup([key('')]);
  await t.tick();
  expect(t.giftSend).toHaveBeenCalledExactlyOnceWith('Bo', item, key(''));
});
