// FV7 WATERING through the GameAPI: the can (forged gear), one tap on a young realm plant, and RAIN (realmRain) while the sky rains.
import { describe, expect, it } from 'vitest';
import { BLOCK_HIT_COOLDOWN_MS, applyChange, createNewPlayer, newRealm, saveKey, seededRng, toSaveText, type GameState, type RealmCell } from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';
import { waterFlagFrom, weatherFlagFrom } from './wateringFlag.ts';

let t = 1000;
const clock = (): number => t;
const key = (c: RealmCell): string => `${c.x},${c.y},${c.z}`;

function open(can: boolean) {
  const n0 = createNewPlayer(undefined, 0);
  const s0: GameState = { ...n0, realm: newRealm(n0.realm.seed, undefined, 1) };
  const s1 = applyChange(s0, { reason: 'debug', materials: { dirt_seed: 3 } }, 0)!;
  const s: GameState = { ...s1, playerCreated: true, player: { ...s1.player, gear: can ? [...s1.player.gear, 'watering_can'] : s1.player.gear } };
  return LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText(s, 0) }), clock, seededRng(7)).api;
}

/** Enters the realm and plants a dirt seed on the block under the grass beside the spawn (the grass punched away first). */
async function planted(api: LocalGameAPI): Promise<RealmCell> {
  const v = (await api.enterRealm())!;
  const sp = v.realm.spawn!;
  const ground = { x: sp.x + 1, y: sp.y - 1, z: sp.z };
  expect((await api.realmHit(ground, true)).kind).toBe('broken');
  const host = { x: ground.x, y: ground.y - 1, z: ground.z };
  expect((await api.realmPlant(host, 'dirt_seed')).kind).toBe('planted');
  t += BLOCK_HIT_COOLDOWN_MS;
  return host;
}

describe('FV7 the page switches', () => {
  it('reads ?water= and ?weather=', () => {
    expect(waterFlagFrom('?water=1')).toBe(true);
    expect(waterFlagFrom('?water=0')).toBe(false);
    expect(waterFlagFrom('?life=1')).toBeNull();
    expect(weatherFlagFrom('?weather=rain')).toBe('rain');
    expect(weatherFlagFrom('?weather=hail')).toBeNull();
  });
});

describe('FV7 watering through the GameAPI', () => {
  it('is off by default (the config flag): a tap is refused off, the can state says so', async () => {
    t = 1000;
    const api = open(true);
    const host = await planted(api);
    expect(await api.getWateringCan()).toEqual({ on: false, owned: true });
    expect(await api.realmWater(host)).toEqual({ kind: 'refused', problem: 'off' });
  });

  it('on without the can: no_can; with the can: one watering per stage, the time left shrinks', async () => {
    t = 1000;
    const none = open(false);
    none.watering = true;
    const h0 = await planted(none);
    expect(await none.realmWater(h0)).toEqual({ kind: 'refused', problem: 'no_can' });

    t = 1000;
    const api = open(true);
    api.watering = true;
    const host = await planted(api);
    const before = api.snapshot().realm.plants[key(host)]!;
    const ledger = api.snapshot().ledger.length;
    const res = await api.realmWater(host);
    if (res.kind !== 'watered') throw new Error(res.kind === 'refused' ? res.problem : res.kind);
    expect(res.stage).toBe('sprout');
    const after = api.snapshot().realm.plants[key(host)]!;
    expect(after.readyAt).toBeLessThan(before.readyAt);
    expect(after.watered).toBe('sprout');
    expect(api.snapshot().ledger.length).toBe(ledger); // watering writes no ledger entry
    t += BLOCK_HIT_COOLDOWN_MS;
    expect(await api.realmWater(host)).toEqual({ kind: 'refused', problem: 'watered' });
  });

  it('realmRain waters the open plants only while it rains and watering is on', async () => {
    t = 1000;
    const api = open(false); // rain needs no can
    expect(await api.realmRain()).toBeNull(); // outside the realm
    const host = await planted(api);
    api.weatherForce = 'rain';
    expect(await api.realmRain()).toBeNull(); // watering off
    api.watering = true;
    api.weatherForce = 'drizzle';
    expect(await api.realmRain()).toBeNull();
    api.weatherForce = 'rain';
    const r = await api.realmRain();
    expect(r?.watered).toEqual([host]);
    expect(r?.changed.length).toBeGreaterThan(0);
    expect(api.snapshot().realm.plants[key(host)]!.watered).toBe('sprout');
    expect(await api.realmRain()).toBeNull(); // the same stage: nothing more
  });
});
