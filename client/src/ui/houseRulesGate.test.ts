import { describe, expect, it, vi } from 'vitest';
import { HOUSE_RULES_KEY, HOUSE_RULES_VERSION, parseHouseRules } from '@pixel-hotel/shared';
import { memoryStorage } from '../api/saveStorage.ts';
import { prefixedStorage } from '../three/core/storage3d.ts';
import { houseRulesGate } from './houseRulesGate.ts';

function setup(answer: boolean | (() => Promise<boolean>) = true) {
  const storage = memoryStorage();
  let account: string | null = 'Ann';
  const ask = vi.fn(typeof answer === 'function' ? answer : () => Promise.resolve(answer));
  const gate = houseRulesGate({ storage, account: () => account, ask, now: () => 500 });
  return { storage, ask, gate, as: (a: string | null) => (account = a) };
}

describe('house rules gate', () => {
  it('asks once; after I agree it never asks this account again', async () => {
    const s = setup(true);
    expect(s.gate.needed()).toBe(true);
    expect(await s.gate.ensure()).toBe(true);
    expect(await s.gate.ensure()).toBe(true);
    expect(s.ask).toHaveBeenCalledTimes(1);
    expect(s.gate.needed()).toBe(false);
    expect(parseHouseRules(s.storage.get(HOUSE_RULES_KEY))).toEqual({ 'account:ann': { v: HOUSE_RULES_VERSION, at: 500 } });
  });

  it('Not now refuses, stores nothing and asks again next time', async () => {
    const s = setup(false);
    expect(await s.gate.ensure()).toBe(false);
    expect(s.storage.get(HOUSE_RULES_KEY)).toBeNull();
    expect(await s.gate.ensure()).toBe(false);
    expect(s.ask).toHaveBeenCalledTimes(2);
  });

  it('another account on the same device is asked too', async () => {
    const s = setup(true);
    await s.gate.ensure();
    s.as('Bob');
    expect(s.gate.needed()).toBe(true);
    await s.gate.ensure();
    expect(s.ask).toHaveBeenCalledTimes(2);
    s.as('ann');
    expect(s.gate.needed()).toBe(false);
  });

  it('two quick taps share one card; the account that read it is the one stored', async () => {
    let answer: (v: boolean) => void = () => {};
    const s = setup(() => new Promise<boolean>((r) => (answer = r)));
    const a = s.gate.ensure();
    const b = s.gate.ensure();
    expect(s.ask).toHaveBeenCalledTimes(1);
    s.as(null);
    answer(true);
    expect(await a).toBe(true);
    expect(await b).toBe(true);
    expect(Object.keys(parseHouseRules(s.storage.get(HOUSE_RULES_KEY)))).toEqual(['account:ann']);
  });

  it('a card that fails counts as not accepted; blocked storage still lets this visit go on', async () => {
    const s = setup(() => Promise.reject(new Error('x')));
    expect(await s.gate.ensure()).toBe(false);
    const ask = vi.fn(() => Promise.resolve(true));
    const blocked = houseRulesGate({ storage: { get: () => null, set: () => false, remove: () => {} }, account: () => 'Ann', ask, now: () => 1 });
    expect(await blocked.ensure()).toBe(true);
    expect(blocked.needed()).toBe(true);
  });

  it('on the 3D page the record lives under the ph3d: prefix', async () => {
    const base = memoryStorage();
    await houseRulesGate({ storage: prefixedStorage(base), account: () => null, ask: () => Promise.resolve(true), now: () => 1 }).ensure();
    expect(base.get('ph3d:' + HOUSE_RULES_KEY)).not.toBeNull();
    expect(base.get(HOUSE_RULES_KEY)).toBeNull();
  });
});
