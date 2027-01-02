// SAVE 95: a pouch or chest is in your bag only when the save that has it is on the device. A full storage: it stays where it was, also after a reload.
import { describe, expect, it } from 'vitest';
import { createNewPlayer, type DungeonRun, FISH_CHEST, giveBasicTools, newCaveRun, newRun, readSave, saveKey, seededRng, toSaveText, withFishChest, type GameState } from '@pixel-hotel/shared';
import { blockCenter } from '../../../shared/src/dungeon/grid.ts';
import { enemyAt, openMap } from '../../../shared/src/dungeon/testRun.ts';
import { LocalGameAPI } from './localGameAPI.ts';
import { NOT_ENTERED_NOTICE, NOT_PICKED_NOTICE } from './safeLoad.ts';
import { memoryStorage } from './saveStorage.ts';

const at = blockCenter(3, 3);
/** A game on a device whose storage can be filled up. */
function device(run: DungeonRun | null, hand: 'weapon' | 'rod' | 'pickaxe' = 'weapon') {
  const store = memoryStorage();
  const disk = { full: false };
  const storage = { ...store, set: (k: string, v: string): boolean => !(disk.full && k === saveKey()) && store.set(k, v) };
  const base = giveBasicTools(createNewPlayer(undefined, 0), hand);
  const state: GameState = { ...base, playerCreated: true, player: { ...base.player, level: 10, wallet: { ...base.player.wallet, gems: 100 } }, run };
  store.set(saveKey(), toSaveText(state, 0));
  const clock = { t: 1000 };
  const open = (): LocalGameAPI => LocalGameAPI.open(storage, () => clock.t, seededRng(4)).api;
  const api = open();
  const said: string[] = [];
  api.onSaveTrouble((m) => said.push(m));
  /** What a reload would read now. (A second game that opens stops the first one, as two tabs do.) */
  const stored = (): GameState => {
    const r = readSave(store.get(saveKey())!);
    if (!r.ok) throw new Error(r.problem);
    return r.state;
  };
  return { api, disk, clock, said, stored, reopen: open };
}
const quiet = (): Promise<void> => new Promise((ok) => setTimeout(ok, 1));
const finds = async (api: LocalGameAPI): Promise<string[]> => ((await api.getPlayer()).closedFinds ?? []).map((f) => f.source);
const crypt = (patch: Partial<DungeonRun>): DungeonRun => {
  const run = newRun({ seed: 3, round: 1, xp: 0, gear: [], potions: 0 });
  return { ...run, map: openMap(), enemies: [], chests: [], player: { ...run.player, ...at }, ...patch };
};
const chest = { id: 1, kind: 'golden' as const, mimic: false, opened: false, ...at };
const mine = (): DungeonRun => {
  const run = newCaveRun({ seed: 4, xp: 0, gear: [], potions: 0, pouches: { first: false } });
  return { ...run, enemies: [], pouches: { ...run.pouches!, ground: [{ id: 1, tier: 'silver', x: run.player.x, y: run.player.y, bornMs: -5000 }], made: 1, popped: 1 } };
};

