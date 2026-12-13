// T13-5 (tester 13 Dec): only a piece that burns is lit and snuffed; the orrery, geode, prism or winch wakes and rests.
import { describe, expect, it } from 'vitest';
import { toggleUseText } from './itemUse.ts';

describe('toggle use lines', () => {
  it('flames are lit and snuffed', () => {
    for (const n of ['Night candle', 'Candelabra', 'Glass lamp', 'Mithril lantern', 'Iron brazier', 'Frostwick candle stand']) {
      expect(toggleUseText(n, true)).toBe(`You light the ${n.toLowerCase()}.`);
      expect(toggleUseText(n, false)).toBe(`You snuff the ${n.toLowerCase()}.`);
    }
  });
  it('no flame, no snuff', () => {
    for (const n of ['Nightpearl orrery', 'Split geode', 'Diamond prism', 'Winch', 'Moonveil screen']) {
      expect(toggleUseText(n, false)).not.toMatch(/snuff|light/i);
      expect(toggleUseText(n, true)).toBe(`The ${n.toLowerCase()} comes alive.`);
      expect(toggleUseText(n, false)).toBe(`The ${n.toLowerCase()} goes still.`);
    }
  });
});
