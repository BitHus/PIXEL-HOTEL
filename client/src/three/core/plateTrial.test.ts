import { applyChange, createNewPlayer, REALM_GEN, REALM_GEN_PLATE, saveKey, toSaveText } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { LocalGameAPI } from '../../api/localGameAPI.ts';
import { memoryStorage } from '../../api/saveStorage.ts';
import { plateTrialOn, plateTrialState, sandboxStorage } from './plateTrial.ts';

describe('land plate trial (?plate=1)', () => {
  it('is on only with plate=1', () => {
    expect(plateTrialOn('?plate=1&stage=0')).toBe(true);
    expect(plateTrialOn('?plate=0')).toBe(false);
    expect(plateTrialOn('')).toBe(false);
  });

  it('the sandbox reads the device but never writes to it', () => {
    const base = memoryStorage({ a: '1' });
    const s = sandboxStorage(base);
    expect(s.get('a')).toBe('1');
    expect(s.set('a', '2')).toBe(true);
    s.set('b', '3');
    s.remove('a');
    expect(s.get('a')).toBeNull();
    expect(s.get('b')).toBe('3');
    expect([...base.data.entries()]).toEqual([['a', '1']]);
  });

  it('a whole trial game (open, plate swap, enter, place, punch, save, backup) leaves the real save byte for byte as it was', async () => {
    const real = applyChange(createNewPlayer(undefined, 0), { reason: 'debug', materials: { dirt: 3 } }, 0)!;
    expect(real.realm.gen).toBe(REALM_GEN);
    const base = memoryStorage({ [saveKey()]: toSaveText(real, 0) });
    const before = new Map(base.data);
    let t = 1000;
    const { api } = LocalGameAPI.open(sandboxStorage(base), () => t, () => 0.5);
    api.commit(plateTrialState(api.state));
    expect(api.state.realm.gen).toBe(REALM_GEN_PLATE);
    expect(api.state.realm.seed).toBe(real.realm.seed);
    const v = await api.enterRealm();
    expect(v).not.toBeNull();
    const ground = { x: Math.floor(v!.body.x) + 1, y: 0, z: Math.floor(v!.body.z) };
    const placed = await api.realmPlace({ ...ground, n: [0, 1, 0] }, 'dirt');
    expect(placed).not.toBeNull();
    expect(Object.keys(api.state.realm.chunks).length).toBe(1);
    t += 5000;
    api.save();
    api.confirmStarted();
    expect(base.data).toEqual(before);
    // A reload is the real game again: the device still holds the real realm.
    const again = LocalGameAPI.open(base, () => t, () => 0.5).api;
    expect(again.state.realm.gen).toBe(REALM_GEN);
  });
});
