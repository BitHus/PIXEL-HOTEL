// L2e S3 THE BIG CATCH through the GameAPI: off = nothing; solo = own meter, own pulls, the keepsake once (ledger); online = the
// caller's server yes, once per day; and the flag survives a save/load round trip without a SAVE bump.
import { afterEach, describe, expect, it } from 'vitest';
import {
  BIG_CATCH_DAY_MS, BIG_CATCH_GOAL, BIG_CATCH_KEEPSAKE, BIG_CATCH_PULLS_PER_S, createNewPlayer, saveKey, soloBigCatchFish,
  toSaveText, type GameState, type MaterialId,
} from '@pixel-hotel/shared';
import { setBigCatchOnForTest } from './bigCatchApi.ts';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

const DAY = 20_000;
let t = DAY * BIG_CATCH_DAY_MS + 1000;
const clock = (): number => t;
const KEEP = BIG_CATCH_KEEPSAKE as MaterialId;
const base = (): GameState => ({ ...createNewPlayer(undefined, 0), playerCreated: true });
const open = (state: GameState) => LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText(state, 0) }), clock, () => 0.5).api;

afterEach(() => setBigCatchOnForTest(null));

describe('GameAPI big catch', () => {
  it('off: no reel, no claim', async () => {
    setBigCatchOnForTest(false);
    const api = open(base());
    expect((await api.getBigCatch()).on).toBe(false);
    expect(await api.bigCatchReel(5)).toBeNull();
    expect(await api.claimBigCatch(DAY, true)).toBeNull();
  });
  it('solo: a full meter rises, own pulls land it, the keepsake comes once', async () => {
    setBigCatchOnForTest(true);
    t = DAY * BIG_CATCH_DAY_MS + 1000;
    let s = base();
    for (let i = 0; i < BIG_CATCH_GOAL; i++) s = soloBigCatchFish(s, t);
    const api = open(s);
    const v = await api.getBigCatch();
    expect(v.view.phase).toBe('rising');
    expect(v.fishToday).toBe(BIG_CATCH_GOAL);
    expect(await api.claimBigCatch(DAY, false)).toBeNull();
    for (let i = 0; i < 60; i++) {
      t += 1000;
      await api.bigCatchReel(BIG_CATCH_PULLS_PER_S);
    }
    expect((await api.getBigCatch()).view.phase).toBe('landed');
    expect(await api.claimBigCatch(DAY, false)).toEqual({ keepsake: true, landed: 1 });
    expect(await api.claimBigCatch(DAY, false)).toBeNull();
    expect(api.snapshot().player.materials[KEEP]).toBe(1);
    // the optional field survives the save text (no SAVE bump)
    expect(open(api.snapshot()).snapshot().player.bigCatch?.landed).toBe(1);
  });
  it('online: the server said yes: the keepsake once per day', async () => {
    setBigCatchOnForTest(true);
    const api = open(base());
    expect(await api.claimBigCatch(DAY, true)).toEqual({ keepsake: true, landed: 1 });
    expect(await api.claimBigCatch(DAY, true)).toBeNull();
    expect(await api.claimBigCatch(DAY + 1, true)).toEqual({ keepsake: false, landed: 2 });
    expect(api.snapshot().player.materials[KEEP]).toBe(1);
  });
});
