// LEVEL GIFTS through the GameAPI: the card, Take all, a choice, and what the save holds after a reload.
import { describe, expect, it } from 'vitest';
import { createNewPlayer, LEVEL_TOTAL_XP, saveKey, toSaveText } from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

describe('GameAPI level gifts', () => {
  it('takes all once, picks one of three, and a reload remembers it', async () => {
    const s = createNewPlayer(undefined, 0);
    const storage = memoryStorage({ [saveKey()]: toSaveText({ ...s, playerCreated: true, player: { ...s.player, level: 30, xp: LEVEL_TOTAL_XP[29]! } }, 0) });
    const open = () => LocalGameAPI.open(storage, () => 1000, () => 0.5).api;
    const api = open();
    api.confirmStarted();
    expect((await api.getLevelCard()).ready.length).toBe(25);
    const gains = (await api.claimLevelGifts())!;
    expect(gains.find((g) => g.itemId === 'iron_bar')!.count).toBe(5);
    expect(gains.find((g) => g.itemId === 'hearthkeeper_boots')).toMatchObject({ count: 1 });
    expect(await api.claimLevelGifts()).toBeNull();
    expect(await api.pickLevelGift(5, 'music_box')).toBeNull();
    expect(await api.pickLevelGift(5, 'rug')).toMatchObject([{ itemId: 'rug', count: 1 }]);
    const again = open();
    const card = await again.getLevelCard();
    expect(card.ready).toEqual([]);
    expect(card.picks.map((r) => r.level)).toEqual([10, 15, 25]);
  });
});
