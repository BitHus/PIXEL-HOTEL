// The crypt door is no chest machine: an Abandon leaves the chests of that run behind, a fall keeps them, and closed finds never keep the key free.
import { describe, expect, it } from 'vitest';
import { bagFind, createNewPlayer, cryptKey, type DungeonRun, giveBasicTools, newRun, saveKey, seededRng, toSaveText, type GameState } from '@pixel-hotel/shared';
import { blockCenter } from '../../../shared/src/dungeon/grid.ts';
import { enemyAt, openMap } from '../../../shared/src/dungeon/testRun.ts';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

const at = blockCenter(3, 3);
function game(gems: number, run: DungeonRun | null, change: (s: GameState) => GameState = (s) => s) {
  const store = memoryStorage();
  const base = giveBasicTools(createNewPlayer(undefined, 0), 'weapon');
  store.set(saveKey(), toSaveText(change({ ...base, playerCreated: true, player: { ...base.player, level: 10, wallet: { ...base.player.wallet, gems } }, run }), 0));
  const open = (): LocalGameAPI => LocalGameAPI.open(store, () => 1000, seededRng(4)).api;
  return { api: open(), reopen: open };
}
const withChest = (): DungeonRun => {
  const run = newRun({ seed: 3, round: 1, xp: 0, gear: [], potions: 0 });
  return { ...run, map: openMap(), enemies: [], chests: [{ id: 1, kind: 'golden', mimic: false, opened: false, ...at }], player: { ...run.player, ...at } };
};
/** An older find from another day, in the bag before the run. */
const older = (s: GameState): GameState => bagFind(s, { source: 'fish_chest', tier: 'silver' }, seededRng(2), 1).state;
const sources = (api: LocalGameAPI): string[] => (api.state.player.closedFinds ?? []).map((f) => f.source);

describe('chests of a crypt run', () => {
  it('stay behind at an Abandon, also after a reload; what you had before stays yours', async () => {
    const g = game(5, withChest(), older);
    await g.api.dungeonResume();
    await g.api.dungeonAdvance(100);
    expect(sources(g.api)).toEqual(['fish_chest', 'crypt_golden']);
    const api = g.reopen();
    await api.dungeonResume();
    const gems = api.state.player.wallet.gems;
    expect((await api.dungeonInput({ t: 'abandon' }))!.result?.status).toBe('dead');
    expect([sources(api), api.state.player.wallet.gems]).toEqual([['fish_chest'], gems]);
    expect(sources(g.reopen())).toEqual(['fish_chest']);
  });

  it('cannot be opened while the run goes on, so an Abandon cannot be cheated; an older find can', async () => {
    const { api } = game(5, withChest(), older);
    await api.dungeonResume();
    const [find] = (await api.dungeonAdvance(100))!.finds!;
    const before = api.state;
    expect(await api.openFinds([find!.id])).toEqual([]);
    expect(api.state).toBe(before);
    expect(await api.openFinds([before.player.closedFinds![0]!.id, find!.id])).toMatchObject([{ source: 'fish_chest' }]);
    await api.dungeonInput({ t: 'abandon' });
    expect(sources(api)).toEqual([]);
  });

  it('stay yours after a fall, and open then', async () => {
    const { api } = game(5, withChest());
    await api.dungeonResume();
    const [find] = (await api.dungeonAdvance(100))!.finds!;
    api.state = { ...api.state, run: { ...api.state.run!, enemies: [enemyAt(1, at.x + 30, at.y, 'skeleton', 99)], player: { ...api.state.run!.player, hp: 1 } } };
    expect((await api.dungeonAdvance(3000))!.result?.status).toBe('dead');
    expect(sources(api)).toContain('crypt_golden');
    expect(await api.openFinds([find!.id])).toHaveLength(1);
  });
});

describe('the crypt key', () => {
  it('with too few gems and something closed in the bag the door asks to open it first; then it is free, or paid', async () => {
    const { api } = game(9, null, older);
    expect(cryptKey(api.state)).toBe('open_first');
    for (const daily of [false, true]) expect(await api.dungeonStart([], { daily })).toBeNull();
    expect(api.state.run).toBeNull();
    await api.openFinds(api.state.player.closedFinds!.map((f) => f.id));
    const gems = api.state.player.wallet.gems;
    expect(cryptKey(api.state)).toBe(gems >= 10 ? 'pay' : 'free');
    expect(await api.dungeonStart()).not.toBeNull();
    expect(api.state.player.wallet.gems).toBe(gems >= 10 ? gems - 10 : gems);
  });

  it('with enough gems closed finds change nothing, and a find this build cannot open never shuts the door', () => {
    const rich = game(10, null, older).api.state;
    expect(cryptKey(rich)).toBe('pay');
    const poor = game(9, null).api.state;
    expect(cryptKey({ ...poor, player: { ...poor.player, closedFinds: [{ id: 1, source: 'later' as never, tier: 'gold', roll: 1 }] } })).toBe('free');
  });
});
