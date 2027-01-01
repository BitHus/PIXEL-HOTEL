// A reward must survive a crash. Movement, placement and visual pickup still coalesce.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BLOCK_HIT_COOLDOWN_MS, SAVE_COALESCE_MS, applyChange, createNewPlayer, newRealm, readSave, saveKey, seededRng, toSaveText, type GameState } from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

let t = 1000;
const clock = (): number => t;

function open() {
  const n0 = createNewPlayer(undefined, 0);
  const s0: GameState = { ...n0, realm: newRealm(n0.realm.seed, undefined, 1) };
  const s: GameState = { ...applyChange(s0, { reason: 'debug', materials: { dirt: 40 } }, 0)!, playerCreated: true };
  const storage = memoryStorage({ [saveKey()]: toSaveText(s, 0) });
  const writes: string[] = [];
  const set = storage.set.bind(storage);
  storage.set = (k, v) => {
    if (k === saveKey()) writes.push(v);
    return set(k, v);
  };
  const { api } = LocalGameAPI.open(storage, clock, seededRng(7));
  return { api, storage, writes };
}

describe('hot realm actions and the coalesced save', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('each rewarded break writes once before pickup; the flushed save reloads to the state in memory', async () => {
    t = 1000;
    const { api, storage, writes } = open();
    const sp = (await api.enterRealm())!.realm.spawn!;
    writes.length = 0;
    const ground = { x: sp.x + 1, y: sp.y - 1, z: sp.z };
    let actions = 0, rewards = 0;
    for (let i = 0; i < 6; i++) {
      t += BLOCK_HIT_COOLDOWN_MS;
      expect((await api.realmPlace({ ...ground, n: [0, 1, 0] }, 'dirt')).kind).toBe('placed');
      t += BLOCK_HIT_COOLDOWN_MS;
      const placed = { x: ground.x, y: ground.y + 1, z: ground.z };
      for (let k = 0; k < 4; k++) {
        const nextId = api.snapshot().nextUid;
        const r = await api.realmHit(placed, true);
        actions++;
        if (r.kind === 'broken') {
          const state = api.snapshot();
          if (state.realm.drops.some(d => d.id >= nextId) || r.gains.length) {
            rewards++;
            const back = readSave(storage.data.get(saveKey())!);
            expect(back.ok && back.state.realm).toEqual(state.realm);
            expect(back.ok && back.state.player.materials).toEqual(state.player.materials);
          }
          break;
        }
        t += BLOCK_HIT_COOLDOWN_MS;
      }
      for (let k = 0; k < 5; k++) {
        t += 100;
        await api.realmDropsStep(100);
      }
    }
    expect(actions).toBeGreaterThanOrEqual(6);
    expect(rewards).toBeGreaterThan(0);
    expect(writes.length).toBe(rewards);
    t += BLOCK_HIT_COOLDOWN_MS;
    expect((await api.realmPlace({ ...ground, n: [0, 1, 0] }, 'dirt')).kind).toBe('placed');
    expect(api.savePending).toBe(true);
    vi.advanceTimersByTime(SAVE_COALESCE_MS);
    expect(writes.length).toBe(rewards + 1);
    const back = readSave(storage.data.get(saveKey())!);
    expect(back.ok && back.state).toEqual(api.snapshot());
  });

  it('an explicit save (a purchase) right after a hot action writes both at once; an import is never overwritten by the old pending write', async () => {
    t = 1000;
    const { api, storage, writes } = open();
    const sp = (await api.enterRealm())!.realm.spawn!;
    writes.length = 0;
    t += BLOCK_HIT_COOLDOWN_MS;
    expect((await api.realmPlace({ x: sp.x + 1, y: sp.y - 1, z: sp.z, n: [0, 1, 0] }, 'dirt')).kind).toBe('placed');
    expect(api.savePending).toBe(true);
    api.save(); // what every commit() does
    expect(writes.length).toBe(1);
    expect(api.savePending).toBe(false);
    expect(JSON.parse(writes[0]!).state.player.materials.dirt).toBe(39);
    // A pending hot write, then a cloud pull imports another save: the import wins and stays.
    t += BLOCK_HIT_COOLDOWN_MS;
    await api.realmPlace({ x: sp.x + 2, y: sp.y - 1, z: sp.z, n: [0, 1, 0] }, 'dirt');
    expect(api.savePending).toBe(true);
    const other = toSaveText({ ...createNewPlayer(undefined, 0), playerCreated: true }, t);
    expect(api.importSave(other).ok).toBe(true);
    vi.advanceTimersByTime(SAVE_COALESCE_MS * 3);
    const now = readSave(storage.data.get(saveKey())!);
    expect(now.ok && now.state.player.materials.dirt).toBe(createNewPlayer(undefined, 0).player.materials.dirt);
  });
});
