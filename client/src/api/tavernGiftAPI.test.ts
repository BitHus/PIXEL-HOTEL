// V8 through the GameAPI: a waiting pouch and chest are in the view, open once, and a reload remembers what is left.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createNewPlayer, saveKey, SURPRISE_SOURCE_ENABLED, toSaveText, type GameState } from '@pixel-hotel/shared';
import { crateLine } from '../three/tavern/nightText.ts';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

// Off in the game (owner 27 Dec): tested with the switches on.
beforeAll(() => void Object.assign(SURPRISE_SOURCE_ENABLED, { tavern_pouch: true, night_crate: true }));
afterAll(() => void Object.assign(SURPRISE_SOURCE_ENABLED, { tavern_pouch: false, night_crate: false }));

describe('GameAPI tavern gifts', () => {
  it('opens each once, in the tavern only, and survives a reload', async () => {
    const s = createNewPlayer(undefined, 0);
    const state: GameState = {
      ...s, playerCreated: true, currentRoomId: s.tavern.roomId,
      tavern: { ...s.tavern, nextMessId: 9, gifts: [{ id: 7, source: 'tavern_pouch', tier: 'bronze' }, { id: 8, source: 'night_crate', tier: 'silver' }] },
    };
    const storage = memoryStorage({ [saveKey()]: toSaveText(state, 0) });
    const open = () => LocalGameAPI.open(storage, () => 1000, () => 0.5).api;
    const api = open();
    api.confirmStarted();
    expect((await api.getTavern()).gifts!.map((g) => [g.id, g.onUid === null])).toEqual([[7, false], [8, true]]);
    const [a, b] = await Promise.all([api.openTavernGift(7), api.openTavernGift(7)]);
    expect(a).toMatchObject({ first: true, tier: 'bronze' });
    expect(b).toBeNull();
    const again = open();
    expect((await again.getTavern()).gifts!.map((g) => g.id)).toEqual([8]);
    again.state = { ...again.state, currentRoomId: s.rooms.find((r) => r.id !== s.tavern.roomId)!.id };
    expect(await again.openTavernGift(8)).toBeNull();
  });

  it('the card line says what waits', () => expect(crateLine('silver')).toContain('silver chest'));
});
