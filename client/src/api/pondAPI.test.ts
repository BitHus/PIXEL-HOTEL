// W6 POND through the GameAPI: fishStart in the realm only from the pond's bank, with the pond's longer bite wait; the lake rules otherwise.
import { describe, expect, it } from 'vitest';
import { createNewPlayer, giveBasicTools, decodeRealm, FISH_WAIT_MAX_MS, nearestPondCast, pondOf, REALM_POND_WAIT_MULT, saveKey, seededRng, toSaveText, type GameState } from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

let t = 1000;
const clock = (): number => t;

function open() {
  const s: GameState = { ...createNewPlayer(undefined, 0), playerCreated: true };
  const storage = memoryStorage({ [saveKey()]: toSaveText(giveBasicTools(s, 'rod'), 0) });
  return LocalGameAPI.open(storage, clock, seededRng(3)).api;
}

describe('the pond by the tavern (W6) through the GameAPI', () => {
  it('no cast from the spawn; a walk to a bank cell, then fishStart gives a pond session; outside the realm it is refused', async () => {
    t = 1000;
    const api = open();
    const v = (await api.enterRealm())!;
    expect(await api.fishStart()).toBeNull();
    const g = decodeRealm(v.realm);
    const p = pondOf(g);
    const spot = nearestPondCast(g, v.realm.spawn, { x: p.x0 + p.w - 1, z: p.z0 + 1 })!;
    const walk = (await api.realmWalk(spot))!;
    expect(walk.reached).toBe(true);
    const s = (await api.fishStart())!;
    expect(s.phase).toBe('wait');
    expect(s.waitMs).toBeLessThanOrEqual(Math.round(FISH_WAIT_MAX_MS * REALM_POND_WAIT_MULT) + 1);
    // The session steps and stops with the lake calls.
    expect((await api.fishStep([], 50))!.session.phase).toBe('wait');
    await api.fishStop();
    await api.leaveRealm();
    expect(await api.fishStart()).toBeNull();
  });
});
