// CHEAT GATE (tester 18 Dec HIGH 1): the debug grants refuse on a public host, in the API call itself.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GOLD_BUY_ENABLED, createNewPlayer, saveKey, seededRng, toSaveText } from '@pixel-hotel/shared';
import { cheatsAllowed } from './cheatGate.ts';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

function open() {
  const state = { ...createNewPlayer(undefined, 0), playerCreated: true };
  const storage = memoryStorage({ [saveKey()]: toSaveText(state, 0) });
  return { api: LocalGameAPI.open(storage, () => 1000, seededRng(1)).api, storage };
}

function publicHost(hostname: string): void {
  vi.stubEnv('DEV', false);
  vi.stubGlobal('location', { hostname, search: '' });
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('cheat gate', () => {
  it('is pure on its argument', () => {
    expect(cheatsAllowed(true)).toBe(true);
    expect(cheatsAllowed(false)).toBe(false);
  });

  it.each(['pocketbarrel.com', 'bithus.github.io'])('refuses test gold on %s (gold buying is off): no gold, no ledger line, exchange stays off', async (host) => {
    expect(GOLD_BUY_ENABLED).toBe(false);
    publicHost(host);
    expect(cheatsAllowed()).toBe(false);
    const { api, storage } = open();
    const before = await api.goldExchange();
    const saved = storage.get(saveKey());
    const v = await api.debugGoldFurni(500);
    expect(v.gold).toBe(before.gold);
    expect(v.enabled).toBe(false);
    expect(storage.get(saveKey())).toBe(saved); // nothing written: no gold, no ledger line
  });

  it('refuses test furniture on a public host', async () => {
    publicHost('pocketbarrel.com');
    const { api } = open();
    const before = (await api.getInventory()).furniture;
    api.debugGiveFurniture(['stool']);
    expect((await api.getInventory()).furniture).toEqual(before);
  });

  it('still grants on a local host (dev tools and e2e keep working)', async () => {
    publicHost('localhost');
    const { api } = open();
    const before = await api.goldExchange();
    const v = await api.debugGoldFurni(500);
    expect(v.gold).toBe(before.gold + 500);
  });
});
