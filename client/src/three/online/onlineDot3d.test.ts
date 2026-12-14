import { describe, expect, it } from 'vitest';
import { onlineDotOf, type OnlineDotInput } from './onlineDot3d.ts';

const base: OnlineDotInput = { gate: 'ready', named: true, status: 'open', watchOnly: false, wanted: true };

describe('O3 online dot', () => {
  it('green only with an account, a name and an open member socket', () => {
    expect(onlineDotOf(base)).toBe('online');
    expect(onlineDotOf({ ...base, watchOnly: true })).toBe('solo');
    expect(onlineDotOf({ ...base, named: false })).toBe('solo');
    for (const gate of ['signed_out', 'guest', 'held'] as const) expect(onlineDotOf({ ...base, gate })).toBe('solo');
  });
  it('yellow while connecting or waiting out a reconnect; grey when stopped or not wanted', () => {
    expect(onlineDotOf({ ...base, status: 'connecting' })).toBe('connecting');
    expect(onlineDotOf({ ...base, status: 'waiting' })).toBe('connecting');
    expect(onlineDotOf({ ...base, status: 'off', wanted: true })).toBe('connecting');
    expect(onlineDotOf({ ...base, status: 'off', wanted: false })).toBe('solo');
    expect(onlineDotOf({ ...base, status: 'stopped' })).toBe('solo');
  });
});
