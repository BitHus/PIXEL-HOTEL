import { describe, expect, it } from 'vitest';
import { createPresence, PRESENCE_GAP_MS } from './presence.ts';

describe('presence in the tavern', () => {
  it('counts only unbroken time here', () => {
    const p = createPresence();
    expect(p.look(0, true)).toBe(0);
    expect(p.look(1000, true)).toBe(1000);
    expect(p.look(2000, false)).toBe(0);
    expect(p.look(3000, true)).toBe(0);
    expect(p.look(4000, true)).toBe(1000);
  });

  it('starts again after a silence (hidden tab, a place without frames)', () => {
    const p = createPresence();
    p.look(0, true);
    expect(p.look(PRESENCE_GAP_MS + 1, true)).toBe(0);
  });
});
