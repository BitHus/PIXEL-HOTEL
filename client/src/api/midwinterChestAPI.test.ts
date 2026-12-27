// The event chest through the GameAPI: a double tap pays once, and a reload remembers it.
import { describe, expect, it } from 'vitest';
import { createNewPlayer, MIDWINTER_START_MS, saveKey, toSaveText } from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

describe('GameAPI openMidwinterChest', () => {
  it('opens once and stays opened after a reload', async () => {
    const at = MIDWINTER_START_MS + 1000;
    const s = { ...createNewPlayer(undefined, at), playerCreated: true, events: { midwinter: { served: 5, lit: [0, 1, 2], boughs: 1, claimed: false } } };
    const storage = memoryStorage({ [saveKey()]: toSaveText(s, at) });
    const open = () => LocalGameAPI.open(storage, () => at, () => 0.5).api;
    const api = open();
    api.confirmStarted();
    expect((await api.getMidwinter()).chest).toBe('waits');
    const [a, b] = await Promise.all([api.openMidwinterChest(), api.openMidwinterChest()]);
    expect(a).toMatchObject({ source: 'event_chest', tier: 'gold' });
    expect(b).toBeNull();
    const again = open();
    expect((await again.getMidwinter()).chest).toBe('opened');
    expect(await again.openMidwinterChest()).toBeNull();
  });
});
