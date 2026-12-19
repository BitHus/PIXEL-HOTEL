// BIG-ALL-6 (19 Dec): the Midwinter card's land line for a new save: what works now comes first, then what waits and when.
import { describe, expect, it } from 'vitest';
import { midwinterLandLine } from './midwinter3d.ts';

describe('midwinterLandLine', () => {
  it('is empty once the land is open', () => {
    expect(midwinterLandLine(null)).toBe('');
  });
  it('says what works now first, then which tasks wait and at what renown', () => {
    const line = midwinterLandLine({ renown: 40, need: 150 });
    expect(line.startsWith('Serving and the stall work now.')).toBe(true);
    expect(line).toContain('lantern and pine bough tasks wait for Your land');
    expect(line).toContain('150 tavern renown (you have 40)');
  });
});
