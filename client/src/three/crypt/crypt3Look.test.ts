import { describe, expect, it } from 'vitest';
import { armorJoint, blinkLevel, dartFlight, debrisFall, DART_FLY_MS, spikeHeight } from './crypt3Look.ts';

describe('D17 crypt 3 look helpers', () => {
  it('armour pieces map to the king model joints', () => {
    expect(armorJoint('pauldron_l')).toBe('armor_pauldron_l');
  });

  it('a warning under reduced motion only grows (no flashing); otherwise it stays visible', () => {
    const a = blinkLevel(0.2, 1.23, true);
    expect(blinkLevel(0.2, 9.87, true)).toBe(a);
    expect(blinkLevel(0.9, 0, true)).toBeGreaterThan(a);
    for (let t = 0; t < 3; t += 0.07) expect(blinkLevel(0.5, t, false)).toBeGreaterThanOrEqual(0.25);
  });

  it('spikes hide, peek while warning, stand up after firing', () => {
    expect(spikeHeight('idle', 0)).toBeLessThan(spikeHeight('warn', 0));
    expect(spikeHeight('warn', 1)).toBeLessThan(0);
    expect(spikeHeight('up', 0)).toBeGreaterThan(0);
  });

  it('a dart crosses quickly and is gone', () => {
    expect(dartFlight(0)).toBe(0);
    expect(dartFlight(DART_FLY_MS / 2)).toBeCloseTo(0.5);
    expect(dartFlight(DART_FLY_MS)).toBeNull();
  });

  it('fallen armour lands on the floor and lies still', () => {
    expect(debrisFall(0, 1.4).y).toBeCloseTo(1.4);
    const end = debrisFall(3, 1.4);
    expect(end).toEqual({ y: 0.06, done: true });
    for (let s = 0; s < 3; s += 0.05) expect(debrisFall(s, 1.4).y).toBeGreaterThanOrEqual(0.06 - 1e-9);
  });
});
