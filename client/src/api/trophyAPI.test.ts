// TP1 TROPHIES through LocalGameAPI: the kill switch hides the rows and refuses claims; with it on, a full set is claimed once.
import { afterEach, describe, expect, it } from 'vitest';
import { createNewPlayer, getTrophySet, saveKey, toSaveText, trophyMembers, type GameState } from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';
import { setTrophiesOnForTest } from './trophyFlag.ts';

/** An older save (no staged discovery) unless staged = true: a new staged save waits for the 'trophies' ladder step. */
function withAllFish(staged = false, renown = 0): GameState {
  const base = createNewPlayer(undefined, 0);
  const s: GameState = { ...base, playerCreated: true, player: { ...base.player, staged }, tavern: { ...base.tavern, renown } };
  const seen = { ...s.player.seen };
  for (const id of trophyMembers(getTrophySet('fish')!)) seen[id] = { count: 1, firstSeenAt: 1 };
  return { ...s, player: { ...s.player, seen } };
}
const open = (s: GameState) => LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText(s, 0) }), () => 5000, () => 0.5).api;

afterEach(() => setTrophiesOnForTest(null));

describe('TP1 trophies API', () => {
  it('a staged save: no rows and no claim before its ladder step, then the fish is ready', async () => {
    setTrophiesOnForTest(true);
    const early = open(withAllFish(true, 0));
    expect(await early.getTrophies()).toEqual([]);
    expect(await early.claimTrophy('fish')).toBeNull();
    const later = open(withAllFish(true, 5000));
    expect((await later.getTrophies()).find((r) => r.id === 'fish')?.state).toBe('ready');
  });

  it('off (?trophies=0): no rows, claims refused', async () => {
    setTrophiesOnForTest(false);
    const api = open(withAllFish());
    expect(await api.getTrophies()).toEqual([]);
    expect(await api.claimTrophy('fish')).toBeNull();
  });

  it('on (default since 9 Dec): fish is ready, taken once, the piece is in the bag', async () => {
    setTrophiesOnForTest(true);
    const api = open(withAllFish());
    const rows = await api.getTrophies();
    expect(rows.find((r) => r.id === 'fish')?.state).toBe('ready');
    expect(await api.claimTrophy('fish')).toEqual({ ok: true, typeId: 'trophy_fish' });
    expect(await api.claimTrophy('fish')).toBeNull();
    expect((await api.getTrophies()).find((r) => r.id === 'fish')).toMatchObject({ state: 'taken', earnedAt: 5000 });
  });

  it('a showpiece that is a pet: the claim names it, it is in the bag and can be let out', async () => {
    setTrophiesOnForTest(true);
    const s = withAllFish();
    const api = open({ ...s, player: { ...s.player, seen: { ...s.player.seen, turnip: { count: 300, firstSeenAt: 1 }, 'felled:tree': { count: 75, firstSeenAt: 1 } } } });
    expect(await api.claimTrophy('pet_kiwi')).toEqual({ ok: true, typeId: 'pet_kiwi' });
    expect((await api.getPlayer()).materials.pet_kiwi).toBe(1);
    expect(await api.claimTrophy('pet_kiwi')).toBeNull();
  });
});