describe('a full storage', () => {
  it.each([['a floor chest', () => crypt({ chests: [chest] }), 'crypt_golden'], ['a mine pouch', mine, 'mine_pouch']] as const)('%s stays on the floor, you can walk on, and it comes with you once there is room', async (_n, run, source) => {
    const d = device(run());
    await d.api.dungeonResume();
    d.disk.full = true;
    for (let i = 0; i < 5; i++) {
      const u = (await d.api.dungeonAdvance(100))!;
      expect(u.finds).toBeUndefined();
      expect(u.run.timeMs).toBeGreaterThan(i * 100); // the run goes on
    }
    await quiet();
    expect(d.said.filter((m) => m === NOT_PICKED_NOTICE)).toHaveLength(1); // told once, not every step
    expect(await finds(d.api)).toEqual([]);
    expect('bagShut' in d.api.state.run!).toBe(false);
    // Closed right now: it still lies in the run on the device.
    const again = d.reopen();
    await again.dungeonResume();
    d.disk.full = false;
    expect((await again.dungeonAdvance(200))!.finds).toMatchObject([{ source }]);
    expect(await finds(d.reopen())).toEqual([source]);
  });

  it('without a reload it is tried again after a while', async () => {
    const d = device(crypt({ chests: [chest] }));
    await d.api.dungeonResume();
    d.disk.full = true;
    await d.api.dungeonAdvance(200);
    d.disk.full = false;
    expect((await d.api.dungeonAdvance(200))!.finds).toBeUndefined();
    d.clock.t += 10_000;
    expect((await d.api.dungeonAdvance(200))!.finds).toMatchObject([{ source: 'crypt_golden' }]);
    expect(await finds(d.reopen())).toEqual(['crypt_golden']);
  });

  it('a run that ends then: after a reload the run is still there with all its finds, and a later save keeps the end', async () => {
    for (const later of [false, true]) {
      const d = device({ ...mine(), status: 'exit_choice' });
      await d.api.dungeonResume();
      d.disk.full = true;
      const u = (await d.api.dungeonInput({ t: 'choose_exit', choice: 'leave' }))!;
      expect(u.finds).toMatchObject([{ source: 'mine_pouch' }]);
      expect(d.stored().run!.pouches!.ground).toHaveLength(1);
      d.disk.full = false;
      if (later) d.api.flushSave();
      else {
        const back = d.reopen();
        await back.dungeonResume();
        await back.dungeonInput({ t: 'choose_exit', choice: 'leave' });
      }
      const home = d.reopen();
      expect([home.state.run, await finds(home)]).toEqual([null, ['mine_pouch']]);
    }
  });

  it('a fall then: the chest taken before stays, the run chest waits in the run on the device', async () => {
    const d = device(crypt({ chests: [chest], floor: 2 }));
    await d.api.dungeonResume();
    await d.api.dungeonAdvance(100);
    expect(d.stored().player.closedFinds).toMatchObject([{ source: 'crypt_golden' }]);
    d.disk.full = true;
    d.api.state = { ...d.api.state, run: { ...d.api.state.run!, enemies: [enemyAt(1, at.x + 30, at.y, 'skeleton', 99)], player: { ...d.api.state.run!.player, hp: 1 } } };
    expect((await d.api.dungeonAdvance(3000))!.result?.status).toBe('dead');
    expect(await finds(d.api)).toEqual(['crypt_golden', 'run_chest']);
    expect(d.stored().run!.floor).toBe(2);
    expect(d.stored().player.closedFinds).toMatchObject([{ source: 'crypt_golden' }]);
  });

  it('you do not go in when the run could not be kept: no key paid, nothing to lose there', async () => {
    for (const [hand, go] of [['weapon', (api: LocalGameAPI) => api.dungeonStart()], ['pickaxe', (api: LocalGameAPI) => api.mineStart(1)]] as const) {
      const d = device(null, hand);
      d.disk.full = true;
      expect(await go(d.api)).toBeNull();
      await quiet();
      expect(d.said.filter((m) => m === NOT_ENTERED_NOTICE)).toHaveLength(1);
      expect([d.api.state.player.wallet.gems, d.api.state.run]).toEqual([100, null]);
      d.disk.full = false;
      expect(await go(d.api)).not.toBeNull();
    }
  });

  it('a chest on the line gets away, uses up no cast, and bites again; with room it is landed and saved', async () => {
    const d = device(null, 'rod');
    await d.api.enterRoom((await d.api.getPlayer()).lakesideRoomId);
    const line = withFishChest((await d.api.fishStart())!, 'gold');
    const land = (): void => { d.api.fish = { ...line, phase: 'reel', fill: 9_999, boxSize: 999, waitMs: 0 }; };
    d.disk.full = true;
    land();
    const lost = (await d.api.fishStep([], 100))!;
    expect(lost).toMatchObject({ session: { phase: 'done', outcome: 'escaped' }, chestLeft: FISH_CHEST.memoryCasts });
    expect(lost.chestFound).toBeUndefined();
    expect(await finds(d.api)).toEqual([]);
    d.disk.full = false;
    expect((await d.api.fishStart())!.chest).toBe('gold');
    land();
    expect((await d.api.fishStep([], 100))!.chestFound).toMatchObject({ source: 'fish_chest', tier: 'gold' });
    expect(await finds(d.reopen())).toEqual(['fish_chest']);
  });
});
