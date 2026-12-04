// TP1 TROPHIES through LocalGameAPI: the kill switch hides the rows and refuses claims; with it on, a full set is claimed once.
import { afterEach, describe, expect, it } from 'vitest';
import { createNewPlayer, getTrophySet, saveKey, toSaveText, trophyMembers, type GameState } from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';
import { setTrophiesOnForTest } from './trophyFlag.ts';

function withAllFish(): GameState {
  const s: GameState = { ...createNewPlayer(undefined, 0), playerCreated: true };
  const seen = { ...s.player.seen };
  for (const id of trophyMembers(getTrophySet('fish')!)) seen[id] = { count: 1, firstSeenAt: 1 };
  return { ...s, player: { ...s.player, seen } };
}
const open = (s: GameState) => LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText(s, 0) }), () => 5000, () => 0.5).api;

afterEach(() => setTrophiesOnForTest(null));

describe('TP1 trophies API', () => {
  it('off (default): no rows, claims refused', async () => {
    setTrophiesOnForTest(false);
    const api = open(withAllFish());
    expect(await api.getTrophies()).toEqual([]);
    expect(await api.claimTrophy('fish')).toBeNull();
  });

  it('on (?trophies=1): fish is ready, taken once, the piece is in the bag', async () => {
    setTrophiesOnForTest(true);
    const api = open(withAllFish());
    const rows = await api.getTrophies();
    expect(rows.find((r) => r.id === 'fish')?.state).toBe('ready');
    expect(await api.claimTrophy('fish')).toEqual({ ok: true, typeId: 'trophy_fish' });
    expect(await api.claimTrophy('fish')).toBeNull();
    expect((await api.getTrophies()).find((r) => r.id === 'fish')).toMatchObject({ state: 'taken', earnedAt: 5000 });
  });
});
